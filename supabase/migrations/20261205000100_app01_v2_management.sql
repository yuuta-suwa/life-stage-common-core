-- =====================================================================
-- APP01 UI・UX改善 Ver.2.0（IMP-03 人生設計管理モード／IMP-05 画像生成アシスト）
--
-- 既存データへの影響：なし（既存行の更新・削除はしない。関数の置き換えと新規テーブルの追加のみ）
--  1. app01_save_draft：編集時に「確定済みの後続 LEVEL をすべて要再確認」にしていた処理を、
--     教育仕様の依存関係にある LEVEL だけを「要確認」にするよう変更する（一律に後続を戻さない）。
--       LEVEL01 願望      → LEVEL03 ビジョン・LEVEL04 目的・LEVEL09 目標
--       LEVEL02 未来家計簿 → LEVEL05 GAP・LEVEL09 目標
--       LEVEL05 GAP       → LEVEL09 目標
--       LEVEL07 能力      → LEVEL09 目標（優先して磨く力）
--       その他（LEVEL03 画像・04 目的・06・08・09・10）→ LEVEL の再確認は不要
--         （LEVEL04 目的・LEVEL09 期限の変更は、成果物〔LIFE STORY・BLUEPRINT〕の再作成と APP02 の更新通知で扱う）
--  2. app01_vision_workspace：ビジョンボード画像生成アシストの入力途中の内容（願望ごと）。
--     ChatGPT へ移動しても入力を失わないための保存先。回答（確定版）とは別に保存し、確定状態に影響させない。
-- ロールバック：関数は 20261119000300_app01.sql の定義を再実行すれば元に戻る。新規テーブルは drop で戻せる（既存データに依存なし）。
-- =====================================================================

create or replace function private.app01_dependents(p_stage integer) returns integer[]
language sql immutable set search_path = '' as $$
  select case p_stage
    when 1 then array[3, 4, 9]
    when 2 then array[5, 9]
    when 5 then array[9]
    when 7 then array[9]
    else array[]::integer[]
  end
$$;

create or replace function public.app01_save_draft(p_stage integer, p_answers jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := private.app01_require();
  v_row public.app01_stage_answers;
begin
  if p_stage is null or p_stage not between 1 and 10 then perform private.fail('INVALID_STAGE'); end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' then perform private.fail('INVALID_REQUEST'); end if;
  if pg_column_size(p_answers) > 65536 then perform private.fail('PAYLOAD_TOO_LARGE'); end if;
  if not private.app01_stage_available(v_uid, p_stage) then perform private.fail('STAGE_LOCKED'); end if;

  select * into v_row from public.app01_stage_answers where user_id = v_uid and stage_no = p_stage for update;
  if found and v_row.answers = p_answers then
    return jsonb_build_object('changed', false, 'status', v_row.status, 'updated_at', v_row.updated_at);
  end if;

  if not found then
    insert into public.app01_stage_answers(user_id, stage_no, answers) values (v_uid, p_stage, p_answers)
      returning * into v_row;
  else
    update public.app01_stage_answers set answers = p_answers, status = 'draft'
     where id = v_row.id returning * into v_row;
    -- 依存関係にある確定済み LEVEL だけを「要確認」にする
    update public.app01_stage_answers set needs_recheck = true
     where user_id = v_uid and stage_no = any(private.app01_dependents(p_stage))
       and first_confirmed_at is not null and not needs_recheck;
  end if;
  return jsonb_build_object('changed', true, 'status', v_row.status, 'updated_at', v_row.updated_at);
end $$;

-- 画像生成アシストの入力途中の内容
create table public.app01_vision_workspace (
  user_id     uuid not null references public.profiles(id) on delete cascade,
  desire_id   text not null check (desire_id ~ '^[a-z0-9:_-]{1,40}$'),
  inputs      jsonb not null default '{}'::jsonb
                check (jsonb_typeof(inputs) = 'object' and pg_column_size(inputs) <= 16384),
  prompt      text not null default '' check (length(prompt) <= 6000),
  updated_at  timestamptz not null default now(),
  primary key (user_id, desire_id)
);

alter table public.app01_vision_workspace enable row level security;
revoke all on public.app01_vision_workspace from anon, authenticated;
grant select on public.app01_vision_workspace to authenticated;
create policy app01_vision_ws_select on public.app01_vision_workspace for select to authenticated
  using (user_id = auth.uid() and private.is_active_user() and private.has_app_access('APP01'));

create or replace function public.app01_save_vision_workspace(p_desire_id text, p_inputs jsonb, p_prompt text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := private.app01_require();
  v_at  timestamptz;
begin
  if p_desire_id is null or p_desire_id !~ '^[a-z0-9:_-]{1,40}$' then perform private.fail('INVALID_REQUEST'); end if;
  if p_inputs is null or jsonb_typeof(p_inputs) <> 'object' then perform private.fail('INVALID_REQUEST'); end if;
  if pg_column_size(p_inputs) > 16384 or length(coalesce(p_prompt, '')) > 6000 then perform private.fail('PAYLOAD_TOO_LARGE'); end if;
  insert into public.app01_vision_workspace(user_id, desire_id, inputs, prompt)
    values (v_uid, p_desire_id, p_inputs, coalesce(p_prompt, ''))
  on conflict (user_id, desire_id) do update set inputs = excluded.inputs, prompt = excluded.prompt, updated_at = now()
  returning updated_at into v_at;
  return jsonb_build_object('updated_at', v_at);
end $$;

revoke execute on function public.app01_save_vision_workspace(text, jsonb, text) from public, anon;
grant execute on function public.app01_save_vision_workspace(text, jsonb, text) to authenticated;
revoke execute on function private.app01_dependents(integer) from public, anon, authenticated;
