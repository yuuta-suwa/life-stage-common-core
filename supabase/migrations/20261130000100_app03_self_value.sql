-- =====================================================================
-- 0018 APP03 自己価値最大化（SELF VALUE MAXIMIZATION）第1弾：恩感力・三の礼
--
-- 仕様：LIFE STAGE APP03 開発仕様書 v1.0（2026-11-26）
--  * アプリコード SELF_VALUE（表示名「APP03 自己価値最大化」）。既存の APP03 MAKE IT REAL（外部サイト）はそのまま残す（D-59）。
--  * 恩感ログ（恩に気づいた記録）→ 一の礼（感謝）→ 二の礼（成長報告）→ 三の礼（達成報告）。
--    前の段階が未完了なら後の段階は登録できない。三の礼の報告日＝完了日。完了は月間件数に1回だけ計上（ログ単位）。
--  * コミット（いただいた学びをどう実践するか）と日々の実践記録を恩感ログに紐づける（発注者指示 2026-11-30）。
--  * 本文（相手・恩の内容・各段階の内容）は本人だけが読める。管理者向けは件数の集計のみ（仕様 §09・§13）。
--  * 書き込みはすべて SECURITY DEFINER RPC 経由。集計は日本時間の暦日（date 型）で行う（仕様 §07）。
--  * 拡張に備え、教育・実践機能はアプリ固有テーブル（sv_*）に閉じる。将来の追加機能は別テーブルで足す（仕様 §14）。
-- =====================================================================

insert into public.apps (code, name_en, name_ja, description, lifecycle, sort_order, data_classification)
values ('SELF_VALUE', 'SELF VALUE MAXIMIZATION', 'APP03 自己価値最大化（恩感力・三の礼）',
        'LIFE STAGE APP03｜恩感力・人間性・行動習慣・社会的信用を高める', 'active', 35, 'sensitive')
on conflict (code) do nothing;

-- ---------------------------------------------------------------------
-- テーブル
-- ---------------------------------------------------------------------
create table public.sv_logs (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.profiles(id) on delete cascade,
  client_key     uuid not null,
  counterpart    text not null check (length(trim(counterpart)) between 1 and 80),
  kind           text not null check (kind in ('direct','indirect','both')),
  content        text not null check (length(trim(content)) between 1 and 2000),
  amount         text not null default '' check (length(amount) <= 200),
  received_on    date,
  recognized_on  date not null,
  related_goal   text not null default '' check (length(related_goal) <= 300),
  next_meet_on   date,
  memo           text not null default '' check (length(memo) <= 2000),
  commitment     text not null default '' check (length(commitment) <= 1000),
  commit_due     date,
  share_scope    text not null default 'private' check (share_scope in ('private','mentor')),
  status         text not null default 'active' check (status in ('active','completed','on_hold','cancelled')),
  stage          smallint not null default 0 check (stage between 0 and 3),
  completed_on   date,
  status_reason  text not null default '' check (length(status_reason) <= 500),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  deleted_at     timestamptz,
  unique (user_id, client_key),
  check ((status = 'completed') = (completed_on is not null))
);
create index sv_logs_user_idx on public.sv_logs (user_id, recognized_on desc) where deleted_at is null;
create index sv_logs_completed_idx on public.sv_logs (user_id, completed_on) where deleted_at is null;

create table public.sv_stages (
  id             uuid primary key default gen_random_uuid(),
  log_id         uuid not null references public.sv_logs(id) on delete cascade,
  user_id        uuid not null references public.profiles(id) on delete cascade,
  stage          smallint not null check (stage between 1 and 3),
  practiced_on   date not null,
  content        text not null check (length(trim(content)) between 1 and 2000),
  channel        text not null default '' check (length(channel) <= 40),
  applied        text not null default '' check (length(applied) <= 2000),
  growth         text not null default '' check (length(growth) <= 2000),
  achieved_goal  text not null default '' check (length(achieved_goal) <= 500),
  result         text not null default '' check (length(result) <= 2000),
  achieved_on    date,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (log_id, stage)
);
create index sv_stages_user_idx on public.sv_stages (user_id, practiced_on);

