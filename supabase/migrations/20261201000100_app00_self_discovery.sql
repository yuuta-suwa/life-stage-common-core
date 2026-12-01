-- =====================================================================
-- 0019 APP00 SELF DISCOVERY（LIFE STAGE 1.0 / SELF LEADERSHIP）
--
-- 原典：APP00 開発構想書 Concept v1.0（25p）・開発仕様書 v1.0 技術精査用（40p）・
--       Claude Code 引き継ぎ構想設計仕様書 Ver.1.0・ビジュアル指示書 Ver.1.0（2026-11-30）
--  * 15 QUEST × 7工程（HOOK→STORY→MISSION→DISCOVERY→MY TREASURE→CLEAR→NEXT STORY）。
--  * 回答原文（answers）・AI 仮説（discovery.ai_text）・本人が確定した発見（treasure）を分離し、確定ごとに版を残す。
--  * 前の QUEST を確定すると次が開く。確定済みを編集すると「進行中」に戻り、再確定で新しい版になる。
--  * 端末間同期はサーバーが正本。保存時に最後に読み込んだ更新時刻を照合し、無条件の上書きを防ぐ（CONFLICT）。
--  * 本文は本人のみ閲覧。管理者向けの本文閲覧はない。共有は既存 data_shares（本人が選んだ章のみ・担当メンター）。
--  * APP01 への連携は既存の app_snapshots／transfer_routes（APP00 self_discovery 1.0 → APP01）。
--  * APP00 修了で APP01 の利用権限は付与しない（権限は管理者設定）。
-- =====================================================================

insert into public.apps (code, name_en, name_ja, description, lifecycle, sort_order, data_classification)
values ('APP00', 'SELF DISCOVERY', 'APP00 自己発見（SELF DISCOVERY）',
        'LIFE STAGE 1.0｜自分という、未知の世界を旅する。ROOTS・ROMAN・LEGACY', 'active', 5, 'sensitive')
on conflict (code) do nothing;

insert into public.app_snapshot_types (app_code, snapshot_type, schema_version, required_keys, description) values
  ('APP00', 'self_discovery', '1.0',
   array['discovery_id','completed_at','curriculum_version','current_position','timeline','victories','basic_needs',
         'values','character','roots','roman','life_conditions','legacy','consent_version'],
   'MY SELF DISCOVERY 確定スナップショット（APP00 仕様書 §29）。本人が確定した発見のみ')
on conflict do nothing;
insert into public.transfer_routes (source_app, snapshot_type, schema_version, target_app, description) values
  ('APP00', 'self_discovery', '1.0', 'APP01', '自己発見 → 人生設計（APP01 は参照として表示。入力内容は自動で上書きしない）')
on conflict do nothing;

-- ---------------------------------------------------------------------
-- テーブル
-- ---------------------------------------------------------------------
create table public.a0_profile (
  user_id          uuid primary key references public.profiles(id) on delete cascade,
  onboarded_at     timestamptz,
  consent_version  text not null default '' check (length(consent_version) <= 32),
  opening_seen_at  timestamptz,
  reduce_motion    boolean not null default false,
  sound_on         boolean not null default false,
  flags            jsonb not null default '{}'::jsonb check (jsonb_typeof(flags) = 'object' and pg_column_size(flags) <= 8192),
  final_text       text not null default '' check (length(final_text) <= 6000),
  final_confirmed_at timestamptz,
  updated_at       timestamptz not null default now()
);

create table public.a0_quests (
  user_id       uuid not null references public.profiles(id) on delete cascade,
  quest_no      smallint not null check (quest_no between 1 and 15),
  status        text not null default 'in_progress' check (status in ('in_progress','hold','completed')),
  step          text not null default 'hook' check (step in ('hook','story','mission','discovery','treasure','clear')),
  answers       jsonb not null default '{}'::jsonb check (jsonb_typeof(answers) = 'object' and pg_column_size(answers) <= 262144),
  discovery     jsonb not null default '{}'::jsonb check (jsonb_typeof(discovery) = 'object' and pg_column_size(discovery) <= 131072),
  treasure      text not null default '' check (length(treasure) <= 8000),
  version       integer not null default 0,
  confirmed_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  primary key (user_id, quest_no)
);

create table public.a0_quest_history (
  id            bigint generated always as identity primary key,
  user_id       uuid not null references public.profiles(id) on delete cascade,
  quest_no      smallint not null,
  version       integer not null,
  answers       jsonb not null,
  discovery     jsonb not null,
  treasure      text not null,
  confirmed_at  timestamptz not null default now(),
  unique (user_id, quest_no, version)
);

