# APP00 テスト結果（2026-12-01）

| 種類 | 結果 | 内容 |
|---|---|---|
| lint・typecheck・build | 合格 | `pnpm lint && pnpm typecheck && pnpm build` |
| 単体（`tests/unit/app00-logic.test.ts`） | 8/8 | 15 QUEST・5 SECTION・20章・READY 12、Q02 4作品・Q07 30問、3 SCORE の計算（未測定は null）、未回答判定、AI 返答のカード化、相談文の内容 |
| DB（`tests/db/app00.test.ts`） | 9/9 | 同意前は保存不可・順番に開く・CONFLICT・版と履歴の改ざん不可・Q05 の勝利必須・作品の版・DAILY/約束/実践/3 SCORE・**拒否**（権限なし・他人の行・管理者は本文 0 件・APP01 自動付与なし・権限なしの引き継ぎ失敗）・共有（担当外は拒否・解除後は不可・メンターは本文テーブルを読めない） |
| 全体回帰（単体＋DB） | 205/205 | 既存 APP01・APP02・APP03・共通基盤を含む |
| E2E（`tests/e2e/app00.e2e.mjs`・ローカル Supabase 実スタック＋本番ビルド） | 16/16 | OPENING→同意（同意なしは不可）→開始時 3 SCORE→HOME→QUEST01 を画面操作で完走（相談文コピー・カード化・宝物・CLEAR）→MAP→VICTORY（3件・作品再生・確定）→DAILY→QUEST02〜15 確定→STATEMENT→FINAL→GRAND FINALE（一時停止中は進まない・スキップ）→BOOK（20章・章・全章・版）→NEXT（権限なしは引き継げない→付与後に引き継ぎ→APP01 で参照表示）→共有（2章だけ見える・メンターは QUEST 画面 403・解除で見えない）→権限なし 403（書き出しも）→管理者も本文 0 件→書き出しは本人のみ→iPhone/iPad/PC で主要13画面の横はみ出しなし |
| 開発 DB（Supabase 東京）への適用 | 合格 | migration `app00_self_discovery` 適用。11テーブルすべて RLS 有効・anon 読取なし・直接書込なし・ポリシー各1。セキュリティアドバイザーに APP00 起因の新しい警告なし（authenticated が実行できる SECURITY DEFINER RPC は既存アプリと同じ設計） |

## E2E で見つけて直した不具合
1. **自動保存の取りこぼし**：保存中に入力した内容が、前の保存の古い値で送られ「保存済み」になる（MY TREASURE 入力直後に確定すると「宝物が未記入」で確定できない）。→ 保存を1件ずつ順番に実行し、送信直前に最新の入力を読むよう修正。E2E は「入力直後に確定」で再現条件を常に確認する。
2. **共有相手が選べない**：`my_share_targets` の項目名（mentor_id）の取り違えで共有が INVALID_REQUEST。→ 修正。
3. **担当メンターの閲覧画面の崩れ**：ナビの無い画面が細い列に入っていた。→ 1列表示に修正。

## 未検証
- 実機（iPhone・iPad の Safari、PC の Chrome/Edge）での演出の滑らかさ・音・印刷（PDF 保存）の見た目
- 実 Google アカウントでのログインから APP00 を開く操作（自動テストは模擬ログイン）
- 本番 URL での発注者による通し操作