create table public.sv_practices (
  id            uuid primary key default gen_random_uuid(),
  log_id        uuid not null references public.sv_logs(id) on delete cascade,
  user_id       uuid not null references public.profiles(id) on delete cascade,
  practiced_on  date not null,
  note          text not null check (length(trim(note)) between 1 and 1000),
  created_at    timestamptz not null default now()
);
create index sv_practices_log_idx on public.sv_practices (log_id, practiced_on desc);

create table public.sv_goals (
  user_id     uuid not null references public.profiles(id) on delete cascade,
  ym          text not null check (ym ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  target      integer not null check (target between 0 and 1000),
  updated_at  timestamptz not null default now(),
  primary key (user_id, ym)
);
create table public.sv_goal_history (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  ym          text not null,
  before      integer,
  after       integer,
  changed_at  timestamptz not null default now()
);

create table public.sv_reflections (
  user_id       uuid not null references public.profiles(id) on delete cascade,
  ym            text not null check (ym ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  answers       jsonb not null default '{}'::jsonb check (jsonb_typeof(answers) = 'object' and pg_column_size(answers) <= 32768),
  ai_memo       text not null default '' check (length(ai_memo) <= 6000),
  status        text not null default 'draft' check (status in ('draft','submitted')),
  question_ver  text not null default '1.0',
  submitted_at  timestamptz,
  updated_at    timestamptz not null default now(),
  primary key (user_id, ym)
);
create table public.sv_reflection_history (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  ym          text not null,
  answers     jsonb not null,
  status      text not null,
  saved_at    timestamptz not null default now()
);

create table public.sv_log_history (
  id          bigint generated always as identity primary key,
  log_id      uuid not null references public.sv_logs(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  action      text not null,
  before      jsonb,
  after       jsonb,
  changed_at  timestamptz not null default now()
);
create index sv_log_history_log_idx on public.sv_log_history (log_id, changed_at desc);

create trigger sv_logs_touch before update on public.sv_logs for each row execute function private.touch_updated_at();
create trigger sv_stages_touch before update on public.sv_stages for each row execute function private.touch_updated_at();

-- ---------------------------------------------------------------------
-- 権限・RLS（本人のみ閲覧。書き込みは RPC のみ）
-- ---------------------------------------------------------------------
alter table public.sv_logs enable row level security;
alter table public.sv_stages enable row level security;
alter table public.sv_practices enable row level security;
alter table public.sv_goals enable row level security;
alter table public.sv_goal_history enable row level security;
alter table public.sv_reflections enable row level security;
alter table public.sv_reflection_history enable row level security;
alter table public.sv_log_history enable row level security;
revoke all on public.sv_logs, public.sv_stages, public.sv_practices, public.sv_goals, public.sv_goal_history,
  public.sv_reflections, public.sv_reflection_history, public.sv_log_history from anon, authenticated;
grant select on public.sv_logs, public.sv_stages, public.sv_practices, public.sv_goals, public.sv_goal_history,
  public.sv_reflections, public.sv_reflection_history, public.sv_log_history to authenticated;

create policy sv_logs_select on public.sv_logs for select to authenticated
  using (user_id = auth.uid() and deleted_at is null and private.has_app_access('SELF_VALUE'));
create policy sv_stages_select on public.sv_stages for select to authenticated
  using (user_id = auth.uid() and private.has_app_access('SELF_VALUE'));
create policy sv_practices_select on public.sv_practices for select to authenticated
  using (user_id = auth.uid() and private.has_app_access('SELF_VALUE'));
create policy sv_goals_select on public.sv_goals for select to authenticated
  using (user_id = auth.uid() and private.has_app_access('SELF_VALUE'));
create policy sv_goal_history_select on public.sv_goal_history for select to authenticated
  using (user_id = auth.uid() and private.has_app_access('SELF_VALUE'));
create policy sv_reflections_select on public.sv_reflections for select to authenticated
  using (user_id = auth.uid() and private.has_app_access('SELF_VALUE'));
create policy sv_reflection_history_select on public.sv_reflection_history for select to authenticated
  using (user_id = auth.uid() and private.has_app_access('SELF_VALUE'));
create policy sv_log_history_select on public.sv_log_history for select to authenticated
  using (user_id = auth.uid() and private.has_app_access('SELF_VALUE'));

-- ---------------------------------------------------------------------
-- 共通
-- ---------------------------------------------------------------------
create or replace function private.sv_require() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_active_user();
begin
  if not private.has_app_access('SELF_VALUE', v_uid) then perform private.fail('APP_ACCESS_DENIED'); end if;
  return v_uid;
end $$;

create or replace function private.sv_today() returns date
language sql stable set search_path = '' as $$ select (now() at time zone 'Asia/Tokyo')::date $$;

create or replace function private.sv_text(p jsonb, k text, maxlen integer default 2000) returns text
language sql immutable set search_path = '' as $$
  select left(trim(coalesce(p ->> k, '')), maxlen)
$$;

create or replace function private.sv_date(p jsonb, k text) returns date
language plpgsql stable set search_path = '' as $$
declare v text := nullif(trim(coalesce(p ->> k, '')), '');
begin
  if v is null then return null; end if;
  if v !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then perform private.fail('INVALID_DATE'); end if;
  return v::date;
exception when others then
  perform private.fail('INVALID_DATE');
end $$;

-- 段階の状態からログの stage・status・completed_on を再計算する（修正・削除時も同じ）
create or replace function private.sv_recompute(p_log uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_max  smallint;
  v_done date;
begin
  select coalesce(max(stage), 0) into v_max from public.sv_stages where log_id = p_log;
  select practiced_on into v_done from public.sv_stages where log_id = p_log and stage = 3;
  update public.sv_logs set
    stage = v_max,
    status = case when v_done is not null and status <> 'cancelled' then 'completed'
                  when v_done is null and status = 'completed' then 'active'
                  else status end,
    completed_on = case when v_done is not null and status <> 'cancelled' then v_done else null end
  where id = p_log;
end $$;

create or replace function private.sv_own_log(p_uid uuid, p_log uuid) returns public.sv_logs
language plpgsql stable security definer set search_path = '' as $$
declare v public.sv_logs;
begin
  select * into v from public.sv_logs where id = p_log and user_id = p_uid and deleted_at is null;
  if not found then perform private.fail('NOT_FOUND'); end if;
  return v;
end $$;

-- ---------------------------------------------------------------------
-- 恩感ログの登録・編集（client_key で二重登録を防ぐ）
-- ---------------------------------------------------------------------
create or replace function public.sv_save_log(p_id uuid, p_client_key uuid, p_data jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid   uuid := private.sv_require();
  v_today date := private.sv_today();
  v_rec   date := coalesce(private.sv_date(p_data, 'recognized_on'), v_today);
  v_rcv   date := private.sv_date(p_data, 'received_on');
  v_next  date := private.sv_date(p_data, 'next_meet_on');
  v_due   date := private.sv_date(p_data, 'commit_due');
  v_kind  text := coalesce(p_data ->> 'kind', 'direct');
  v_scope text := coalesce(p_data ->> 'share_scope', 'private');
  v_old   public.sv_logs;
  v_s1    date;
  v_id    uuid;
begin
  if p_data is null or jsonb_typeof(p_data) <> 'object' then perform private.fail('INVALID_REQUEST'); end if;
  if private.sv_text(p_data, 'counterpart', 200) = '' or private.sv_text(p_data, 'content') = '' then perform private.fail('REQUIRED_MISSING'); end if;
  if length(private.sv_text(p_data, 'counterpart', 200)) > 80 then perform private.fail('TOO_LONG'); end if;
  if v_kind not in ('direct','indirect','both') or v_scope not in ('private','mentor') then perform private.fail('INVALID_REQUEST'); end if;
  if v_rec > v_today or (v_rcv is not null and v_rcv > v_today) then perform private.fail('FUTURE_DATE'); end if;

  if p_id is null then
    if p_client_key is null then perform private.fail('INVALID_REQUEST'); end if;
    -- 同じ送信の再試行は、最初に作られたログを返す（二重登録しない）
    select id into v_id from public.sv_logs where user_id = v_uid and client_key = p_client_key;
    if v_id is not null then return jsonb_build_object('id', v_id, 'duplicate_request', true); end if;
    insert into public.sv_logs(user_id, client_key, counterpart, kind, content, amount, received_on, recognized_on,
                               related_goal, next_meet_on, memo, commitment, commit_due, share_scope)
    values (v_uid, p_client_key, private.sv_text(p_data, 'counterpart', 80), v_kind, private.sv_text(p_data, 'content'),
            private.sv_text(p_data, 'amount', 200), v_rcv, v_rec, private.sv_text(p_data, 'related_goal', 300), v_next,
            private.sv_text(p_data, 'memo'), private.sv_text(p_data, 'commitment', 1000), v_due, v_scope)
    returning id into v_id;
    insert into public.sv_log_history(log_id, user_id, action, after)
      values (v_id, v_uid, 'create', to_jsonb((select l from public.sv_logs l where l.id = v_id)));
    return jsonb_build_object('id', v_id);
  end if;

  v_old := private.sv_own_log(v_uid, p_id);
  select practiced_on into v_s1 from public.sv_stages where log_id = p_id and stage = 1;
  if v_s1 is not null and v_rec > v_s1 then perform private.fail('REI_DATE_ORDER'); end if;
  update public.sv_logs set
    counterpart = private.sv_text(p_data, 'counterpart', 80), kind = v_kind, content = private.sv_text(p_data, 'content'),
    amount = private.sv_text(p_data, 'amount', 200), received_on = v_rcv, recognized_on = v_rec,
    related_goal = private.sv_text(p_data, 'related_goal', 300), next_meet_on = v_next, memo = private.sv_text(p_data, 'memo'),
    commitment = private.sv_text(p_data, 'commitment', 1000), commit_due = v_due, share_scope = v_scope
  where id = p_id;
  insert into public.sv_log_history(log_id, user_id, action, before, after)
    values (p_id, v_uid, 'update', to_jsonb(v_old), to_jsonb((select l from public.sv_logs l where l.id = p_id)));
  return jsonb_build_object('id', p_id);
end $$;

-- ---------------------------------------------------------------------
-- 段階の記録（1：感謝／2：成長報告／3：達成報告）。前の段階が必要。日付は認識日以降・前段階以降・今日まで
-- ---------------------------------------------------------------------
create or replace function public.sv_record_stage(p_log uuid, p_stage integer, p_data jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid   uuid := private.sv_require();
  v_log   public.sv_logs;
  v_date  date := private.sv_date(p_data, 'practiced_on');
  v_ach   date := private.sv_date(p_data, 'achieved_on');
  v_prev  date;
  v_nextd date;
  v_old   public.sv_stages;
begin
  v_log := private.sv_own_log(v_uid, p_log);
  if p_stage is null or p_stage not between 1 and 3 then perform private.fail('INVALID_REQUEST'); end if;
  if v_log.status = 'cancelled' then perform private.fail('LOG_CANCELLED'); end if;
  if v_date is null or private.sv_text(p_data, 'content') = '' then perform private.fail('REQUIRED_MISSING'); end if;
  if p_stage = 3 and private.sv_text(p_data, 'result') = '' then perform private.fail('REQUIRED_MISSING'); end if;
  if v_date > private.sv_today() or (v_ach is not null and v_ach > private.sv_today()) then perform private.fail('FUTURE_DATE'); end if;
  if v_date < v_log.recognized_on then perform private.fail('REI_DATE_ORDER'); end if;
  if p_stage > 1 then
    select practiced_on into v_prev from public.sv_stages where log_id = p_log and stage = p_stage - 1;
    if v_prev is null then perform private.fail('REI_LOCKED'); end if;
    if v_date < v_prev then perform private.fail('REI_DATE_ORDER'); end if;
  end if;
  select practiced_on into v_nextd from public.sv_stages where log_id = p_log and stage = p_stage + 1;
  if v_nextd is not null and v_date > v_nextd then perform private.fail('REI_DATE_ORDER'); end if;

  select * into v_old from public.sv_stages where log_id = p_log and stage = p_stage;
  insert into public.sv_stages(log_id, user_id, stage, practiced_on, content, channel, applied, growth, achieved_goal, result, achieved_on)
  values (p_log, v_uid, p_stage, v_date, private.sv_text(p_data, 'content'), private.sv_text(p_data, 'channel', 40),
          private.sv_text(p_data, 'applied'), private.sv_text(p_data, 'growth'), private.sv_text(p_data, 'achieved_goal', 500),
          private.sv_text(p_data, 'result'), v_ach)
  on conflict (log_id, stage) do update set
    practiced_on = excluded.practiced_on, content = excluded.content, channel = excluded.channel, applied = excluded.applied,
    growth = excluded.growth, achieved_goal = excluded.achieved_goal, result = excluded.result, achieved_on = excluded.achieved_on;
  if p_stage = 2 and private.sv_date(p_data, 'next_meet_on') is not null then
    update public.sv_logs set next_meet_on = private.sv_date(p_data, 'next_meet_on') where id = p_log;
  end if;
  perform private.sv_recompute(p_log);
  insert into public.sv_log_history(log_id, user_id, action, before, after)
    values (p_log, v_uid, 'stage' || p_stage, case when v_old.id is null then null else to_jsonb(v_old) end,
            to_jsonb((select s from public.sv_stages s where s.log_id = p_log and s.stage = p_stage)));
  return (select jsonb_build_object('id', l.id, 'stage', l.stage, 'status', l.status, 'completed_on', l.completed_on)
            from public.sv_logs l where l.id = p_log);
end $$;

-- 段階の取り消し（誤入力の修正用）。後の段階が残っている場合は先に後の段階を取り消す
create or replace function public.sv_clear_stage(p_log uuid, p_stage integer) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := private.sv_require();
  v_log public.sv_logs;
  v_old public.sv_stages;
begin
  v_log := private.sv_own_log(v_uid, p_log);
  if exists (select 1 from public.sv_stages where log_id = p_log and stage > p_stage) then perform private.fail('REI_HAS_LATER'); end if;
  delete from public.sv_stages where log_id = p_log and stage = p_stage returning * into v_old;
  if v_old.id is null then perform private.fail('NOT_FOUND'); end if;
  perform private.sv_recompute(p_log);
  insert into public.sv_log_history(log_id, user_id, action, before) values (p_log, v_uid, 'clear_stage' || p_stage, to_jsonb(v_old));
  return (select jsonb_build_object('id', l.id, 'stage', l.stage, 'status', l.status) from public.sv_logs l where l.id = p_log);
end $$;

-- 保留・中止・再開（中止は完了に計上しない。完了済みは保留・中止にできない）
create or replace function public.sv_set_status(p_log uuid, p_status text, p_reason text default '') returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := private.sv_require();
  v_log public.sv_logs;
begin
  v_log := private.sv_own_log(v_uid, p_log);
  if p_status not in ('active','on_hold','cancelled') then perform private.fail('INVALID_REQUEST'); end if;
  if v_log.status = 'completed' then perform private.fail('ALREADY_COMPLETED'); end if;
  if p_status in ('on_hold','cancelled') and coalesce(trim(p_reason), '') = '' then perform private.fail('REASON_REQUIRED'); end if;
  update public.sv_logs set status = p_status, status_reason = left(coalesce(p_reason, ''), 500) where id = p_log;
  if p_status = 'active' then perform private.sv_recompute(p_log); end if;
  insert into public.sv_log_history(log_id, user_id, action, before, after)
    values (p_log, v_uid, 'status', jsonb_build_object('status', v_log.status), jsonb_build_object('status', p_status, 'reason', p_reason));
  return jsonb_build_object('id', p_log, 'status', p_status);
end $$;

-- 削除（論理削除。集計から外れる）
create or replace function public.sv_delete_log(p_log uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := private.sv_require();
  v_log public.sv_logs;
begin
  v_log := private.sv_own_log(v_uid, p_log);
  update public.sv_logs set deleted_at = now() where id = p_log;
  insert into public.sv_log_history(log_id, user_id, action, before) values (p_log, v_uid, 'delete', to_jsonb(v_log));
  return jsonb_build_object('id', p_log, 'deleted', true);
end $$;

-- 日々の実践記録
create or replace function public.sv_add_practice(p_log uuid, p_date date, p_note text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := private.sv_require();
  v_log public.sv_logs;
  v_id  uuid;
begin
  v_log := private.sv_own_log(v_uid, p_log);
  if p_date is null or coalesce(trim(p_note), '') = '' then perform private.fail('REQUIRED_MISSING'); end if;
  if p_date > private.sv_today() then perform private.fail('FUTURE_DATE'); end if;
  insert into public.sv_practices(log_id, user_id, practiced_on, note) values (p_log, v_uid, p_date, left(trim(p_note), 1000)) returning id into v_id;
  return jsonb_build_object('id', v_id);
end $$;

create or replace function public.sv_delete_practice(p_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_uid uuid := private.sv_require();
begin
  delete from public.sv_practices where id = p_id and user_id = v_uid;
  if not found then perform private.fail('NOT_FOUND'); end if;
  return jsonb_build_object('deleted', true);
end $$;

-- 月間目標（未設定＝行なし。変更履歴を残す）
create or replace function public.sv_set_goal(p_ym text, p_target integer) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := private.sv_require();
  v_old integer;
begin
  if p_ym is null or p_ym !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' then perform private.fail('INVALID_REQUEST'); end if;
  if p_target is not null and p_target not between 0 and 1000 then perform private.fail('INVALID_REQUEST'); end if;
  select target into v_old from public.sv_goals where user_id = v_uid and ym = p_ym;
  if p_target is null then
    delete from public.sv_goals where user_id = v_uid and ym = p_ym;
  else
    insert into public.sv_goals(user_id, ym, target) values (v_uid, p_ym, p_target)
    on conflict (user_id, ym) do update set target = excluded.target, updated_at = now();
  end if;
  insert into public.sv_goal_history(user_id, ym, before, after) values (v_uid, p_ym, v_old, p_target);
  return jsonb_build_object('ym', p_ym, 'target', p_target);
end $$;

-- 月間振り返り（設問 1〜4）と ChatGPT の分析メモ。保存のたびに履歴を残す
create or replace function public.sv_save_reflection(p_ym text, p_answers jsonb, p_ai_memo text, p_submit boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := private.sv_require();
  v_st  text := case when p_submit then 'submitted' else 'draft' end;
begin
  if p_ym is null or p_ym !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' then perform private.fail('INVALID_REQUEST'); end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' or pg_column_size(p_answers) > 32768 then perform private.fail('INVALID_REQUEST'); end if;
  insert into public.sv_reflections(user_id, ym, answers, ai_memo, status, submitted_at)
  values (v_uid, p_ym, p_answers, left(coalesce(p_ai_memo, ''), 6000), v_st, case when p_submit then now() end)
  on conflict (user_id, ym) do update set answers = excluded.answers, ai_memo = excluded.ai_memo, status = excluded.status,
    submitted_at = coalesce(excluded.submitted_at, public.sv_reflections.submitted_at), updated_at = now();
  insert into public.sv_reflection_history(user_id, ym, answers, status) values (v_uid, p_ym, p_answers, v_st);
  return jsonb_build_object('ym', p_ym, 'status', v_st);
end $$;

-- ---------------------------------------------------------------------
-- 集計（仕様 §07）。件数のみを返す。本文は含めない
-- ---------------------------------------------------------------------
create or replace function private.sv_month_stats(p_uid uuid, p_ym text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_start date := to_date(p_ym || '-01', 'YYYY-MM-DD');
  v_end   date := (to_date(p_ym || '-01', 'YYYY-MM-DD') + interval '1 month')::date;
  v_ystart date := date_trunc('year', to_date(p_ym || '-01', 'YYYY-MM-DD'))::date;
  v_yend   date := (date_trunc('year', to_date(p_ym || '-01', 'YYYY-MM-DD')) + interval '1 year')::date;
  r jsonb;
begin
  select jsonb_build_object(
    'ym', p_ym,
    'target', (select target from public.sv_goals where user_id = p_uid and ym = p_ym),
    'completed', (select count(*) from public.sv_logs l where l.user_id = p_uid and l.deleted_at is null
                   and l.status = 'completed' and l.completed_on >= v_start and l.completed_on < v_end),
    'recognized', (select count(*) from public.sv_logs l where l.user_id = p_uid and l.deleted_at is null
                   and l.recognized_on >= v_start and l.recognized_on < v_end),
    's1', (select count(*) from public.sv_stages s join public.sv_logs l on l.id = s.log_id and l.deleted_at is null
            where s.user_id = p_uid and s.stage = 1 and s.practiced_on >= v_start and s.practiced_on < v_end),
    's2', (select count(*) from public.sv_stages s join public.sv_logs l on l.id = s.log_id and l.deleted_at is null
            where s.user_id = p_uid and s.stage = 2 and s.practiced_on >= v_start and s.practiced_on < v_end),
    's3', (select count(*) from public.sv_stages s join public.sv_logs l on l.id = s.log_id and l.deleted_at is null and l.status = 'completed'
            where s.user_id = p_uid and s.stage = 3 and s.practiced_on >= v_start and s.practiced_on < v_end),
    'open_at_end', (select count(*) from public.sv_logs l where l.user_id = p_uid and l.deleted_at is null and l.status <> 'cancelled'
                    and l.recognized_on < v_end and (l.completed_on is null or l.completed_on >= v_end)),
    'cumulative', (select count(*) from public.sv_logs l where l.user_id = p_uid and l.deleted_at is null
                   and l.status = 'completed' and l.completed_on < v_end),
    'year_target', (select sum(target) from public.sv_goals where user_id = p_uid and ym like to_char(v_ystart, 'YYYY') || '-%'),
    'year_completed', (select count(*) from public.sv_logs l where l.user_id = p_uid and l.deleted_at is null
                   and l.status = 'completed' and l.completed_on >= v_ystart and l.completed_on < v_yend),
    'last_updated', (select max(l.updated_at) from public.sv_logs l where l.user_id = p_uid and l.deleted_at is null)
  ) into r;
  return r;
end $$;

create or replace function public.sv_dashboard(p_ym text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid  uuid := private.sv_require();
  v_year text;
begin
  if p_ym is null or p_ym !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' then perform private.fail('INVALID_REQUEST'); end if;
  v_year := left(p_ym, 4);
  return jsonb_build_object(
    'month', private.sv_month_stats(v_uid, p_ym),
    'series', (select jsonb_agg(jsonb_build_object('ym', m.ym,
                  'completed', (select count(*) from public.sv_logs l where l.user_id = v_uid and l.deleted_at is null and l.status = 'completed'
                                 and to_char(l.completed_on, 'YYYY-MM') = m.ym),
                  'target', (select target from public.sv_goals g where g.user_id = v_uid and g.ym = m.ym)) order by m.ym)
               from (select v_year || '-' || lpad(n::text, 2, '0') as ym from generate_series(1, 12) n) m)
  );
end $$;

-- 管理者向け：担当範囲の利用者ごとの件数（本文・相手名は含めない）
create or replace function public.admin_sv_overview(p_ym text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_admin();
begin
  if p_ym is null or p_ym !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' then perform private.fail('INVALID_REQUEST'); end if;
  perform private.audit('sv.overview', 'app', 'SELF_VALUE', null, 'SELF_VALUE', null, jsonb_build_object('ym', p_ym));
  return coalesce((
    select jsonb_agg(jsonb_build_object('user_id', p.id, 'email', p.email, 'display_name', p.display_name,
             'stats', private.sv_month_stats(p.id, p_ym)) order by p.email)
    from public.profiles p
    join public.app_entitlements e on e.user_id = p.id and e.app_code = 'SELF_VALUE' and e.status = 'active'
    where p.status = 'active' and private.can_manage_user(p.id, v_uid)
  ), '[]'::jsonb);
end $$;

revoke execute on function private.sv_require(), private.sv_today(), private.sv_text(jsonb, text, integer), private.sv_date(jsonb, text),
  private.sv_recompute(uuid), private.sv_own_log(uuid, uuid), private.sv_month_stats(uuid, text) from public;
revoke execute on function public.sv_save_log(uuid, uuid, jsonb), public.sv_record_stage(uuid, integer, jsonb), public.sv_clear_stage(uuid, integer),
  public.sv_set_status(uuid, text, text), public.sv_delete_log(uuid), public.sv_add_practice(uuid, date, text), public.sv_delete_practice(uuid),
  public.sv_set_goal(text, integer), public.sv_save_reflection(text, jsonb, text, boolean), public.sv_dashboard(text), public.admin_sv_overview(text)
  from public, anon;
grant execute on function public.sv_save_log(uuid, uuid, jsonb), public.sv_record_stage(uuid, integer, jsonb), public.sv_clear_stage(uuid, integer),
  public.sv_set_status(uuid, text, text), public.sv_delete_log(uuid), public.sv_add_practice(uuid, date, text), public.sv_delete_practice(uuid),
  public.sv_set_goal(text, integer), public.sv_save_reflection(text, jsonb, text, boolean), public.sv_dashboard(text), public.admin_sv_overview(text)
  to authenticated;
