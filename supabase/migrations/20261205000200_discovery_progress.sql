-- =====================================================================
-- 0022 APP02 DISCOVERY｜QUEST PROGRESS（共通基盤＋進捗の正本）
--
-- 出典：QUEST PROGRESS SYSTEM 実装指示書 Ver.1.0（2026-12-05）、APP02 DISCOVERY 開発詳細指示書 Ver.2.0 §3.1・§13.1
--  * DISCOVERY は全員対象の「管理者認可制」。既存の app_entitlements（管理者が付与）をそのまま使う。
--  * 認可されていない利用者には、アプリの存在（名称を含む）を返さない：apps.listing = 'granted_only'。
--    my_access() は granted_only のアプリを「付与済みの本人」にだけ返す（他のアプリの挙動は変えない）。
--  * 進捗の正本は工程の完了記録（discovery_quest_clears）。進捗率 = 完了工程数 × 10。
--    保存された進捗率・画像キーは持たず、完了記録から毎回算出する（不整合を作らない）。
--  * 工程の完了は private.discovery_record_quest_clear() のみが記録する（各工程の正式な完了条件を
--    サーバー側で判定する RPC から呼ぶ。利用者・フロントエンドからは直接呼べない）。
--    同じ工程は一度しか数えない。前の工程が未完了なら記録しない。経過時間・評価で加算しない。
--  * 100% COMPLETE は「10工程すべて完了」かつ本人の修了操作（discovery_complete）で completed_at を
--    一度だけ記録した場合のみ。修了日は再閲覧で変わらない。
--  * 既存アプリ・既存データは変更しない（apps に列を 1 つ追加し、既定値で従来どおり）。
-- =====================================================================

-- ---------------------------------------------------------------------
-- アプリ登録：認可者のみに一覧表示する区分
-- ---------------------------------------------------------------------
alter table public.apps
  add column listing text not null default 'all' check (listing in ('all', 'granted_only'));
comment on column public.apps.listing is
  'all=全員の一覧に表示（従来）／granted_only=利用権限を付与された本人にだけ my_access() で返す（未認可者には存在を出さない）';

insert into public.apps (code, name_en, name_ja, description, lifecycle, sort_order, data_classification, listing)
values ('APP02_DISCOVERY', 'APP02 DISCOVERY', 'ディスカバリー｜自分の可能性を発見する',
        'LIFE STAGE 2.0｜自分が望む人生を実現するために必要な力を発見する（管理者認可制）', 'trial', 25, 'sensitive', 'granted_only')
on conflict (code) do nothing;

create or replace function public.my_access() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid    uuid := auth.uid();
  v_prof   public.profiles;
  v_email  text;
  v_active boolean;
begin
  if v_uid is null then
    return jsonb_build_object('authenticated', false, 'status', 'anonymous');
  end if;
  select lower(u.email) into v_email from auth.users u where u.id = v_uid;
  select * into v_prof from public.profiles where id = v_uid;
  v_active := found and v_prof.status = 'active';
  return jsonb_build_object(
    'authenticated', true,
    'user_id', v_uid,
    'email', coalesce(v_prof.email, v_email),
    'display_name', coalesce(v_prof.display_name, ''),
    'status', coalesce(v_prof.status, 'not_invited'),
    'aal', private.current_aal(),
    'admin_mfa_required', (private.setting('require_admin_mfa', 'true'::jsonb))::text = 'true',
    'roles', case when v_active then coalesce((select jsonb_agg(r.role order by r.role) from public.admin_roles r
                                                where r.user_id = v_uid and r.revoked_at is null), '[]'::jsonb)
                  else '[]'::jsonb end,
    'apps', coalesce((select jsonb_agg(jsonb_build_object(
                         'code', a.code, 'name_en', a.name_en, 'name_ja', a.name_ja, 'lifecycle', a.lifecycle,
                         'base_url', a.base_url,
                         'granted', v_active and exists (select 1 from public.app_entitlements e
                                         where e.user_id = v_uid and e.app_code = a.code and e.status = 'active'),
                         'app_roles', case when v_active then coalesce((select jsonb_agg(jsonb_build_object('role', r.role_code, 'scope', r.scope_key))
                                         from public.user_app_roles r where r.user_id = v_uid and r.app_code = a.code and r.revoked_at is null), '[]'::jsonb)
                                      else '[]'::jsonb end)
                       order by a.sort_order, a.code)
                     from public.apps a
                     where a.is_active
                       and (a.listing = 'all'
                            or (v_active and exists (select 1 from public.app_entitlements e
                                                     where e.user_id = v_uid and e.app_code = a.code and e.status = 'active')))),
                   '[]'::jsonb)
  );
