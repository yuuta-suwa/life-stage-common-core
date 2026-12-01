# APP00 データとセキュリティ

## migration 0019 `supabase/migrations/20261201000100_app00_self_discovery.sql`（追加のみ）
- `apps` に APP00（sort_order 5・機微データ）、`app_snapshot_types` に `APP00/self_discovery/1.0`、`transfer_routes` に APP00→APP01
- テーブル：`a0_profile`・`a0_quests`・`a0_quest_history`（変更不可）・`a0_victories`・`a0_journey`・`a0_journey_history`（変更不可）・`a0_daily`・`a0_commitments`・`a0_practice`・`a0_scores`・`a0_book_versions`（変更不可）
- 全テーブル RLS 有効、anon/authenticated から revoke all、本人の行の select のみ grant。ポリシーは `user_id = auth.uid() and private.has_app_access('APP00')`
- 書き込みは SECURITY DEFINER RPC（`a0_*`）のみ。冒頭で `private.a0_require()`（有効な利用者＋APP00 権限＋旅の開始）。同意・確定・版保存・引き継ぎは `private.audit()` に記録
- 主なエラー：APP00_NOT_STARTED・QUEST_LOCKED・CONFLICT・ANSWER_REQUIRED・TREASURE_REQUIRED・VICTORY_REQUIRED・SCORE_INCOMPLETE・HISTORY_IMMUTABLE

## 守っていること
- 管理者（Super Admin 含む）も本人の回答・発見・BOOK 本文を読めない（RLS。E2E・DB テストで確認）
- 担当メンターは、本人が選んだ章の写し（`data_shares.scope`）だけ読める。担当外には共有できない。解除後は読めない
- APP01 の利用権限は自動付与しない。権限がない場合の引き継ぎは失敗として記録され、APP00 のデータは変わらない
- APP01 の入力は上書きしない（APP01 では「APP00 からの参照」として別画面に表示）
- 各ページで `requirePage({kind:"app", code:"APP00"})`、書き出し API は `requireApi`。担当メンターの閲覧画面のみ `kind:"active"`
- `user_metadata` / `app_metadata` は権限判定に使わない。秘密鍵はアプリに持ち込まない