create table public.a0_victories (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles(id) on delete cascade,
  client_key   uuid not null,
  category     text not null check (category in ('achievement','challenge','overcome','contribution','continuation','growth')),
  period       text not null check (period in ('childhood','student','adult','present')),
  age_label    text not null default '' check (length(age_label) <= 40),
  title        text not null check (length(trim(title)) between 1 and 200),
  action       text not null default '' check (length(action) <= 2000),
  result       text not null default '' check (length(result) <= 2000),
  strength     text not null default '' check (length(strength) <= 500),
  sort_order   integer not null default 0,
  included     boolean not null default true,
  deleted_at   timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (user_id, client_key)
);
create index a0_victories_user_idx on public.a0_victories (user_id, sort_order) where deleted_at is null;

create table public.a0_journey (
  user_id        uuid primary key references public.profiles(id) on delete cascade,
  template       text not null default 'stairway' check (template in ('stairway','journey','roots','ascent')),
  reflection     jsonb not null default '{}'::jsonb check (jsonb_typeof(reflection) = 'object' and pg_column_size(reflection) <= 32768),
  version        integer not null default 0,
  confirmed_at   timestamptz,
  updated_at     timestamptz not null default now()
);
create table public.a0_journey_history (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  version     integer not null,
  template    text not null,
  items       jsonb not null,
  reflection  jsonb not null,
  confirmed_at timestamptz not null default now()
);

create table public.a0_daily (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  client_key  uuid not null,
  on_date     date not null,
  answers     jsonb not null check (jsonb_typeof(answers) = 'object' and pg_column_size(answers) <= 16384),
  created_at  timestamptz not null default now(),
  unique (user_id, client_key)
);
create index a0_daily_user_idx on public.a0_daily (user_id, on_date desc);

create table public.a0_commitments (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  client_key  uuid not null,
  promise     text not null check (length(trim(promise)) between 1 and 500),
  reason      text not null default '' check (length(reason) <= 1000),
  due_on      date,
  condition   text not null default '' check (length(condition) <= 500),
  result      text check (result in ('done','partial','not_done')),
  learning    text not null default '' check (length(learning) <= 1000),
  improvement text not null default '' check (length(improvement) <= 1000),
  deleted_at  timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, client_key)
);

create table public.a0_practice (
  user_id       uuid not null references public.profiles(id) on delete cascade,
  day_no        smallint not null check (day_no between 1 and 30),
  practiced_on  date,
  note          text not null check (length(trim(note)) between 1 and 1000),
  updated_at    timestamptz not null default now(),
  primary key (user_id, day_no)
);

create table public.a0_scores (
  id           bigint generated always as identity primary key,
  user_id      uuid not null references public.profiles(id) on delete cascade,
  timing       text not null check (timing in ('start','end','app01_end')),
  answers      jsonb not null check (jsonb_typeof(answers) = 'array' and jsonb_array_length(answers) = 15),
  form_version text not null default '1.0',
  measured_at  timestamptz not null default now()
);
create index a0_scores_user_idx on public.a0_scores (user_id, timing, measured_at desc);

create table public.a0_book_versions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  version     integer not null,
  snapshot    jsonb not null check (jsonb_typeof(snapshot) = 'object' and pg_column_size(snapshot) <= 1048576),
  note        text not null default '' check (length(note) <= 200),
  created_at  timestamptz not null default now(),
  unique (user_id, version)
);

create trigger a0_profile_touch before update on public.a0_profile for each row execute function private.touch_updated_at();
create trigger a0_quests_touch before update on public.a0_quests for each row execute function private.touch_updated_at();
create trigger a0_victories_touch before update on public.a0_victories for each row execute function private.touch_updated_at();
create trigger a0_journey_touch before update on public.a0_journey for each row execute function private.touch_updated_at();
create trigger a0_commitments_touch before update on public.a0_commitments for each row execute function private.touch_updated_at();
create trigger a0_practice_touch before update on public.a0_practice for each row execute function private.touch_updated_at();

-- 履歴は改ざん不可（アカウント削除の連鎖削除は許可）
create or replace function private.a0_history_immutable() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform private.fail('HISTORY_IMMUTABLE');
  return null;