end $$;

-- ---------------------------------------------------------------------
-- テーブル
-- ---------------------------------------------------------------------
create table public.discovery_quest_clears (
  user_id     uuid not null references public.profiles(id) on delete cascade,
  quest_no    smallint not null check (quest_no between 1 and 10),
  cleared_at  timestamptz not null default now(),
  basis       text not null default '' check (length(basis) <= 200),
  primary key (user_id, quest_no)
);
comment on table public.discovery_quest_clears is
  'DISCOVERY 10工程の完了記録（進捗の正本）。1工程1行。private.discovery_record_quest_clear のみが書き込む。basis=完了根拠の識別子（本文は入れない）';

create table public.discovery_progress_state (
  user_id              uuid primary key references public.profiles(id) on delete cascade,
  last_seen_count      smallint not null default 0 check (last_seen_count between 0 and 10),
  completed_at         timestamptz,
  completion_seen_at   timestamptz,
  updated_at           timestamptz not null default now()
);
comment on table public.discovery_progress_state is
  'DISCOVERY の表示状態。last_seen_count=本人が最後に見た完了工程数（クエストクリア演出の要否）、completed_at=正式修了日時（一度だけ）、completion_seen_at=修了演出の閲覧';

alter table public.discovery_quest_clears enable row level security;
alter table public.discovery_progress_state enable row level security;
revoke all on public.discovery_quest_clears, public.discovery_progress_state from anon, authenticated;
grant select on public.discovery_quest_clears, public.discovery_progress_state to authenticated;
create policy discovery_quest_clears_select on public.discovery_quest_clears for select to authenticated
  using (user_id = auth.uid() and private.has_app_access('APP02_DISCOVERY'));
create policy discovery_progress_state_select on public.discovery_progress_state for select to authenticated
  using (user_id = auth.uid() and private.has_app_access('APP02_DISCOVERY'));

-- ---------------------------------------------------------------------
-- 共通
-- ---------------------------------------------------------------------
create or replace function private.discovery_require() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := private.require_active_user();
begin
  if not private.has_app_access('APP02_DISCOVERY', v_uid) then perform private.fail('APP_ACCESS_DENIED'); end if;
  return v_uid;
end $$;

