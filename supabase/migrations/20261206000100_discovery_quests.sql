-- =====================================================================
-- APP02 DISCOVERY｜教育クエスト本体（D-100〜）
-- - 教材は非公開 DB で版管理（公開リポジトリに本文を置かない：D-95）。登録は管理者または非公開の登録スクリプトのみ
-- - 回答の自動保存（版番号による競合検出・履歴）、クエスト完了のサーバー判定、13 修了条件（C01〜C13）
-- - PERSONAL DISCOVERY BOOK の生成（サーバー側でスナップショット）・確認・履歴
-- - 進捗画像を非公開ストレージ（discovery-private）から、進捗に応じた RLS で配信
-- 書き込みはすべて SECURITY DEFINER RPC 経由。表は RLS 有効・anon/authenticated から全権限を剥奪
-- =====================================================================

-- ---------- 教材（非公開・版管理） ----------
create table public.discovery_content_versions (
  id            uuid primary key default gen_random_uuid(),
  version       text not null unique check (version ~ '^[0-9A-Za-z._-]{1,40}$'),
  status        text not null default 'draft' check (status in ('draft', 'active', 'retired')),
  sha256        text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  meta          jsonb not null default '{}'::jsonb,
  created_by    uuid references public.profiles(id) on delete set null,
  created_at    timestamptz not null default now(),
  activated_at  timestamptz
);
create unique index discovery_content_one_active on public.discovery_content_versions ((true)) where status = 'active';
comment on table public.discovery_content_versions is 'DISCOVERY 教材パックの版。meta=能力・段階・章の定義（原典由来・非公開）。active は常に 1 版だけ';

create table public.discovery_content_screens (
  version_id  uuid not null references public.discovery_content_versions(id) on delete cascade,
  key         text not null check (key ~ '^[A-Z][0-9A-Z]{1,7}$'),
  quest_no    smallint not null check (quest_no between 1 and 10),
  sort        integer not null,
  body        jsonb not null check (jsonb_typeof(body) = 'object'),
  primary key (version_id, key)
);
create table public.discovery_content_items (
  version_id  uuid not null references public.discovery_content_versions(id) on delete cascade,
  key         text not null check (key ~ '^[a-z][a-z0-9]{0,7}\.[a-z0-9_]{1,24}$'),
  quest_no    smallint not null check (quest_no between 1 and 10),
  kind        text not null check (kind in ('ack', 'choice', 'scale5', 'text', 'year', 'cells')),
  vals        text[] not null default '{}',
  primary key (version_id, key)
);
create table public.discovery_content_reqs (
  version_id  uuid not null references public.discovery_content_versions(id) on delete cascade,
  quest_no    smallint not null check (quest_no between 1 and 10),
  key         text not null,
  cond        text check (cond ~ '^C(0[1-9]|1[0-3])$'),
  allow_hold  boolean not null default true,
  primary key (version_id, quest_no, key)
);

-- ---------- 回答・成果物 ----------
create table public.discovery_answers (
  user_id     uuid not null references public.profiles(id) on delete cascade,
  item_key    text not null check (length(item_key) <= 40),
  value       jsonb not null check (pg_column_size(value) <= 32768),
  status      text not null check (status in ('answered', 'hold')),
  version     integer not null default 1 check (version >= 1),
  updated_at  timestamptz not null default now(),
  primary key (user_id, item_key)
);
comment on table public.discovery_answers is 'DISCOVERY の本人回答（原文）。status=answered（回答済み）／hold（判断保留・未評価）。未回答は行なし';
create table public.discovery_answer_history (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  item_key    text not null,
  value       jsonb,
  status      text,
  version     integer not null,
  saved_at    timestamptz not null default now()
);
create index discovery_answer_history_idx on public.discovery_answer_history (user_id, item_key, version desc);
create table public.discovery_books (
  user_id          uuid not null references public.profiles(id) on delete cascade,
  version_no       integer not null check (version_no >= 1),
  content_version  text not null,
  snapshot         jsonb not null check (pg_column_size(snapshot) <= 1048576),
  generated_at     timestamptz not null default now(),
  confirmed_at     timestamptz,
  primary key (user_id, version_no)
);
comment on table public.discovery_books is 'PERSONAL DISCOVERY BOOK の版（サーバーが本人回答から生成したスナップショット。上書きせず履歴として保持）';

