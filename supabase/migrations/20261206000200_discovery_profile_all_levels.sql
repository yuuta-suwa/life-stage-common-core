-- =====================================================================
-- APP02 DISCOVERY：APP01 の引き継ぎを全 10 LEVEL に拡張（追加のみ）
--  - 20261206000100 の private.discovery_profile_of は LEVEL 1・4・5・6・9 だけを返していた。
--    人生願望（1）・未来家計簿（2）・ビジョンボード画像と説明・願望・時期（3）・人生の目的（4）・
--    ギャップ（5）・痛みと報酬（6）・6 大能力（7）・成長の道筋（8）・長期／中期／短期目標と期限（9）・
--    最終統合（10）の各 LEVEL の最新の確定版を返す。
--  - 読むのは本人の確定履歴（app01_stage_history）だけ。APP00・APP01 のデータは変更しない。
--  - 画像本体は Storage（user-files）にあり、画面が本人の権限で短時間の署名付き URL を作る（ここでは参照キーのみ）。
-- ロールバック：20261206000100 の discovery_profile_of の定義を再実行すれば元に戻る（データ変更なし）。
-- =====================================================================

create or replace function private.discovery_profile_of(p_uid uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'app00', coalesce((select jsonb_agg(jsonb_build_object('quest_no', q.quest_no, 'treasure', q.treasure, 'confirmed_at', q.confirmed_at) order by q.quest_no)
                         from public.a0_quests q
                        where q.user_id = p_uid and q.confirmed_at is not null and btrim(q.treasure) <> ''), '[]'::jsonb),
    'app01', coalesce((select jsonb_object_agg(h.stage_no::text, h.answers)
                         from (select distinct on (stage_no) stage_no, answers from public.app01_stage_history
                                where user_id = p_uid and stage_no between 1 and 10 order by stage_no, version desc) h), '{}'::jsonb))
$$;

revoke all on function private.discovery_profile_of(uuid) from public, anon, authenticated;
