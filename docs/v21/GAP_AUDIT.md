# Ver.2.1 現行監査と差分（2026-12-01）

対象：引き継ぎパッケージ Ver.2.1（README_FIRST・01〜04・改修構想書 7p・改修仕様書 79p〔v7 原文 14p・APP00 仕様書 40p を収録〕・参考画像 3 枚）と、現行リポジトリ `main`（fb719f5）・開発 DB（Supabase 東京）。

## 1. 維持すべき現行資産（変更しない）
| 項目 | 現行 | 確認方法 |
|---|---|---|
| 公開 URL | `https://life-stage-common-core.vercel.app`（`/` 入口・`/account` アプリ一覧＝ホーム画面アイコンの起動先） | manifest・proxy・ルート |
| 認証 | Supabase Auth（Google OAuth・PKCE）。`/login` → `signInWithGoogle` → `/auth/callback` → `next` | `src/app/login`・`src/app/auth` |
| 認可 | DB の `my_access()`（招待・状態・アプリ権限・役割）。`requirePage` / `requireApi` | `src/lib/access.ts` |
| 管理機能 | `/admin`（利用者・招待・権限・管理者・アプリ設定・監査） | 変更対象外 |
| APP01 データ | `app01_stage_answers`（下書き・状態・版・再確認・初回確定時刻）、`app01_stage_history`（確定版・不変）、`app_snapshots`（life_blueprint）、`data_transfers`、`data_shares`、`app01_feedback`、Storage `user-files`（ビジョンボード） | migration 0009〜 |
| XP | 初回確定ごと 100XP・最大 1000・再付与なし（`first_confirmed_at` から算出。XP を保存する列はない） | `logic.ts xp()` |
| 他アプリ | APP00・APP02・SELF_VALUE・外部 APP03/LIFE ACCOUNTING | 回帰試験で確認 |

## 2. 差分（仕様 v2.1 と現行）
| 区分 | 仕様 v2.1 | 現行 | 今回の試作 |
|---|---|---|---|
| OPENING | HOME URL の新規アクセス・再読み込みで毎回表示。正式文言「LIFE STAGE Program／人生創造&経営プログラム／Login →」 | なし（`/` は招待制の案内、ログイン済みは `/account` へ転送） | **試作**（`/` と `/account` の新規読み込み時） |
| Login 遷移 | セッション有効なら再認証なし→HOME。未認証は既存 Google 認証→HOME。コールバックで二重表示なし | `/login` 画面経由 | **試作**（既存の認証処理をそのまま呼ぶ） |
| 共通 HOME | HERO・MY JOURNEY（実データ）・CONTINUE・APP00〜03 カード（大樹・朝日・道・山頂）・アカウント・設定・管理 | アプリ一覧＋アカウント管理の表 | **試作**（同じ `/account`。既存のアカウント機能は下部に保持） |
| APP01 ナビ | HOME / QUEST / VICTORY / BOOK / MY PAGE | HOME / MY LIFE DISCOVERY / 共有と返信 / 受け取った共有 / APP00 からの参照 | **試作**（既存画面はすべて MY PAGE・BOOK から到達可能） |
| APP01 HOME | 現在 LEVEL・XP・次のワーク・続ける CTA・発見・成果物 | XP・バッジ・ステージ一覧 | **試作** |
| ロードマップ | 10 LEVEL を光の道で。状態を色以外でも区別。完了と教育到達を混同しない | ステージのカード一覧 | **試作**（`/apps/APP01/quest`） |
| 入力画面 | 白背景・一問ずつ・進捗・戻る・保存状態・次へ | 全設問を 1 画面に表示（自動保存あり） | **試作**（一問ずつ表示を追加。一覧表示にも切替可。保存処理は既存のまま） |
| 教育フロー | HOOK→STORY→MISSION→DISCOVERY→MY TREASURE→CLEAR→NEXT STORY、理解度 1〜5、READY | 導入→入力→確定→共有（任意）→クリア | 未着手（教育内容の原文・承認が必要。§4） |
| APP00 参照（INT-001/002） | 設問ごとに CONFIRM / DEEP DISCOVERY / AI REFERENCE / RE-MEASURE / AUTO IMPORT | APP00 からの引き継ぎを参照画面（`/apps/APP01/app00`）で一覧表示のみ | 未着手（参照元 ID が暫定。§4） |
| AI（INT-017） | 出力契約 JSON・根拠 ID 検証・最大 3 問 | ChatGPT 相談文コピー方式（D-57）。アプリ内 AI なし | 変更なし（費用0円の方針） |
| 成果物 | MY LIFE DISCOVERY・VISION BOARD・FUTURE LIFE STORY・LIFE STATEMENT・DECISION PRINCIPLES・BLUEPRINT・PRESENTATION | MY LIFE DISCOVERY・BLUEPRINT（確定スナップショット）・最終メッセージ。VISION BOARD は LEVEL03 内 | **試作**（BOOK 画面・未来家計簿・FUTURE LIFE STORY・VISION BOARD・BLUEPRINT を確定回答から表示。STATEMENT・PRINCIPLES・PRESENTATION は設問が未承認のため「未作成」と表示） |
| 共通成長（INT-010） | DAILY VICTORY 等を APP00 と共通化 | APP00 にのみ実装 | 未着手（VICTORY 画面は XP・バッジ・確定履歴の実データのみ表示） |
| 3 SCORE | 自己理解・自己信頼・自己統率 | APP00 は「自己理解・自己信頼・主体性」で実装（APP00 指示書の表記） | 名称の確認が必要（§4） |
| 最終演出 | 最大 24 秒（地平線→願望→…→最終メッセージ） | なし（最終メッセージ全文の表示） | 未着手（次工程） |