alter table public.discovery_content_versions enable row level security;
alter table public.discovery_content_screens enable row level security;
alter table public.discovery_content_items enable row level security;
alter table public.discovery_content_reqs enable row level security;
alter table public.discovery_answers enable row level security;
alter table public.discovery_answer_history enable row level security;
alter table public.discovery_books enable row level security;
revoke all on public.discovery_content_versions, public.discovery_content_screens, public.discovery_content_items,
  public.discovery_content_reqs, public.discovery_answers, public.discovery_answer_history, public.discovery_books
  from anon, authenticated;
-- 本人の回答・成果物だけ参照可（教材の表は RPC 経由のみ。直接の参照権限は与えない）
grant select on public.discovery_answers, public.discovery_books to authenticated;
create policy discovery_answers_select on public.discovery_answers for select to authenticated
  using (user_id = auth.uid() and private.has_app_access('APP02_DISCOVERY'));
create policy discovery_books_select on public.discovery_books for select to authenticated
  using (user_id = auth.uid() and private.has_app_access('APP02_DISCOVERY'));

-- ---------- 共通 ----------
create or replace function private.discovery_active_version() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.discovery_content_versions where status = 'active'
$$;

create or replace function private.discovery_count(p_uid uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::integer from public.discovery_quest_clears where user_id = p_uid
$$;

-- 完了の記録（同時操作でも二重加算しない）
create or replace function private.discovery_record_quest_clear(p_uid uuid, p_quest smallint, p_basis text default '')
returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_missing smallint; v_rows integer;
begin
  if p_quest is null or p_quest not between 1 and 10 then perform private.fail('INVALID_REQUEST'); end if;
  if not private.has_app_access('APP02_DISCOVERY', p_uid) then perform private.fail('APP_ACCESS_DENIED'); end if;
  if exists (select 1 from public.discovery_quest_clears where user_id = p_uid and quest_no = p_quest) then
    return false;
  end if;
  select min(g)::smallint into v_missing from generate_series(1, p_quest - 1) g
   where not exists (select 1 from public.discovery_quest_clears where user_id = p_uid and quest_no = g);
  if v_missing is not null then perform private.fail('DISCOVERY_PREVIOUS_QUEST_INCOMPLETE'); end if;
  insert into public.discovery_quest_clears (user_id, quest_no, basis) values (p_uid, p_quest, left(coalesce(p_basis, ''), 200))
  on conflict (user_id, quest_no) do nothing;
  get diagnostics v_rows = row_count;
  if v_rows = 0 then return false; end if;
  insert into public.discovery_progress_state (user_id) values (p_uid) on conflict (user_id) do nothing;
  perform private.audit('discovery.quest_clear', 'discovery_quest', p_quest::text, p_uid, 'APP02_DISCOVERY',
    null, jsonb_build_object('quest_no', p_quest), null);
  return true;
end $$;

-- 値の検証 → 状態（answered/hold）。text の空欄は null（＝回答の取り消し）
create or replace function private.discovery_validate(p_kind text, p_vals text[], p_value jsonb, p_hold boolean)
returns text
language plpgsql immutable set search_path = '' as $$
declare v text; k text; n integer;
begin
  if p_kind = 'ack' then
    if p_value = 'true'::jsonb then return 'answered'; end if;
    if p_value = 'false'::jsonb then return null; end if;
  elsif p_kind in ('choice', 'scale5') then
    if jsonb_typeof(p_value) = 'string' then
      v := p_value #>> '{}';
      if (p_kind = 'scale5' and v in ('1', '2', '3', '4', '5', 'hold')) or (p_kind = 'choice' and v = any (p_vals)) then
        return case when v = 'hold' then 'hold' else 'answered' end;
      end if;
    end if;
  elsif p_kind = 'text' then
    if p_hold then return 'hold'; end if;
    if jsonb_typeof(p_value) = 'string' and length(p_value #>> '{}') <= 4000 then
      return case when btrim(p_value #>> '{}') = '' then null else 'answered' end;
    end if;
  elsif p_kind = 'year' then
    if jsonb_typeof(p_value) = 'number' and (p_value #>> '{}') ~ '^[0-9]{4}$' and (p_value #>> '{}')::integer between 2000 and 2100 then
      return 'answered';
    end if;
  elsif p_kind = 'cells' then
    if jsonb_typeof(p_value) = 'object' then
      select count(*) into n from jsonb_each(p_value);
      if n <= 70 and not exists (
        select 1 from jsonb_each(p_value) e
         where e.key !~ '^[1-7]-([1-9]|10)$' or jsonb_typeof(e.value) <> 'string' or length(e.value #>> '{}') > 500) then
        return case when n = 0 then null else 'answered' end;
      end if;
    end if;
  end if;
  perform private.fail('INVALID_REQUEST');
  return null;
end $$;

-- クエストの未達項目（キーの配列）。book は確認済みの成果物の有無
create or replace function private.discovery_missing(p_uid uuid, p_version uuid, p_quest smallint) returns text[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(r.key order by r.key), '{}')
    from public.discovery_content_reqs r
   where r.version_id = p_version and r.quest_no = p_quest
     and case when r.key = 'book'
              then not exists (select 1 from public.discovery_books b where b.user_id = p_uid and b.confirmed_at is not null)
              else not exists (select 1 from public.discovery_answers a
                                where a.user_id = p_uid and a.item_key = r.key
                                  and (a.status = 'answered' or (a.status = 'hold' and r.allow_hold)))
         end
$$;

-- 13 修了条件（C01〜C13）の状態
create or replace function private.discovery_conditions_of(p_uid uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_ver uuid := private.discovery_active_version();
begin
  if v_ver is null then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('code', c.cond, 'quest_no', c.quest_no, 'satisfied', c.ok) order by c.cond)
      from (select r.cond, min(r.quest_no) as quest_no,
                   bool_and(not (r.key = any (private.discovery_missing(p_uid, v_ver, r.quest_no)))) as ok
              from public.discovery_content_reqs r
             where r.version_id = v_ver and r.cond is not null
             group by r.cond) c), '[]'::jsonb);
end $$;

-- ---------- 教材の登録（非公開の登録スクリプト・管理者のみ） ----------
create or replace function private.discovery_import_content(p_pack jsonb, p_activate boolean, p_actor uuid)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_existing public.discovery_content_versions; s jsonb; i jsonb; r jsonb; n integer := 0;
begin
  if p_pack is null or (p_pack ->> 'format') <> '1' or coalesce(p_pack ->> 'version', '') = ''
     or coalesce(p_pack ->> 'sha256', '') !~ '^[0-9a-f]{64}$'
     or jsonb_typeof(p_pack -> 'screens') <> 'array' or jsonb_typeof(p_pack -> 'items') <> 'array'
     or jsonb_typeof(p_pack -> 'requirements') <> 'array' then
    perform private.fail('INVALID_REQUEST');
  end if;
  select * into v_existing from public.discovery_content_versions where version = p_pack ->> 'version';
  if found then
    if v_existing.sha256 <> p_pack ->> 'sha256' then perform private.fail('CONFLICT'); end if;
    v_id := v_existing.id;
  else
    insert into public.discovery_content_versions (version, sha256, meta, created_by)
    values (p_pack ->> 'version', p_pack ->> 'sha256',
            jsonb_build_object('abilities', p_pack -> 'abilities', 'levels', p_pack -> 'levels', 'chapters', p_pack -> 'chapters',
                               'source_sha256', p_pack -> 'source_sha256'), p_actor)
    returning id into v_id;
    for s in select * from jsonb_array_elements(p_pack -> 'screens') loop
      n := n + 1;
      insert into public.discovery_content_screens (version_id, key, quest_no, sort, body)
      values (v_id, s ->> 'key', (s ->> 'quest')::smallint, n, s);
    end loop;
    for i in select * from jsonb_array_elements(p_pack -> 'items') loop
      insert into public.discovery_content_items (version_id, key, quest_no, kind, vals)
      values (v_id, i ->> 'key', (i ->> 'quest')::smallint, i ->> 'kind',
              coalesce((select array_agg(x) from jsonb_array_elements_text(coalesce(i -> 'values', '[]'::jsonb)) x), '{}'));
    end loop;
    for r in select * from jsonb_array_elements(p_pack -> 'requirements') loop
      if r ->> 'key' <> 'book' and not exists (select 1 from public.discovery_content_items where version_id = v_id and key = r ->> 'key') then
        perform private.fail('INVALID_REQUEST');
      end if;
      insert into public.discovery_content_reqs (version_id, quest_no, key, cond, allow_hold)
      values (v_id, (r ->> 'quest')::smallint, r ->> 'key', r ->> 'cond', coalesce((r ->> 'allow_hold')::boolean, true));
    end loop;
  end if;
  if p_activate then
    update public.discovery_content_versions set status = 'retired' where status = 'active' and id <> v_id;
    update public.discovery_content_versions set status = 'active', activated_at = coalesce(activated_at, now()) where id = v_id;
  end if;
  perform private.audit('discovery.content_import', 'discovery_content', p_pack ->> 'version', p_actor, 'APP02_DISCOVERY',
    null, jsonb_build_object('activate', p_activate, 'sha256', p_pack ->> 'sha256'), null);
  return jsonb_build_object('id', v_id, 'version', p_pack ->> 'version', 'active', p_activate);
end $$;

create or replace function public.admin_discovery_import_content(p_pack jsonb, p_activate boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_admin(true);
begin
  return private.discovery_import_content(p_pack, p_activate, v_uid);
end $$;

-- ---------- 利用者向け RPC ----------
-- 教材の目次（解放済みのクエストの画面だけ）と能力・段階・章の定義
create or replace function public.discovery_outline() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := private.discovery_require(); v_ver uuid := private.discovery_active_version(); v_count integer;
begin
  if v_ver is null then perform private.fail('NOT_FOUND'); end if;
  v_count := private.discovery_count(v_uid);
  return jsonb_build_object(
    'version', (select version from public.discovery_content_versions where id = v_ver),
    'meta', (select meta - 'source_sha256' from public.discovery_content_versions where id = v_ver),
    'screens', coalesce((select jsonb_agg(jsonb_build_object('key', s.key, 'quest_no', s.quest_no, 'en', s.body ->> 'en', 'ja', s.body ->> 'ja',
                                  'ability', s.body -> 'ability', 'keys', s.body -> 'keys', 'labels', s.body -> 'labels', 'opts', s.body -> 'opts') order by s.sort)
                           from public.discovery_content_screens s
                          where s.version_id = v_ver and s.quest_no <= v_count + 1), '[]'::jsonb));
end $$;

-- 画面の教材・設問と本人の回答（未解放のクエストは取得できない）
create or replace function public.discovery_screen(p_key text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := private.discovery_require(); v_ver uuid := private.discovery_active_version(); v_s public.discovery_content_screens;
begin
  if v_ver is null then perform private.fail('NOT_FOUND'); end if;
  select * into v_s from public.discovery_content_screens where version_id = v_ver and key = p_key;
  if not found then perform private.fail('NOT_FOUND'); end if;
  if v_s.quest_no > private.discovery_count(v_uid) + 1 then perform private.fail('DISCOVERY_PREVIOUS_QUEST_INCOMPLETE'); end if;
  return jsonb_build_object('screen', v_s.body, 'quest_no', v_s.quest_no,
    'answers', coalesce((select jsonb_object_agg(a.item_key, jsonb_build_object('value', a.value, 'status', a.status, 'version', a.version))
                           from public.discovery_answers a where a.user_id = v_uid), '{}'::jsonb));
end $$;

-- 本人の全回答（成果物・診断結果の表示用）
create or replace function public.discovery_my_answers() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := private.discovery_require();
begin
  return coalesce((select jsonb_object_agg(a.item_key, jsonb_build_object('value', a.value, 'status', a.status, 'version', a.version, 'updated_at', a.updated_at))
                     from public.discovery_answers a where a.user_id = v_uid), '{}'::jsonb);
end $$;

-- 回答の自動保存（p_expected：画面が読み込んだ版。異なる場合は CONFLICT＝別の端末で先に保存）
create or replace function public.discovery_save_answer(p_key text, p_value jsonb, p_hold boolean default false, p_expected integer default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.discovery_require(); v_ver uuid := private.discovery_active_version();
        v_item public.discovery_content_items; v_status text; v_cur public.discovery_answers; v_new integer;
begin
  if v_ver is null then perform private.fail('NOT_FOUND'); end if;
  select * into v_item from public.discovery_content_items where version_id = v_ver and key = p_key;
  if not found then perform private.fail('INVALID_REQUEST'); end if;
  if v_item.quest_no > private.discovery_count(v_uid) + 1 then perform private.fail('DISCOVERY_PREVIOUS_QUEST_INCOMPLETE'); end if;
  v_status := private.discovery_validate(v_item.kind, v_item.vals, p_value, coalesce(p_hold, false));
  select * into v_cur from public.discovery_answers where user_id = v_uid and item_key = p_key for update;
  if p_expected is not null and coalesce(v_cur.version, 0) <> p_expected then perform private.fail('CONFLICT'); end if;
  v_new := coalesce(v_cur.version, 0) + 1;
  if v_status is null then
    delete from public.discovery_answers where user_id = v_uid and item_key = p_key;
  else
    insert into public.discovery_answers (user_id, item_key, value, status, version, updated_at)
    values (v_uid, p_key, case when v_status = 'hold' and v_item.kind = 'text' then '""'::jsonb else p_value end, v_status, v_new, now())
    on conflict (user_id, item_key) do update set value = excluded.value, status = excluded.status, version = excluded.version, updated_at = now();
  end if;
  insert into public.discovery_answer_history (user_id, item_key, value, status, version)
  values (v_uid, p_key, case when v_status is null then null else p_value end, v_status, v_new);
  return jsonb_build_object('key', p_key, 'status', coalesce(v_status, 'empty'), 'version', v_new, 'saved_at', now());
end $$;

-- クエストの状態（必須項目の充足）
create or replace function public.discovery_quest_status(p_quest smallint) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := private.discovery_require(); v_ver uuid := private.discovery_active_version();
begin
  if v_ver is null then perform private.fail('NOT_FOUND'); end if;
  if p_quest is null or p_quest not between 1 and 10 then perform private.fail('INVALID_REQUEST'); end if;
  return jsonb_build_object('quest_no', p_quest,
    'cleared', exists (select 1 from public.discovery_quest_clears where user_id = v_uid and quest_no = p_quest),
    'unlocked', p_quest <= private.discovery_count(v_uid) + 1,
    'missing', to_jsonb(private.discovery_missing(v_uid, v_ver, p_quest)));
end $$;

-- クエストの完了（サーバー判定。必須項目が揃っていなければ記録しない）
create or replace function public.discovery_complete_quest(p_quest smallint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.discovery_require(); v_ver uuid := private.discovery_active_version(); v_missing text[]; v_new boolean := false;
begin
  if v_ver is null then perform private.fail('NOT_FOUND'); end if;
  if p_quest is null or p_quest not between 1 and 10 then perform private.fail('INVALID_REQUEST'); end if;
  -- 同じ利用者の同時操作を直列化（複数端末からの同時完了）
  perform pg_advisory_xact_lock(hashtextextended('discovery:' || v_uid::text, 0));
  if not exists (select 1 from public.discovery_quest_clears where user_id = v_uid and quest_no = p_quest) then
    if p_quest > private.discovery_count(v_uid) + 1 then perform private.fail('DISCOVERY_PREVIOUS_QUEST_INCOMPLETE'); end if;
    v_missing := private.discovery_missing(v_uid, v_ver, p_quest);
    if cardinality(v_missing) = 0 then
      v_new := private.discovery_record_quest_clear(v_uid, p_quest, 'content:' || (select version from public.discovery_content_versions where id = v_ver));
    end if;
  else
    v_missing := '{}';
  end if;
  return jsonb_build_object('quest_no', p_quest, 'cleared_now', v_new, 'missing', to_jsonb(v_missing),
                            'progress', private.discovery_progress_of(v_uid));
end $$;

create or replace function public.discovery_conditions() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := private.discovery_require();
begin
  return private.discovery_conditions_of(v_uid);
end $$;

-- 正式修了：10 クエスト完了かつ 13 条件すべて成立が条件（本人の操作でのみ）
create or replace function public.discovery_complete() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.discovery_require(); v_done timestamptz; v_conds jsonb;
begin
  select completed_at into v_done from public.discovery_progress_state where user_id = v_uid;
  if v_done is not null then return private.discovery_progress_of(v_uid); end if;
  if private.discovery_count(v_uid) < 10 then perform private.fail('DISCOVERY_NOT_READY'); end if;
  v_conds := private.discovery_conditions_of(v_uid);
  if jsonb_array_length(v_conds) < 13 or exists (select 1 from jsonb_array_elements(v_conds) c where (c ->> 'satisfied')::boolean is not true) then
    perform private.fail('DISCOVERY_NOT_READY');
  end if;
  insert into public.discovery_progress_state (user_id, completed_at, updated_at) values (v_uid, now(), now())
  on conflict (user_id) do update set completed_at = coalesce(public.discovery_progress_state.completed_at, now()), updated_at = now();
  perform private.audit('discovery.complete', 'discovery', v_uid::text, v_uid, 'APP02_DISCOVERY', null, jsonb_build_object('completed', true), null);
  return private.discovery_progress_of(v_uid);
end $$;

-- APP00・APP01 の本人の確定済み回答（読み取りのみ・本人のみ。未回答は空＝未確認）
create or replace function private.discovery_profile_of(p_uid uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'app00', coalesce((select jsonb_agg(jsonb_build_object('quest_no', q.quest_no, 'treasure', q.treasure, 'confirmed_at', q.confirmed_at) order by q.quest_no)
                         from public.a0_quests q
                        where q.user_id = p_uid and q.confirmed_at is not null and btrim(q.treasure) <> ''), '[]'::jsonb),
    'app01', coalesce((select jsonb_object_agg(h.stage_no::text, h.answers)
                         from (select distinct on (stage_no) stage_no, answers from public.app01_stage_history
                                where user_id = p_uid and stage_no in (1, 4, 5, 6, 9) order by stage_no, version desc) h), '{}'::jsonb))
$$;

create or replace function public.discovery_profile() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := private.discovery_require();
begin
  return private.discovery_profile_of(v_uid);
end $$;

-- 成果物の生成（サーバーが本人の回答・APP00/APP01 から作る。画面からの内容は受け付けない）
create or replace function public.discovery_book_generate() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.discovery_require(); v_ver uuid := private.discovery_active_version(); v_no integer; v_cver text;
begin
  if v_ver is null then perform private.fail('NOT_FOUND'); end if;
  if private.discovery_count(v_uid) < 9 then perform private.fail('DISCOVERY_PREVIOUS_QUEST_INCOMPLETE'); end if;
  perform pg_advisory_xact_lock(hashtextextended('discovery-book:' || v_uid::text, 0));
  select coalesce(max(version_no), 0) + 1 into v_no from public.discovery_books where user_id = v_uid;
  select version into v_cver from public.discovery_content_versions where id = v_ver;
  insert into public.discovery_books (user_id, version_no, content_version, snapshot)
  values (v_uid, v_no, v_cver, jsonb_build_object(
    'name', (select coalesce(nullif(display_name, ''), '') from public.profiles where id = v_uid),
    'profile', private.discovery_profile_of(v_uid),
    'answers', coalesce((select jsonb_object_agg(a.item_key, jsonb_build_object('value', a.value, 'status', a.status))
                           from public.discovery_answers a where a.user_id = v_uid), '{}'::jsonb)));
  perform private.audit('discovery.book_generate', 'discovery_book', v_no::text, v_uid, 'APP02_DISCOVERY', null, jsonb_build_object('version_no', v_no), null);
  return jsonb_build_object('version_no', v_no);
end $$;

create or replace function public.discovery_book_confirm(p_version integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.discovery_require(); v_rows integer;
begin
  update public.discovery_books set confirmed_at = coalesce(confirmed_at, now()) where user_id = v_uid and version_no = p_version;
  get diagnostics v_rows = row_count;
  if v_rows = 0 then perform private.fail('NOT_FOUND'); end if;
  perform private.audit('discovery.book_confirm', 'discovery_book', p_version::text, v_uid, 'APP02_DISCOVERY', null, jsonb_build_object('version_no', p_version), null);
  return jsonb_build_object('version_no', p_version, 'confirmed', true);
end $$;

-- ---------- 進捗画像：非公開ストレージ ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('discovery-private', 'discovery-private', false, 5242880, array['image/webp'])
on conflict (id) do update set public = false;

-- progress/discovery_progress_XXX(-960).webp：到達済み＋次の 1 段階（90% まで）。100% は正式修了後のみ
create or replace function private.discovery_object_allowed(p_name text, p_uid uuid default auth.uid()) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare m text[]; v_level integer; v_count integer; v_done boolean; v_display integer;
begin
  if p_uid is null or not private.has_app_access('APP02_DISCOVERY', p_uid) then return false; end if;
  m := regexp_match(p_name, '^progress/discovery_progress_(000|010|020|030|040|050|060|070|080|090|100)(-960)?\.webp$');
  if m is null then return false; end if;
  v_level := m[1]::integer / 10;
  v_count := private.discovery_count(p_uid);
  v_done := exists (select 1 from public.discovery_progress_state where user_id = p_uid and completed_at is not null);
  v_display := case when v_done and v_count = 10 then 10 else least(v_count, 9) end;
  return v_level <= v_display or (v_level = v_display + 1 and v_level <= 9);
end $$;

create policy discovery_private_select on storage.objects for select to authenticated
  using (bucket_id = 'discovery-private' and private.discovery_object_allowed(name));

-- ---------- 権限 ----------
revoke execute on function private.discovery_active_version(), private.discovery_count(uuid),
  private.discovery_validate(text, text[], jsonb, boolean), private.discovery_missing(uuid, uuid, smallint),
  private.discovery_conditions_of(uuid), private.discovery_import_content(jsonb, boolean, uuid),
  private.discovery_profile_of(uuid) from public, anon, authenticated;
revoke execute on function private.discovery_object_allowed(text, uuid) from public, anon;
grant execute on function private.discovery_object_allowed(text, uuid) to authenticated;
revoke execute on function public.admin_discovery_import_content(jsonb, boolean), public.discovery_outline(), public.discovery_screen(text),
  public.discovery_my_answers(), public.discovery_save_answer(text, jsonb, boolean, integer), public.discovery_quest_status(smallint),
  public.discovery_complete_quest(smallint), public.discovery_conditions(), public.discovery_complete(), public.discovery_profile(),
  public.discovery_book_generate(), public.discovery_book_confirm(integer) from public, anon;
grant execute on function public.admin_discovery_import_content(jsonb, boolean), public.discovery_outline(), public.discovery_screen(text),
  public.discovery_my_answers(), public.discovery_save_answer(text, jsonb, boolean, integer), public.discovery_quest_status(smallint),
  public.discovery_complete_quest(smallint), public.discovery_conditions(), public.discovery_complete(), public.discovery_profile(),
  public.discovery_book_generate(), public.discovery_book_confirm(integer) to authenticated;
