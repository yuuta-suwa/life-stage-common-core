-- =====================================================================
-- PRIORITY MANAGEMENT（優先順位管理）を外部サイトのアプリとして登録（発注者指示 2026-12-11）
--   https://life-stage-priority-matrix.suwayuuta.chatgpt.site
--  * LIFE ACCOUNTING と同じ方式：HOME の「開く」→ /apps/PRIORITY_MANAGEMENT で権限確認 → base_url へ移動。
--  * 利用権限は、LIFE ACCOUNTING の利用権限を持つ利用者と同じ範囲に付与（追加のみ。既存の行は変更しない）。
--  * 外部サイト側のログイン・データは外部サイトの仕組みに従う（共通基盤はリンク元で権限を確認するのみ）。
-- =====================================================================

insert into public.apps(code, name_en, name_ja, description, sort_order, lifecycle, base_url, data_classification, launched_at, listing)
values ('PRIORITY_MANAGEMENT', 'PRIORITY MANAGEMENT', '優先順位管理', 'PRIORITY MANAGEMENT｜優先順位管理（外部サイト）', 45, 'active',
        'https://life-stage-priority-matrix.suwayuuta.chatgpt.site', 'sensitive', now(), 'all')
on conflict (code) do nothing;

insert into public.app_entitlements(user_id, app_code, status, granted_at, reason)
select e.user_id, 'PRIORITY_MANAGEMENT', 'active', now(), '発注者指示 2026-12-11：LIFE ACCOUNTING と同じ範囲に付与'
  from public.app_entitlements e
 where e.app_code = 'LIFE_ACCOUNTING' and e.status = 'active'
   and not exists (select 1 from public.app_entitlements x where x.user_id = e.user_id and x.app_code = 'PRIORITY_MANAGEMENT');

insert into public.audit_logs(action, target_type, target_id, app_code, after_state, reason, success)
select 'app.link', 'app', code, code, jsonb_build_object('base_url', base_url, 'lifecycle', lifecycle,
       'granted', (select count(*) from public.app_entitlements where app_code = 'PRIORITY_MANAGEMENT' and status = 'active')),
       '発注者指示 2026-12-11（PRIORITY MANAGEMENT 登録）', true
  from public.apps where code = 'PRIORITY_MANAGEMENT';