## 3. 設問文言の照合（70 問）
現行 `stages.ts` と改修仕様書 pp.3–12 の転記を自動照合。**差異は 2 件のみ**。v7 原本 PDF は該当箇所が欠字のため、どちらも推定。
| ID | 現行 | 改修仕様書の転記 | v7 原本 |
|---|---|---|---|
| L01-02 | どんな**体験**をしたい？ | どんな**経験**をしたい？ | 「どんな［欠字］をしたい？」（D-33 で「体験」と推定） |
| L07-02 | 採用アクティブ化力はどう役立つ？ | 採用**・**アクティブ化力はどう役立つ？ | 「採用アクティブ化力」（中黒なし） |
→ 今回は変更していない。発注者の決定後に `stages.ts` のみで修正可能（回答データは設問キーで保存しているため影響なし）。

## 4. 未決事項（承認が必要）
1. L01-02「体験／経験」、L07-02 中黒の有無（§3）。
2. 共通 HOME・APP01 HOME の見出し文言（画像内の文言はダミーのため、今回は正式表示以外を最小限の仮文言にしている。`docs/v21/PROTOTYPE.md`）。
3. APP03 カードの対象：既存の「APP03 MAKE IT REAL（外部サイト）」と「APP03 自己価値最大化（SELF_VALUE）」の2つがある。今回は MAKE IT REAL を APP03 カード、自己価値最大化は「その他のアプリ」に表示。
4. 3 SCORE の第3軸名（仕様 v2.1「自己統率」／APP00 実装「主体性」）。
5. APP00 参照の設問対応（参照元 ID は「暫定」）、7大能力、4.0/5.0 詳細、追加 15 設問候補 — 仕様どおり未承認のまま必須化しない。
6. 教育フロー 7 工程を APP01 の各 LEVEL にどう割り当てるか（HOOK・STORY の本文は原資料にない）。
7. VICTORY（共通成長機能）の APP00 との共通化方式（同じ記録を両アプリで見るか、APP01 専用か）。
