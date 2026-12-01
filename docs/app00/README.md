# APP00 SELF DISCOVERY｜自己発見（D-61）

LIFE STAGE 1.0 の入口アプリ。15 QUEST の旅で「自分」を見つけ、MY SELF DISCOVERY BOOK（20章）を完成させ、本人の同意で APP01 へ引き継ぐ。

- 入口：`/apps/APP00`（共通基盤の認証・アプリ利用権限 `APP00` が必要。アカウント画面のアプリ一覧から開く）
- 資料：構想設計仕様書 Ver.1.0・ビジュアル指示書 Ver.1.0（発注者提供）、原案：開発仕様書（40p）・構想書（25p）
- 費用：0円（Supabase Free・Vercel 既存・有料 API なし。AI は本人が ChatGPT に相談文を貼る方式）

## 画面（S00〜S20）
| 画面 | パス | 内容 |
|---|---|---|
| S00 OPENING | `/opening` | 約8秒の夜明け演出。スキップ可。2回目以降は短縮版。音は任意（初期 OFF） |
| S01 はじめに | `/onboarding?step=1..3` | 旅の説明 3 枚 |
| S02 旅の約束 | `/onboarding?step=privacy` | プライバシー・AI・共有・APP01 の扱い → 同意して開始（同意記録は consent_records） |
| S03 HOME | `/` | 次の QUEST、15 の進捗、DAILY、BOOK、最近の発見 |
| S04 JOURNEY MAP | `/map`（`?view=list`） | 中央の光の道に 15 地点。クリア直後は光が延びる |
| S05〜S10 QUEST | `/quest/[n]` | HOOK → STORY → MISSION（1問ずつ・自動保存）→ DISCOVERY（AI 相談文／手書きカード）→ MY TREASURE → CLEAR（約2秒） |
| S08 VICTORY JOURNEY | `/victory` | 勝利の記録・並べ替え・4テンプレート（6〜10秒の作品）・振り返り・PNG 保存 |
| S11 STATEMENT | `/statement/roots|roman|legacy` | QUEST11/13/14 確定時に初回だけ演出 |
| S12 DAILY VICTORY | `/daily` | 1日の小さな勝利（未来日は不可） |
| S13 SELF COMMITMENT | `/commitment` | 自分との約束 |
| S14 30 DAYS PRACTICE | `/practice` | 30日の実践（期限の強制なし） |
| S15 GROWTH | `/growth` | 3 SCORE（開始時・終了時・APP01 終了時）。未測定は「未測定」 |
| S16 BOOK | `/book` | 表紙・目次・章（`?ch=n`）・全章／PDF（`?view=all`＋印刷）・版の履歴と比較・章を選んで共有 |
| S17 FINAL DISCOVERY | `/final` | ROOTS・ROMAN・LEGACY を一つの言葉に（本人が書いて確定） |
| S18 GRAND FINALE | `/finale` | 約15秒。一時停止・再生・スキップ |
| S19 NEXT JOURNEY | `/next` | READY 12 項目、APP01 への引き継ぎ（同意・権限がある場合のみ） |
| S20 SETTINGS | `/settings` | 演出を減らす・音・プライバシー・JSON 書き出し（`/export`）・ログアウト |
| 担当メンター | `/received` | 本人が共有した章だけ閲覧（APP00 の権限不要・編集不可） |
| APP01 側 | `/apps/APP01/app00` | APP00 から引き継いだ内容の参照（読み取り専用。APP01 の回答は上書きしない） |

## 主な規則
- QUEST は 01 から順に開く（前の QUEST の確定で次が開く）。確定は版として履歴に残り、修正すると新しい版。
- 保存は自動（0.9秒後）。複数端末の同時編集は CONFLICT で検出し、「サーバーの内容を使う／この端末の内容で上書き」を本人が選ぶ。未送信の入力は端末に一時保存。
- QUEST05 は勝利の記録が1件以上必要。FINAL は QUEST15 確定後。
- APP01 の利用権限は自動付与しない。引き継ぎは確定スナップショット（`app_snapshots` の `self_discovery` 1.0）→ `request_transfer`。

関連：[VISUAL_ANIMATION.md](VISUAL_ANIMATION.md)・[CONTENT_AI.md](CONTENT_AI.md)・[DATA_SECURITY.md](DATA_SECURITY.md)・[TEST_RESULTS.md](TEST_RESULTS.md)・[OPEN_ITEMS.md](OPEN_ITEMS.md)