end $$;
create trigger a0_quest_history_immutable before update on public.a0_quest_history for each row execute function private.a0_history_immutable();
create trigger a0_journey_history_immutable before update on public.a0_journey_history for each row execute function private.a0_history_immutable();
create trigger a0_book_versions_immutable before update on public.a0_book_versions for each row execute function private.a0_history_immutable();

-- ---------------------------------------------------------------------
-- 権限・RLS（本人のみ閲覧。書き込みは RPC のみ）
-- ---------------------------------------------------------------------
alter table public.a0_profile enable row level security;
alter table public.a0_quests enable row level security;
alter table public.a0_quest_history enable row level security;
alter table public.a0_victories enable row level security;
alter table public.a0_journey enable row level security;
alter table public.a0_journey_history enable row level security;
alter table public.a0_daily enable row level security;
alter table public.a0_commitments enable row level security;
alter table public.a0_practice enable row level security;
alter table public.a0_scores enable row level security;
alter table public.a0_book_versions enable row level security;
revoke all on public.a0_profile, public.a0_quests, public.a0_quest_history, public.a0_victories, public.a0_journey,
  public.a0_journey_history, public.a0_daily, public.a0_commitments, public.a0_practice, public.a0_scores,
  public.a0_book_versions from anon, authenticated;
grant select on public.a0_profile, public.a0_quests, public.a0_quest_history, public.a0_victories, public.a0_journey,
  public.a0_journey_history, public.a0_daily, public.a0_commitments, public.a0_practice, public.a0_scores,
  public.a0_book_versions to authenticated;

create policy a0_profile_select on public.a0_profile for select to authenticated using (user_id = auth.uid() and private.has_app_access('APP00'));
create policy a0_quests_select on public.a0_quests for select to authenticated using (user_id = auth.uid() and private.has_app_access('APP00'));
create policy a0_quest_history_select on public.a0_quest_history for select to authenticated using (user_id = auth.uid() and private.has_app_access('APP00'));
create policy a0_victories_select on public.a0_victories for select to authenticated using (user_id = auth.uid() and deleted_at is null and private.has_app_access('APP00'));
create policy a0_journey_select on public.a0_journey for select to authenticated using (user_id = auth.uid() and private.has_app_access('APP00'));
create policy a0_journey_history_select on public.a0_journey_history for select to authenticated using (user_id = auth.uid() and private.has_app_access('APP00'));
create policy a0_daily_select on public.a0_daily for select to authenticated using (user_id = auth.uid() and private.has_app_access('APP00'));
create policy a0_commitments_select on public.a0_commitments for select to authenticated using (user_id = auth.uid() and deleted_at is null and private.has_app_access('APP00'));
create policy a0_practice_select on public.a0_practice for select to authenticated using (user_id = auth.uid() and private.has_app_access('APP00'));
create policy a0_scores_select on public.a0_scores for select to authenticated using (user_id = auth.uid() and private.has_app_access('APP00'));
create policy a0_book_versions_select on public.a0_book_versions for select to authenticated using (user_id = auth.uid() and private.has_app_access('APP00'));

-- ---------------------------------------------------------------------
-- 共通
-- ---------------------------------------------------------------------
create or replace function private.a0_require(p_started boolean default true) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := private.require_active_user();
begin
  if not private.has_app_access('APP00', v_uid) then perform private.fail('APP_ACCESS_DENIED'); end if;
  if p_started and not exists (select 1 from public.a0_profile where user_id = v_uid and onboarded_at is not null) then
    perform private.fail('APP00_NOT_STARTED');
  end if;
  return v_uid;
end $$;

create or replace function private.a0_today() returns date
language sql stable set search_path = '' as $$ select (now() at time zone 'Asia/Tokyo')::date $$;

-- QUEST n は QUEST n-1 の確定後に開く
create or replace function private.a0_quest_open(p_uid uuid, p_no integer) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_no = 1 or exists (select 1 from public.a0_quests q where q.user_id = p_uid and q.quest_no = p_no - 1 and q.confirmed_at is not null)
$$;

