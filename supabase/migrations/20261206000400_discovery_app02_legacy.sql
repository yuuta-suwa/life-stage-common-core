-- =====================================================================
-- APP02 DISCOVERY：旧 APP02（成長戦略）で本人が書いた記録の引き継ぎ（追加のみ）
--  - DISCOVERY を HOME の APP02 として扱うにあたり、旧 APP02 のうち DISCOVERY に該当する本人の記述を
--    DISCOVERY の画面・BOOK に「旧 APP02 の記録」として表示する（DISCOVERY の回答として書き込まない）。
--  - 能力の対応（旧 6 大能力＋セールス力 → DISCOVERY の 7 つの力）：
--      a1 想いや価値を伝える力 ← セールス力（sales.relation）
--      a2 出会いと機会をつくる力 ← 集客力（abilities.relations.attraction）
--      a3 共に歩む仲間をつくる力 ← 採用力（recruitment）
--      a4 知識や経験を伝える力 ← 教育力（education）
--      a5 人の可能性を引き出す力 ← 育成力（development）
--      a6 物事を計画的に進める力 ← 運営力（operations）
--      a7 人生の資源を活かす力 ← 経営力（management）
--  - 旧 APP02 の現在地（LV0〜5）と 60 マスの推奨文は、段階の定義・作成者（アプリの既定文）が異なるため引き継がない。
--  - 読むのは本人の app02_steps だけ。旧 APP02 のデータは変更・削除しない（旧 APP02 はいつでも元に戻せる）。
-- ロールバック：20261206000200 の discovery_profile_of の定義を再実行すれば元に戻る（データ変更なし）。
-- =====================================================================

create or replace function private.discovery_app02_legacy_of(p_uid uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  with s as (
    select step_code, data from public.app02_steps
     where user_id = p_uid and step_code in ('vision', 'sales', 'abilities')
  ),
  t as (
    select
      (select left(btrim(data ->> 'why'), 4000) from s where step_code = 'vision') as vision_why,
      (select left(btrim(data ->> 'own_words'), 4000) from s where step_code = 'sales') as sales_own_words,
      (select left(btrim(data ->> 'relation_summary'), 4000) from s where step_code = 'abilities') as relation_summary,
      (select jsonb_strip_nulls(jsonb_build_object(
          'a1', (select nullif(left(btrim(x.data ->> 'relation'), 4000), '') from s x where x.step_code = 'sales'),
          'a2', nullif(left(btrim(a.data -> 'relations' ->> 'attraction'), 4000), ''),
          'a3', nullif(left(btrim(a.data -> 'relations' ->> 'recruitment'), 4000), ''),
          'a4', nullif(left(btrim(a.data -> 'relations' ->> 'education'), 4000), ''),
          'a5', nullif(left(btrim(a.data -> 'relations' ->> 'development'), 4000), ''),
          'a6', nullif(left(btrim(a.data -> 'relations' ->> 'operations'), 4000), ''),
          'a7', nullif(left(btrim(a.data -> 'relations' ->> 'management'), 4000), '')))
         from (select coalesce((select data from s where step_code = 'abilities'), '{}'::jsonb) as data) a) as relations
  )
  select jsonb_strip_nulls(jsonb_build_object(
           'vision_why', nullif(vision_why, ''),
           'sales_own_words', nullif(sales_own_words, ''),
           'relation_summary', nullif(relation_summary, ''),
           'relations', case when relations = '{}'::jsonb then null else relations end))
    from t
$$;

create or replace function private.discovery_profile_of(p_uid uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'app00', coalesce((select jsonb_agg(jsonb_build_object('quest_no', q.quest_no, 'treasure', q.treasure, 'confirmed_at', q.confirmed_at) order by q.quest_no)
                         from public.a0_quests q
                        where q.user_id = p_uid and q.confirmed_at is not null and btrim(q.treasure) <> ''), '[]'::jsonb),
    'app01', coalesce((select jsonb_object_agg(h.stage_no::text, h.answers)
                         from (select distinct on (stage_no) stage_no, answers from public.app01_stage_history
                                where user_id = p_uid and stage_no between 1 and 10 order by stage_no, version desc) h), '{}'::jsonb),
    'app02', coalesce(private.discovery_app02_legacy_of(p_uid), '{}'::jsonb))
$$;

revoke all on function private.discovery_app02_legacy_of(uuid) from public, anon, authenticated;
revoke all on function private.discovery_profile_of(uuid) from public, anon, authenticated;
