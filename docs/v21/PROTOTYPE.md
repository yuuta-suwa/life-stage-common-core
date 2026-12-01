# Ver.2.1 試作（ブランチ `app01-v21`・本番未反映）

## 作ったもの
| 画面 | URL | 内容 | データ |
|---|---|---|---|
| OPENING | `/`（毎回）・`/account` を新しく開いた／再読み込みしたとき | 朝日・雲海・山並み・青空、光のコンパス、正式表示「LIFE STAGE Program／人生創造&経営プログラム／Login →」 | なし |
| Login → HOME | `/` の Login | ログイン済み：再認証せず HOME へ（約 0.5 秒の光のフェード）。未ログイン：既存の Google 認証（`signInWithGoogle`）→ `/auth/callback` → HOME。戻った直後は OPENING を出さない | 既存の認証 |
| 共通 HOME | `/account`（URL 維持） | HERO（地平線）・CONTINUE（次のステップ）・MY JOURNEY（各アプリの現在地）・APP00〜03 カード（大樹・朝日・道・山頂）・その他のアプリ・MY PAGE（既存のプロフィール・同意・共有の管理・データ出力/削除を折りたたみで保持） | 読み取りのみ（`a0_quests`・`app01_stage_answers`・`app02_steps`）。外部サイトは「未取得」 |
| 共通ヘッダー | 新デザインの全画面 | ロゴ・HOME・MY PAGE メニュー（アカウント・共有の管理・データ出力・ADMIN〔管理者のみ〕・ログアウト） | — |
| APP01 HOME | `/apps/APP01` | HERO・現在の進捗（確定 LEVEL・XP・バッジ）・次のワーク・LIFE JOURNEY（10 LEVEL の光の道）・これまでの発見（確定分のみ）・成果物 | 読み取りのみ |
| APP01 ナビ | — | HOME / QUEST / VICTORY / BOOK / MY PAGE（PC は左、スマホは下）。権限のないメンターは「受け取った共有」のみ | — |
| QUEST（ロードマップ） | `/apps/APP01/quest` | LIFE JOURNEY MAP：確定済み（✓）・現在地（番号＋光）・未開放（鍵）・再確認（!）を記号と文字で区別。スマホは縦の道。下に一覧 | 読み取りのみ |
| ワーク画面 | `/apps/APP01/level/[n]` | 工程表示、**1問ずつ**（設問番号・進捗・戻る・番号で移動・次へ・保存状態）、一覧表示への切替（選択は端末に記憶） | 既存の自動保存・確定処理をそのまま使用 |
| VICTORY | `/apps/APP01/victory` | XP・10 個のバッジ（初回確定日） | 読み取りのみ |
| BOOK | `/apps/APP01/book` | 成果物一覧。未承認の成果物（LIFE STATEMENT・DECISION PRINCIPLES・PRESENTATION）は「未作成（承認待ち）」と明示 | 読み取りのみ |
| MY VISION BOARD | `/apps/APP01/book/vision` | 画像と本人の言葉のギャラリー（署名付き URL・本人の画像のみ） | LEVEL03 確定版 |
| THE COST OF MY DREAM | `/apps/APP01/book/budget` | 必要な月収・年額・資産、月あたり内訳（ドーナツ）、現在との差。未入力は「未入力」 | LEVEL02 確定版 |
| MY FUTURE LIFE STORY | `/apps/APP01/book/story` | 今日→短期→中期→長期の年表、人生の目的、優先願望、磨く力 | LEVEL09（＋04・01）確定版 |
| MY LIFE BLUEPRINT | `/apps/APP01/book/blueprint` | 目次付きの人生設計書（目的・願望・経済目標・目標と期限・差・力・最初の行動）、PDF（印刷） | 完成した人生設計（確定スナップショット）のみ |
| MY PAGE | `/apps/APP01/mypage` | 共有と返信・受け取った共有・APP00 からの参照・アカウント | — |
既存の APP01 画面（総復習 `/discovery`・最終メッセージ `/final`・共有・受信・APP00 参照）は内容を変えず、新しい枠の中に表示。

## 画面遷移（SCREEN FLOW）
```
新規アクセス / 再読み込み ─▶ OPENING ─Login▶（セッション有効）─▶ 共通 HOME ─▶ APP01 HOME ─▶ QUEST / LEVEL / BOOK …
                                    └（未ログイン）▶ Google 認証 ▶ /auth/callback ▶ 共通 HOME（OPENING は出さない）
アプリ内リンクで HOME に戻る ─▶ 共通 HOME（OPENING なし）
招待リンク・共有・アプリへの直接リンク ─▶ 既存どおり（OPENING を挟まない）
権限なし・未招待 ─▶ 既存の 403 / `/status`
```

## ファイル
- `src/features/program/`：`program.css`（デザイン・演出）、`opening.tsx`、`opening-gate.tsx`、`horizon.tsx`、`compass.tsx`、`app-art.tsx`、`header.tsx`、`journey.ts`（各アプリの進捗）、`fonts.ts`
- `src/features/app01/`：`v21.css`、`v21-nav.tsx`、`journey-map.tsx`、`book-items.tsx`、`artifact.tsx`、`view-pref.ts`、`stage-form.tsx`（1問ずつ表示を追加）
- `src/app/page.tsx`（OPENING）、`src/app/account/page.tsx`（共通 HOME）、`src/app/apps/APP01/*`（layout・HOME・quest・victory・book・mypage）
- 背景素材：`scripts/visuals/scene.mjs`（手続き生成の SVG）→ `build.py` → `public/visuals/*.webp`（12〜43KB）。写真・外部素材なし

## 費用
0 円（新しいサービス・有料 API・画像サービスなし。フォントは Google Fonts を自前配信〔OFL〕。背景は自作）。