-- ---------------------------------------------------------------------
-- プロフィール・設定・旅の開始（同意）
-- ---------------------------------------------------------------------
create or replace function public.a0_save_profile(p_data jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := private.a0_require(false);
  v_flags jsonb;
begin
  if p_data is null or jsonb_typeof(p_data) <> 'object' then perform private.fail('INVALID_REQUEST'); end if;
  insert into public.a0_profile(user_id) values (v_uid) on conflict (user_id) do nothing;
  if p_data ? 'consent_version' then
    if coalesce(trim(p_data->>'consent_version'), '') = '' then perform private.fail('CONSENT_REQUIRED'); end if;
    update public.a0_profile set onboarded_at = coalesce(onboarded_at, now()), consent_version = left(p_data->>'consent_version', 32)
     where user_id = v_uid;
    insert into public.consent_records(user_id, consent_type, consent_version, app_code, source)
      values (v_uid, 'app00_terms', left(p_data->>'consent_version', 32), 'APP00', 'web');
    perform private.audit('app00.start', 'app', 'APP00', v_uid, 'APP00');
  end if;
  if p_data ? 'opening_seen' then update public.a0_profile set opening_seen_at = coalesce(opening_seen_at, now()) where user_id = v_uid; end if;
  if p_data ? 'reduce_motion' then update public.a0_profile set reduce_motion = coalesce((p_data->>'reduce_motion')::boolean, false) where user_id = v_uid; end if;
  if p_data ? 'sound_on' then update public.a0_profile set sound_on = coalesce((p_data->>'sound_on')::boolean, false) where user_id = v_uid; end if;
  if p_data ? 'flag' then
    if (p_data->>'flag') !~ '^[a-z0-9_]{1,40}$' then perform private.fail('INVALID_REQUEST'); end if;
    update public.a0_profile set flags = flags || jsonb_build_object(p_data->>'flag', now()) where user_id = v_uid;
  end if;
  select flags into v_flags from public.a0_profile where user_id = v_uid;
  return jsonb_build_object('ok', true, 'flags', v_flags);
end $$;

-- ---------------------------------------------------------------------
-- QUEST の保存・確定
-- ---------------------------------------------------------------------
-- 回答・工程の保存（自動保存）。p_expected は最後に読み込んだ更新時刻（他端末の保存を上書きしない）
create or replace function public.a0_save_quest(p_no integer, p_answers jsonb, p_step text, p_expected timestamptz) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := private.a0_require();
  v_row public.a0_quests;
begin
  if p_no is null or p_no not between 1 and 15 then perform private.fail('INVALID_REQUEST'); end if;
  if not private.a0_quest_open(v_uid, p_no) then perform private.fail('QUEST_LOCKED'); end if;
  if p_answers is not null and (jsonb_typeof(p_answers) <> 'object' or pg_column_size(p_answers) > 262144) then perform private.fail('PAYLOAD_TOO_LARGE'); end if;
  if p_step is not null and p_step not in ('hook','story','mission','discovery','treasure','clear') then perform private.fail('INVALID_REQUEST'); end if;
  select * into v_row from public.a0_quests where user_id = v_uid and quest_no = p_no for update;
  if not found then
    insert into public.a0_quests(user_id, quest_no, answers, step)
      values (v_uid, p_no, coalesce(p_answers, '{}'::jsonb), coalesce(p_step, 'hook')) returning * into v_row;
    return jsonb_build_object('updated_at', v_row.updated_at, 'status', v_row.status, 'version', v_row.version);
  end if;
  if p_expected is not null and v_row.updated_at <> p_expected then perform private.fail('CONFLICT'); end if;
  update public.a0_quests set
    answers = coalesce(p_answers, answers),
    step = coalesce(p_step, step),
    -- 確定済みの回答を編集したら「進行中」に戻す（再確定で新しい版）
    status = case when p_answers is not null and p_answers is distinct from answers then 'in_progress'
                  when status = 'hold' then 'in_progress' else status end
  where user_id = v_uid and quest_no = p_no returning * into v_row;
  return jsonb_build_object('updated_at', v_row.updated_at, 'status', v_row.status, 'version', v_row.version);
end $$;

-- AI 分析の貼り付け・発見カード・MY TREASURE の下書き
create or replace function public.a0_save_discovery(p_no integer, p_discovery jsonb, p_treasure text, p_expected timestamptz) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := private.a0_require();
  v_row public.a0_quests;
begin
  if p_no is null or p_no not between 1 and 15 then perform private.fail('INVALID_REQUEST'); end if;
  if p_discovery is not null and (jsonb_typeof(p_discovery) <> 'object' or pg_column_size(p_discovery) > 131072) then perform private.fail('PAYLOAD_TOO_LARGE'); end if;
  if p_treasure is not null and length(p_treasure) > 8000 then perform private.fail('PAYLOAD_TOO_LARGE'); end if;
  select * into v_row from public.a0_quests where user_id = v_uid and quest_no = p_no for update;
  if not found then perform private.fail('NOT_FOUND'); end if;
  if p_expected is not null and v_row.updated_at <> p_expected then perform private.fail('CONFLICT'); end if;
  update public.a0_quests set
    discovery = coalesce(p_discovery, discovery),
    treasure = coalesce(p_treasure, treasure),
    status = case when (p_treasure is not null and p_treasure is distinct from treasure)
                    or (p_discovery is not null and p_discovery is distinct from discovery) then 'in_progress' else status end
  where user_id = v_uid and quest_no = p_no returning * into v_row;
  return jsonb_build_object('updated_at', v_row.updated_at, 'status', v_row.status);
end $$;

-- 中断（保留）・再開
create or replace function public.a0_set_hold(p_no integer, p_hold boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_uid uuid := private.a0_require();
begin
  update public.a0_quests set status = case when p_hold then 'hold' else 'in_progress' end
   where user_id = v_uid and quest_no = p_no and status <> 'completed';
  if not found then perform private.fail('NOT_FOUND'); end if;
  return jsonb_build_object('quest_no', p_no, 'status', case when p_hold then 'hold' else 'in_progress' end);
end $$;

-- 本人による確定（MY TREASURE が必要。Q05 は経験の記録が1件以上必要）。確定ごとに新しい版
create or replace function public.a0_confirm_quest(p_no integer) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := private.a0_require();
  v_row public.a0_quests;
  v_ver integer;
begin
  select * into v_row from public.a0_quests where user_id = v_uid and quest_no = p_no for update;
  if not found then perform private.fail('NOT_FOUND'); end if;
  if not private.a0_quest_open(v_uid, p_no) then perform private.fail('QUEST_LOCKED'); end if;
  if v_row.answers = '{}'::jsonb then perform private.fail('ANSWER_REQUIRED'); end if;
  if length(trim(v_row.treasure)) = 0 then perform private.fail('TREASURE_REQUIRED'); end if;
  if p_no = 5 and not exists (select 1 from public.a0_victories where user_id = v_uid and deleted_at is null) then
    perform private.fail('VICTORY_REQUIRED');
  end if;
  if v_row.status = 'completed' then
    return jsonb_build_object('quest_no', p_no, 'version', v_row.version, 'changed', false);
  end if;
  v_ver := v_row.version + 1;
  update public.a0_quests set status = 'completed', step = 'clear', version = v_ver, confirmed_at = now()
   where user_id = v_uid and quest_no = p_no;
  insert into public.a0_quest_history(user_id, quest_no, version, answers, discovery, treasure)
    values (v_uid, p_no, v_ver, v_row.answers, v_row.discovery, v_row.treasure);
  perform private.audit('app00.quest_confirm', 'app00_quest', p_no::text, v_uid, 'APP00', null, jsonb_build_object('version', v_ver));
  return jsonb_build_object('quest_no', p_no, 'version', v_ver, 'changed', true, 'first_time', v_ver = 1);
end $$;

-- ---------------------------------------------------------------------
-- VICTORY JOURNEY（Q05）
-- ---------------------------------------------------------------------
create or replace function public.a0_save_victory(p_id uuid, p_client_key uuid, p_data jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid  uuid := private.a0_require();
  v_id   uuid;
  v_ord  integer;
begin
  if not private.a0_quest_open(v_uid, 5) then perform private.fail('QUEST_LOCKED'); end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then perform private.fail('INVALID_REQUEST'); end if;
  if coalesce(trim(p_data->>'title'), '') = '' then perform private.fail('REQUIRED_MISSING'); end if;
  if coalesce(p_data->>'category', '') not in ('achievement','challenge','overcome','contribution','continuation','growth')
     or coalesce(p_data->>'period', '') not in ('childhood','student','adult','present') then perform private.fail('INVALID_REQUEST'); end if;
  if p_id is null then
    if p_client_key is null then perform private.fail('INVALID_REQUEST'); end if;
    select id into v_id from public.a0_victories where user_id = v_uid and client_key = p_client_key;
    if v_id is not null then return jsonb_build_object('id', v_id, 'duplicate_request', true); end if;
    select coalesce(max(sort_order), 0) + 1 into v_ord from public.a0_victories where user_id = v_uid;
    insert into public.a0_victories(user_id, client_key, category, period, age_label, title, action, result, strength, sort_order)
    values (v_uid, p_client_key, p_data->>'category', p_data->>'period', left(coalesce(p_data->>'age_label', ''), 40),
            left(trim(p_data->>'title'), 200), left(coalesce(p_data->>'action', ''), 2000), left(coalesce(p_data->>'result', ''), 2000),
            left(coalesce(p_data->>'strength', ''), 500), v_ord)
    returning id into v_id;
    return jsonb_build_object('id', v_id);
  end if;
  update public.a0_victories set category = p_data->>'category', period = p_data->>'period',
    age_label = left(coalesce(p_data->>'age_label', ''), 40), title = left(trim(p_data->>'title'), 200),
    action = left(coalesce(p_data->>'action', ''), 2000), result = left(coalesce(p_data->>'result', ''), 2000),
    strength = left(coalesce(p_data->>'strength', ''), 500),
    included = coalesce((p_data->>'included')::boolean, included)
  where id = p_id and user_id = v_uid and deleted_at is null;
  if not found then perform private.fail('NOT_FOUND'); end if;
  return jsonb_build_object('id', p_id);
end $$;

create or replace function public.a0_delete_victory(p_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_uid uuid := private.a0_require();
begin
  update public.a0_victories set deleted_at = now() where id = p_id and user_id = v_uid and deleted_at is null;
  if not found then perform private.fail('NOT_FOUND'); end if;
  return jsonb_build_object('deleted', true);
end $$;

-- 並べ替え（渡された順に 1.. を振る。本人の記録のみ）
create or replace function public.a0_reorder_victories(p_ids uuid[]) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := private.a0_require();
  i integer;
begin
  if p_ids is null or cardinality(p_ids) > 300 then perform private.fail('INVALID_REQUEST'); end if;
  for i in 1 .. cardinality(p_ids) loop
    update public.a0_victories set sort_order = i where id = p_ids[i] and user_id = v_uid;
  end loop;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.a0_save_journey(p_template text, p_reflection jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_uid uuid := private.a0_require();
begin
  if p_template is not null and p_template not in ('stairway','journey','roots','ascent') then perform private.fail('INVALID_REQUEST'); end if;
  if p_reflection is not null and (jsonb_typeof(p_reflection) <> 'object' or pg_column_size(p_reflection) > 32768) then perform private.fail('INVALID_REQUEST'); end if;
  insert into public.a0_journey(user_id, template, reflection) values (v_uid, coalesce(p_template, 'stairway'), coalesce(p_reflection, '{}'::jsonb))
  on conflict (user_id) do update set template = coalesce(p_template, public.a0_journey.template),
    reflection = coalesce(p_reflection, public.a0_journey.reflection);
  return jsonb_build_object('ok', true);
end $$;

-- 作品の確定（掲載する経験と振り返りを版として保存。非掲載の経験は削除しない）
create or replace function public.a0_confirm_journey() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := private.a0_require();
  v_j   public.a0_journey;
  v_items jsonb;
  v_ver integer;
begin
  select * into v_j from public.a0_journey where user_id = v_uid for update;
  if not found then perform private.fail('NOT_FOUND'); end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', v.id, 'category', v.category, 'period', v.period, 'age_label', v.age_label,
           'title', v.title, 'action', v.action, 'result', v.result, 'strength', v.strength) order by v.sort_order), '[]'::jsonb)
    into v_items from public.a0_victories v where v.user_id = v_uid and v.deleted_at is null and v.included;
  if jsonb_array_length(v_items) = 0 then perform private.fail('VICTORY_REQUIRED'); end if;
  v_ver := v_j.version + 1;
  update public.a0_journey set version = v_ver, confirmed_at = now() where user_id = v_uid;
  insert into public.a0_journey_history(user_id, version, template, items, reflection) values (v_uid, v_ver, v_j.template, v_items, v_j.reflection);
  perform private.audit('app00.journey_confirm', 'app00_journey', v_ver::text, v_uid, 'APP00');
  return jsonb_build_object('version', v_ver, 'count', jsonb_array_length(v_items));
end $$;

-- ---------------------------------------------------------------------
-- DAILY VICTORY・SELF COMMITMENT・30 DAYS PRACTICE（未実施を罰しない）
-- ---------------------------------------------------------------------
create or replace function public.a0_add_daily(p_client_key uuid, p_date date, p_answers jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := private.a0_require();
  v_id  uuid;
begin
  if p_client_key is null or p_date is null then perform private.fail('INVALID_REQUEST'); end if;
  if p_date > private.a0_today() then perform private.fail('FUTURE_DATE'); end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' or pg_column_size(p_answers) > 16384 then perform private.fail('INVALID_REQUEST'); end if;
  if not exists (select 1 from jsonb_each_text(p_answers) e where length(trim(e.value)) > 0) then perform private.fail('REQUIRED_MISSING'); end if;
  select id into v_id from public.a0_daily where user_id = v_uid and client_key = p_client_key;
  if v_id is not null then return jsonb_build_object('id', v_id, 'duplicate_request', true); end if;
  insert into public.a0_daily(user_id, client_key, on_date, answers) values (v_uid, p_client_key, p_date, p_answers) returning id into v_id;
  return jsonb_build_object('id', v_id);
end $$;

create or replace function public.a0_delete_daily(p_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_uid uuid := private.a0_require();
begin
  delete from public.a0_daily where id = p_id and user_id = v_uid;
  if not found then perform private.fail('NOT_FOUND'); end if;
  return jsonb_build_object('deleted', true);
end $$;

create or replace function public.a0_save_commitment(p_id uuid, p_client_key uuid, p_data jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := private.a0_require();
  v_id  uuid;
  v_due date;
  v_res text := nullif(p_data->>'result', '');
begin
  if p_data is null or jsonb_typeof(p_data) <> 'object' then perform private.fail('INVALID_REQUEST'); end if;
  if coalesce(trim(p_data->>'promise'), '') = '' then perform private.fail('REQUIRED_MISSING'); end if;
  if v_res is not null and v_res not in ('done','partial','not_done') then perform private.fail('INVALID_REQUEST'); end if;
  begin v_due := nullif(p_data->>'due_on', '')::date; exception when others then perform private.fail('INVALID_DATE'); end;
  if p_id is null then
    if p_client_key is null then perform private.fail('INVALID_REQUEST'); end if;
    select id into v_id from public.a0_commitments where user_id = v_uid and client_key = p_client_key;
    if v_id is not null then return jsonb_build_object('id', v_id, 'duplicate_request', true); end if;
    insert into public.a0_commitments(user_id, client_key, promise, reason, due_on, condition)
    values (v_uid, p_client_key, left(trim(p_data->>'promise'), 500), left(coalesce(p_data->>'reason', ''), 1000), v_due,
            left(coalesce(p_data->>'condition', ''), 500)) returning id into v_id;
    return jsonb_build_object('id', v_id);
  end if;
  update public.a0_commitments set promise = left(trim(p_data->>'promise'), 500), reason = left(coalesce(p_data->>'reason', ''), 1000),
    due_on = v_due, condition = left(coalesce(p_data->>'condition', ''), 500), result = v_res,
    learning = left(coalesce(p_data->>'learning', ''), 1000), improvement = left(coalesce(p_data->>'improvement', ''), 1000)
  where id = p_id and user_id = v_uid and deleted_at is null;
  if not found then perform private.fail('NOT_FOUND'); end if;
  return jsonb_build_object('id', p_id);
end $$;

create or replace function public.a0_delete_commitment(p_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_uid uuid := private.a0_require();
begin
  update public.a0_commitments set deleted_at = now() where id = p_id and user_id = v_uid and deleted_at is null;
  if not found then perform private.fail('NOT_FOUND'); end if;
  return jsonb_build_object('deleted', true);
end $$;

create or replace function public.a0_save_practice(p_day integer, p_date date, p_note text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_uid uuid := private.a0_require();
begin
  if p_day is null or p_day not between 1 and 30 then perform private.fail('INVALID_REQUEST'); end if;
  if p_date is not null and p_date > private.a0_today() then perform private.fail('FUTURE_DATE'); end if;
  if coalesce(trim(p_note), '') = '' then
    delete from public.a0_practice where user_id = v_uid and day_no = p_day;
    return jsonb_build_object('day', p_day, 'cleared', true);
  end if;
  insert into public.a0_practice(user_id, day_no, practiced_on, note) values (v_uid, p_day, p_date, left(trim(p_note), 1000))
  on conflict (user_id, day_no) do update set practiced_on = excluded.practiced_on, note = excluded.note;
  return jsonb_build_object('day', p_day);
end $$;

-- ---------------------------------------------------------------------
-- 3 SCORE（各1〜5 × 15項目。開始時は旅の開始前でも測定できる）
-- ---------------------------------------------------------------------
create or replace function public.a0_save_score(p_timing text, p_answers jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := private.a0_require(p_timing <> 'start');
  v_bad integer;
begin
  if p_timing not in ('start','end','app01_end') then perform private.fail('INVALID_REQUEST'); end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'array' or jsonb_array_length(p_answers) <> 15 then perform private.fail('SCORE_INCOMPLETE'); end if;
  select count(*) into v_bad from jsonb_array_elements(p_answers) a
   where jsonb_typeof(a) <> 'number' or (a::text)::numeric not in (1,2,3,4,5);
  if v_bad > 0 then perform private.fail('SCORE_INCOMPLETE'); end if;
  insert into public.a0_profile(user_id) values (v_uid) on conflict (user_id) do nothing;
  insert into public.a0_scores(user_id, timing, answers) values (v_uid, p_timing, p_answers);
  perform private.audit('app00.score', 'app00_score', p_timing, v_uid, 'APP00');
  return jsonb_build_object('timing', p_timing);
end $$;

-- ---------------------------------------------------------------------
-- FINAL DISCOVERY・BOOK の版
-- ---------------------------------------------------------------------
create or replace function public.a0_confirm_final(p_text text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_uid uuid := private.a0_require();
begin
  if not exists (select 1 from public.a0_quests where user_id = v_uid and quest_no = 15 and confirmed_at is not null) then
    perform private.fail('QUEST_LOCKED');
  end if;
  if coalesce(trim(p_text), '') = '' then perform private.fail('REQUIRED_MISSING'); end if;
  update public.a0_profile set final_text = left(trim(p_text), 6000), final_confirmed_at = now() where user_id = v_uid;
  perform private.audit('app00.final_confirm', 'app', 'APP00', v_uid, 'APP00');
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.a0_save_book_version(p_snapshot jsonb, p_note text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := private.a0_require();
  v_ver integer;
  v_id  uuid;
begin
  if p_snapshot is null or jsonb_typeof(p_snapshot) <> 'object' or pg_column_size(p_snapshot) > 1048576 then perform private.fail('INVALID_REQUEST'); end if;
  select coalesce(max(version), 0) + 1 into v_ver from public.a0_book_versions where user_id = v_uid;
  insert into public.a0_book_versions(user_id, version, snapshot, note) values (v_uid, v_ver, p_snapshot, left(coalesce(p_note, ''), 200))
    returning id into v_id;
  perform private.audit('app00.book_version', 'app00_book', v_id::text, v_uid, 'APP00', null, jsonb_build_object('version', v_ver));
  return jsonb_build_object('id', v_id, 'version', v_ver);
end $$;

-- ---------------------------------------------------------------------
-- 実行権限
-- ---------------------------------------------------------------------
revoke execute on function private.a0_require(boolean), private.a0_today(), private.a0_quest_open(uuid, integer),
  private.a0_history_immutable() from public;
revoke execute on function public.a0_save_profile(jsonb), public.a0_save_quest(integer, jsonb, text, timestamptz),
  public.a0_save_discovery(integer, jsonb, text, timestamptz), public.a0_set_hold(integer, boolean), public.a0_confirm_quest(integer),
  public.a0_save_victory(uuid, uuid, jsonb), public.a0_delete_victory(uuid), public.a0_reorder_victories(uuid[]),
  public.a0_save_journey(text, jsonb), public.a0_confirm_journey(), public.a0_add_daily(uuid, date, jsonb), public.a0_delete_daily(uuid),
  public.a0_save_commitment(uuid, uuid, jsonb), public.a0_delete_commitment(uuid), public.a0_save_practice(integer, date, text),
  public.a0_save_score(text, jsonb), public.a0_confirm_final(text), public.a0_save_book_version(jsonb, text) from public, anon;
grant execute on function public.a0_save_profile(jsonb), public.a0_save_quest(integer, jsonb, text, timestamptz),
  public.a0_save_discovery(integer, jsonb, text, timestamptz), public.a0_set_hold(integer, boolean), public.a0_confirm_quest(integer),
  public.a0_save_victory(uuid, uuid, jsonb), public.a0_delete_victory(uuid), public.a0_reorder_victories(uuid[]),
  public.a0_save_journey(text, jsonb), public.a0_confirm_journey(), public.a0_add_daily(uuid, date, jsonb), public.a0_delete_daily(uuid),
  public.a0_save_commitment(uuid, uuid, jsonb), public.a0_delete_commitment(uuid), public.a0_save_practice(integer, date, text),
  public.a0_save_score(text, jsonb), public.a0_confirm_final(text), public.a0_save_book_version(jsonb, text) to authenticated;
