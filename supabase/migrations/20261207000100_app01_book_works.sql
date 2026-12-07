-- =====================================================================
-- APP01 成果物の追加：MY LIFE STATEMENT（LS01〜05）・DECISION PRINCIPLES（DP01〜05）・
-- MY LIFE PRESENTATION（ページの選択・順序・非表示）  ｜ 改訂仕様 INT-008 / INT-009 / INT-012
--
--  * 追加のみ。既存の app01_stage_answers / history には触れない（LEVEL の状態に影響しない）。
--  * 本人のみ閲覧・保存（APP01 権限＋active）。管理者用の閲覧ポリシーは作らない。
--  * 確定のたびに版を上げ、確定版を追記専用の履歴に残す（復元は新しい版として確定し直す）。
-- =====================================================================

create table public.app01_book_works (
  user_id       uuid not null references public.profiles(id) on delete cascade,
  kind          text not null check (kind in ('statement','principles','presentation')),
  content       jsonb not null default '{}'::jsonb
                  check (jsonb_typeof(content) = 'object' and pg_column_size(content) <= 32768),
  status        text not null default 'draft' check (status in ('draft','confirmed')),
  version       integer not null default 0 check (version >= 0),
  updated_at    timestamptz not null default now(),
  confirmed_at  timestamptz,
  primary key (user_id, kind),
  check (status <> 'confirmed' or confirmed_at is not null)
);

create table public.app01_book_work_history (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles(id) on delete cascade,
  kind          text not null check (kind in ('statement','principles','presentation')),
  version       integer not null check (version >= 1),
  content       jsonb not null,
  confirmed_at  timestamptz not null default now(),
  unique (user_id, kind, version)
);

create trigger app01_book_work_history_no_update before update on public.app01_book_work_history
  for each row execute function private.app01_history_immutable();

alter table public.app01_book_works enable row level security;
alter table public.app01_book_work_history enable row level security;
revoke all on public.app01_book_works, public.app01_book_work_history from anon, authenticated;
grant select on public.app01_book_works, public.app01_book_work_history to authenticated;

create policy app01_book_works_select on public.app01_book_works for select to authenticated
  using (user_id = auth.uid() and private.is_active_user() and private.has_app_access('APP01'));
create policy app01_book_work_history_select on public.app01_book_work_history for select to authenticated
  using (user_id = auth.uid() and private.is_active_user() and private.has_app_access('APP01'));

-- 自動保存（内容が変われば下書きに戻る。同じ内容なら何もしない）
create or replace function public.app01_save_book_work(p_kind text, p_content jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := private.app01_require();
  v_row public.app01_book_works;
begin
  if p_kind is null or p_kind not in ('statement','principles','presentation') then perform private.fail('INVALID_REQUEST'); end if;
  if p_content is null or jsonb_typeof(p_content) <> 'object' then perform private.fail('INVALID_REQUEST'); end if;
  if pg_column_size(p_content) > 32768 then perform private.fail('PAYLOAD_TOO_LARGE'); end if;
  select * into v_row from public.app01_book_works where user_id = v_uid and kind = p_kind for update;
  if found and v_row.content = p_content then
    return jsonb_build_object('changed', false, 'status', v_row.status, 'updated_at', v_row.updated_at);
  end if;
  insert into public.app01_book_works(user_id, kind, content) values (v_uid, p_kind, p_content)
  on conflict (user_id, kind) do update set content = excluded.content, status = 'draft', updated_at = now()
  returning * into v_row;
  return jsonb_build_object('changed', true, 'status', v_row.status, 'updated_at', v_row.updated_at);
end $$;

-- 本人による確定（版を上げて履歴に追記）
create or replace function public.app01_confirm_book_work(p_kind text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := private.app01_require();
  v_row public.app01_book_works;
begin
  if p_kind is null or p_kind not in ('statement','principles','presentation') then perform private.fail('INVALID_REQUEST'); end if;
  select * into v_row from public.app01_book_works where user_id = v_uid and kind = p_kind for update;
  if not found then perform private.fail('NOT_FOUND'); end if;
  if v_row.status = 'confirmed' then
    return jsonb_build_object('version', v_row.version, 'changed', false);
  end if;
  update public.app01_book_works set status = 'confirmed', version = version + 1, confirmed_at = now()
   where user_id = v_uid and kind = p_kind returning * into v_row;
  insert into public.app01_book_work_history(user_id, kind, version, content, confirmed_at)
    values (v_uid, p_kind, v_row.version, v_row.content, v_row.confirmed_at);
  perform private.audit('app01.book_work.confirm', 'app01_book_work', p_kind, v_uid, 'APP01', null,
    jsonb_build_object('kind', p_kind, 'version', v_row.version));
  return jsonb_build_object('version', v_row.version, 'changed', true);
end $$;

revoke execute on function public.app01_save_book_work(text, jsonb) from public, anon;
revoke execute on function public.app01_confirm_book_work(text) from public, anon;
grant execute on function public.app01_save_book_work(text, jsonb) to authenticated;
grant execute on function public.app01_confirm_book_work(text) to authenticated;