-- 進捗の算出（完了記録が正本）
create or replace function private.discovery_progress_of(p_uid uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  with c as (select quest_no, cleared_at from public.discovery_quest_clears where user_id = p_uid),
       s as (select * from public.discovery_progress_state where user_id = p_uid)
  select jsonb_build_object(
    'completed_count', (select count(*) from c),
    'progress_percent', (select count(*) * 10 from c),
    'completed_quests', coalesce((select jsonb_agg(jsonb_build_object('quest_no', quest_no, 'cleared_at', cleared_at) order by quest_no) from c), '[]'::jsonb),
    'completed_at', (select completed_at from s),
    'completion_seen', coalesce((select completion_seen_at is not null from s), false),
    'last_seen_count', coalesce((select last_seen_count from s), 0)
  )
$$;

-- 工程の完了を記録（内部専用）。各工程の正式な完了条件を判定した RPC だけが呼ぶ。
-- 戻り値：新たに記録した場合 true、既に完了済み（二重加算なし）の場合 false。
create or replace function private.discovery_record_quest_clear(p_uid uuid, p_quest smallint, p_basis text default '')
returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_missing smallint;
begin
  if p_quest is null or p_quest not between 1 and 10 then perform private.fail('INVALID_REQUEST'); end if;
  if not private.has_app_access('APP02_DISCOVERY', p_uid) then perform private.fail('APP_ACCESS_DENIED'); end if;
  if exists (select 1 from public.discovery_quest_clears where user_id = p_uid and quest_no = p_quest) then
    return false;
  end if;
  select min(g)::smallint into v_missing from generate_series(1, p_quest - 1) g
   where not exists (select 1 from public.discovery_quest_clears where user_id = p_uid and quest_no = g);
  if v_missing is not null then perform private.fail('DISCOVERY_PREVIOUS_QUEST_INCOMPLETE'); end if;
  insert into public.discovery_quest_clears (user_id, quest_no, basis) values (p_uid, p_quest, left(coalesce(p_basis, ''), 200));
  insert into public.discovery_progress_state (user_id) values (p_uid) on conflict (user_id) do nothing;
  perform private.audit('discovery.quest_clear', 'discovery_quest', p_quest::text, p_uid, 'APP02_DISCOVERY',
    null, jsonb_build_object('quest_no', p_quest), null);
  return true;
end $$;

-- ---------------------------------------------------------------------
-- 本人用 RPC
-- ---------------------------------------------------------------------
create or replace function public.discovery_progress() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := private.discovery_require();
begin
  return private.discovery_progress_of(v_uid);
end $$;

-- クエストクリア演出を見た（現在の完了工程数を「見た」として記録。増えた分だけ演出する根拠）
create or replace function public.discovery_mark_progress_seen() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.discovery_require(); v_count smallint;
begin
  select count(*)::smallint into v_count from public.discovery_quest_clears where user_id = v_uid;
  insert into public.discovery_progress_state (user_id, last_seen_count, updated_at) values (v_uid, v_count, now())
  on conflict (user_id) do update set last_seen_count = excluded.last_seen_count, updated_at = now();
  return private.discovery_progress_of(v_uid);
end $$;

-- 正式修了（10工程すべて完了が前提。一度だけ記録し、再実行しても修了日は変わらない）
create or replace function public.discovery_complete() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.discovery_require(); v_count integer; v_done timestamptz;
begin
  select completed_at into v_done from public.discovery_progress_state where user_id = v_uid;
  if v_done is not null then return private.discovery_progress_of(v_uid); end if;
  select count(*) into v_count from public.discovery_quest_clears where user_id = v_uid;
  if v_count < 10 then perform private.fail('DISCOVERY_NOT_READY'); end if;
  insert into public.discovery_progress_state (user_id, completed_at, updated_at) values (v_uid, now(), now())
  on conflict (user_id) do update set completed_at = coalesce(public.discovery_progress_state.completed_at, now()), updated_at = now();
  perform private.audit('discovery.complete', 'discovery', v_uid::text, v_uid, 'APP02_DISCOVERY', null, jsonb_build_object('completed', true), null);
  return private.discovery_progress_of(v_uid);
end $$;

create or replace function public.discovery_mark_completion_seen() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.discovery_require();
begin
  update public.discovery_progress_state set completion_seen_at = coalesce(completion_seen_at, now()), updated_at = now()
   where user_id = v_uid and completed_at is not null;
  return private.discovery_progress_of(v_uid);
end $$;

-- ---------------------------------------------------------------------
-- 実行権限
-- ---------------------------------------------------------------------
revoke execute on function private.discovery_require(), private.discovery_progress_of(uuid),
  private.discovery_record_quest_clear(uuid, smallint, text) from public, anon, authenticated;
revoke execute on function public.discovery_progress(), public.discovery_mark_progress_seen(), public.discovery_complete(),
  public.discovery_mark_completion_seen() from public, anon;
grant execute on function public.discovery_progress(), public.discovery_mark_progress_seen(), public.discovery_complete(),
  public.discovery_mark_completion_seen() to authenticated;
