# PROGRESS｜進捗報告

## 2026-12-11 (26) APP00｜LIFE STAGE ホームへ戻る導線（本番反映）
- iPad・PC は左メニューの先頭、iPhone は上部の帯に「LIFE STAGE ホームへ戻る」（行き先は APP01 のロゴと同じ /account）。全画面演出中は非表示。画面のみの変更（DB・入力データは変更なし）。
- 検証：lint・typecheck・単体＋DB 287・build、E2E app00 16/16、iPad／iPhone の画面サイズでクリック遷移・横はみ出し 0。

## 2026-12-11 (25) APP01 → APP02 の導線を DISCOVERY に一本化（D-122）
- APP01 最終画面の旧 APP02（成長戦略）への「APP02 へ進む」引き継ぎ欄を削除し、DISCOVERY への引き継ぎ案内とボタンに置き換え。
- 旧引き継ぎのサーバーアクションは DISCOVERY へのリダイレクトのみ。APP01 HOME の開始判定を `discovery_answers` に修正。DB 変更なし。
- 未検証：lint・typecheck・test・build・E2E（作業環境にパッケージを入れられないため未実行）、実機。

## 2026-12-10 (24) APP02 EXPANSION v5.3｜本番反映（発注者承認）
- 本番 DB に migration `20261210000100_discovery_admin_overview`（読み取り専用の関数 1 つ）を適用。適用前後で利用者データの全表（件数＋内容のハッシュ）が一致することを確認（既存の入力に変化なし）。anon は実行不可・authenticated のみ。
- main を 29be43d へ fast-forward → Vercel 本番デプロイ。
- 未検証：本番画面での本人ログイン操作、実機。

## 2026-12-10 (23) APP02 EXPANSION｜統合設計 v5.3 の全体改善（D-118〜D-121・検証環境のみ）
- 写真 70 枠をマニフェストどおりに配置（ヘッダー・D04 カード・価値カード 7 枚・未来比較 A／B）。仮配置の写真は画面で明示。
- HOME の本の各区画に本人の保存済み回答の要約。AI GUIDE（AI 未接続を明示・依頼文コピー）。70 マスに記入数・年旗・詳細入力欄。
- 管理者の詳細進捗・週次報告 `/admin/expansion`（本文は返さない・コピーのみ）＋ migration `20261210000100`（関数 1 つ・本番未適用）。
- 検証：lint・typecheck・単体＋DB 287・build、E2E discovery-quests 25/25（新しい確認項目つき）・discovery-progress 20/20、全画面のスクリーンショット 111 枚で横はみ出し 0。
- 照合表 `docs/TRACEABILITY.md`、確認事項 `docs/GAP_REGISTER.md`。未検証：実機、本番適用（承認待ち）。

## 2026-12-06 (22) APP02 DISCOVERY｜本番反映・管理者限定の先行利用（D-113〜D-115）
- 正式な教育完成承認ではなく、諏訪優太 1 名だけが受講できる先行利用として本番へ反映（手順と結果は `docs/APP02_DISCOVERY_RELEASE.md` §0）。
- 本番 DB をスキーマ `backup_20261206_dsc` へ複製（58 表・全表一致）→ migration 4 本 → 教材パック 2026-12-05.1 の登録 → 進捗画像 22 枚・原典確認資料一式を非公開バケットへ保管（SHA-256 一致）→ main へ fast-forward → Vercel 本番デプロイ → 権限付与（1 名のみ）。
- 既存の表は反映前後で全行一致（変化は追加行のみ：apps 1 行・権限 1 行・監査ログ 2 行・Storage オブジェクト 24 件・バケット 2 個）。
- APP01 の継承：本人の確定済み 10 LEVEL・ビジョン画像 2 枚（願望・時期つき）・人生の目的・人生願望・未来家計簿・長期／中期／短期目標と期限が DISCOVERY に渡ることを本番 DB で確認（件数と有無のみ。本文は読んでいない）。
- 未検証：本番の画面での本人の操作（ログインが必要）、実機（iPhone・iPad・Mac）。

## 2026-12-06 (21) APP02 DISCOVERY｜最終品質検証（D-110〜D-112・本番未反映）
- 対象コミット abd60ad（ブランチ `feature/app02-discovery-progress`）を作業ツリーからビルドし直して最終回帰（結果は TEST_PLAN の「最終品質検証」）。
- 公開される配信物（`.next/static`・`public`）とサーバー出力に、秘密鍵・接続文字列・メールアドレス・未公開フェーズの名称・進捗画像・原典の本文が含まれないことを機械検査（一致は既存の製品名・画面見出しのみ）。
- 非公開の教育確認資料（原典 10 部と実装の対応・全 390 節の分類・C01〜C13・補足ラベル 3 種・10 クエストの操作手順・BOOK 見本・未実装機能と影響・最新構想 V2.0（全24工程）差分台帳の枠）を作業領域に作成（リポジトリには置かない）。
- `docs/APP02_DISCOVERY_RELEASE.md`：本番反映手順・ロールバック手順・実機確認手順（未検証）・残存課題。
- 既存 DISCOVERY の名称・教育内容・DB・API は変更なし。本番 DB・main・本番デプロイは未実施（承認待ち）。

## 2026-12-05 (20) APP02 DISCOVERY｜教育クエスト本体・クリア判定（D-100〜D-109・検証環境のみ）
- 10 クエスト（D02〜D23）を「準備中」から実際に受講・回答・自動保存・完了できる画面へ。教材は非公開 DB（版管理）から解放済みの分だけ取得。
- 完了判定・13 修了条件・正式修了はサーバー。閲覧・再保存・同時操作で増えない。保存失敗・競合時は進まない。
- PERSONAL DISCOVERY BOOK（10 章・グラフ・70 マス・版履歴・本人確認・PDF＝印刷）。進捗画像は非公開ストレージ＋RLS へ移設。
- 検証：E2E discovery-quests 24/24（画面操作だけで 10 クエスト→修了）、discovery-progress 20/20、DB・単体・回帰は TEST_PLAN。
- 未検証：実機、本番適用（承認待ち）。過去コミットの画像の扱い（承認待ち）。詳細 `docs/APP02_DISCOVERY_QUESTS.md`。

## 2026-12-05 (19) APP02 DISCOVERY｜QUEST PROGRESS SYSTEM Ver.1.0（D-92〜D-99・検証環境のみ）
- 新アプリ `APP02_DISCOVERY`（管理者認可制）を追加。未付与の利用者には HOME 一覧・名称・画像・URL のいずれでも存在を示さない（`apps.listing='granted_only'`）。既存 APP02 は変更なし。
- 進捗＝完了クエスト数÷10×100（サーバーの完了記録が正本・二重加算なし・順序確認・監査ログ）。閲覧・保存失敗・経過時間・得点・画面側の値では増えない。正式修了は本人の操作（10 クエスト完了が条件・一度だけ）。
- 発注者提供の 11 枚（0〜100%）を 4:3 の WebP に統一し、権限確認付きのルートから配信（到達済み＋次の 1 枚・100% は修了後のみ）。HOME（指示書の並び）・QUEST CLEAR 演出・100% COMPLETE 演出（8 秒・再生可・自動再生は一度だけ）・MY DISCOVERY JOURNEY。
- 検証：lint・typecheck・単体＋DB 248・build、E2E discovery-progress 20/20（Q01〜Q23）、回帰（home 4・app-links 4・admins 6・app01-cathedral 12・app02 19・app00 16）。
- 未実装・未検証：各クエスト画面と正式な完了判定の接続（教材未投入）、実機（Q24）、本番 DB への migration 適用・本番反映（責任者の承認待ち）。詳細は `docs/APP02_DISCOVERY_PROGRESS.md`。

## 2026-12-05 (18) APP00 ビジュアル Ver.2.1／APP01 STAGE 順路・MY LIFE BOOK のリアル調（D-80〜D-84）
- APP00：絵本風の SVG 風景を全画面から撤去し、場面・QUEST ごとの実写写真（Pexels・WebP）に置き換え。15 QUEST・5 CHAPTER・VICTORY 4 テンプレートに独立したキービジュアル（使い回しなし）。HOME は映画のタイトルカード風のヒーロー＋5 CHAPTER の写真カード、MAP は章バナーと QUEST サムネイル、QUEST は HOOK のキービジュアル・STORY の扉写真・MISSION の 2 カラム（iPad 横・PC）と設問写真（Q01 6 領域・Q02 4 作品の象徴写真・Q07 5 欲求）。
- 演出：QUEST CLEAR は QUEST 固有の写真と一文、CHAPTER CLEAR を追加、GRAND FINALE を約 7 秒に。演出 OFF・視差効果を減らす設定で停止。
- VICTORY JOURNEY：実写背景（階段の建築・現実の道・大樹・山並み）、PNG 保存は写真を埋め込んで書き出す。BOOK：濃紺の革・金箔押しの表紙、上質紙の編集レイアウトと章扉の写真（20 章・PDF・版・共有は変更なし）。
- APP01：STAGE 進捗を実写の空撮の道に 10 LEVEL を重ねた順路に変更（確定区間が金色に灯る・現在地が脈打つ）。MY LIFE BOOK を革装の表紙＋成果物ごとの写真表紙に、成果物ページを革装の見出し＋上質紙に。
- DB・回答・進捗・判定・認証・権限・APP 連携の変更なし。素材一覧・素材依頼リスト（ChatGPT 指示文・置き換えるファイル）は `docs/APP00_VISUAL_V21.md`。
- 検証：lint・typecheck・単体＋DB 223・build、E2E app00 16/16（実写・CLEAR・VICTORY・15 背景の重複なし・BOOK 革装を追加確認）・app01-visual 11/11（順路・MY LIFE BOOK を追加確認）・回帰（app01 34・app01-v2 11・v21 13・home 4・app02 19・app-links 4）。
- 未検証：実機（iPhone・iPad）、4096px 級素材（最大 2560px）、画面録画、実端末での PNG 保存・印刷。

## 2026-12-04 (17) APP01 ビジュアル Ver.2.1｜THE STORY OF MY FUTURE（D-77〜D-79）
- 10 ステージそれぞれに独立した写実的キービジュアル（Pexels・WebP 2 サイズ）。LEVEL 番号・英日タイトル・テーマ・目的は HTML で重ねる。
- ワーク画面：iPad 横・PC は左にテーマ写真と進捗、右に質問（iPhone は縦 1 列）。
- ステージ別の写真セクション：L01 願望 8 分類＋本人の願望カード、L02 支出 6 分類、L05 現在地／理想の 4 視点、L06 二つの未来、L07 6 大能力の活用場面、L08 LIFE STAGE 1.0〜5.0、L09・L10 本人のビジョン画像（無ければ「未作成」）。
- HOME・STAGE 管理の SVG 地図を写真ロードマップに置き換え。STAGE CLEAR は写真背景、L03 は本人画像。成果物（STORY・BLUEPRINT）に本の表紙（本人のメイン画像。無い場合は象徴写真）。
- DB・回答・XP・認証・APP02 連携の変更なし。素材一覧と制約は `docs/APP01_VISUAL_V21.md`。
- 検証：lint・typecheck・単体＋DB 223・build、E2E app01-visual 10/10・回帰（app01 34・app01-v2 11・v21 13・home 4・app00 16・app02 19・app-links 4）。本番反映（main 313c860・デプロイ READY・ランタイムエラーなし）。ロールバック先は dpl_AQ3x36XsYBEQ5TzD3QqFxA4hwBja。
- 未検証：実機（iPhone・iPad）、本番でのログイン後の画面、4096px 級の素材（最大 2560px）、画面録画。LIFE STAGE 2.0 の名称は承認済みのまま（指示書と相違・確認待ち）。

## 2026-12-04 (16) APP01 UI・UX改善 Ver.2.0／APP00 ビジュアル Ver.2.0（D-72〜D-76）
- APP01：修了後の「人生設計管理モード」（STAGE 一覧で閲覧／個別編集、初回クリア日・最終更新・状態表示）。再編集で全ステージが要確認になる不具合を修正し、関係するステージだけを確認候補にする（L01→3・4・9、L02→5・9、L05→9、L07→9）。変更保存後にブループリントを作り直し、APP02 へは既存の「元データ更新あり」の通知で知らせる（自動上書きなし）。
- ビジョンボード：LEVEL01 の願望をカードで選択 → 入力支援（場面・誰と・感情・画風・サイズ・自分の写真の使い方）→ ChatGPT 用の指示文を自動作成・コピー → 完成画像を願望に紐づけて登録（メイン・並べ替え・説明・保存・削除・未紐づけ画像の付け替え）。GALLERY／MY FUTURE 表示。入力は自動保存（DB＋端末内の予備）。画像生成 API は使わない。
- 修了の流れ：STAGE CLEAR 演出（各約 2 秒）・ALL STAGES CLEAR（約 5 秒）、スキップ・演出 OFF・OS の視差効果を減らす設定で非表示。最終メッセージ（原文のまま）の後に NEXT STAGE｜APP02 案内（権限なしは案内のみ）。修了後 HOME は成果中心。ナビは英日併記。
- APP00：ロイヤルブルー・ネイビー・シャンパンゴールド・アイボリーの配色、HOME のタグライン・状態表示、NEXT JOURNEY に APP01 への導線。実写キービジュアルは差し込み口と生成指示（`docs/APP00_VISUAL_ASSETS.md`）のみ。
- DB：追加 migration `20261205000100_app01_v2_management.sql`（依存関係の関数・`app01_save_draft` の置き換え・ビジョン作業テーブル＋保存 RPC）。既存データの更新なし。
- 検証：単体 101、DB（APP01 11 件を含む）、E2E app01 34/34・app01-v2 11/11・回帰（home・v21・app00・app02・app02-phase2・app-links）。iPhone・iPad 縦横・PC・320px で横はみ出しなし（ブラウザでの再現。実機は未検証）。
- 未実施：APP00 の実写画像の制作、APP02 側の比較・取り込み画面、実機確認、利用者 5 名程度の試用、画面録画。

## 2026-12-04 APP03 MAKE IT REAL｜本人による初回接続
- 共通基盤ログイン中の本人を APP03 に接続する画面 `/integrations/app03/connect` と同一オリジン JSON API を追加。管理者のID手入力を不要にする。メール一致やユーザーメタデータで本人判定しない。
- 追加 migration `20261204072801_app03_self_link_proof.sql`：active・APP03権限をその時点のDBで確認し、`auth.uid()` の本人だけの5分有効署名を発行する。機械間トークンのハッシュをHMAC鍵に使うが、鍵・トークンは返さない。監査は状態文字列・証明本文を保存しない。
- APP03側が署名・audience・有効期限・state・本人セッション・HttpOnly Cookie・再利用を検証して初めて接続する。既存のAPP01/APP02引き継ぎ同意と参照取得契約は変更しない。
- 今回の実行：lint/typecheck、単体92件、全試験212件（ローカルPostgreSQL17、既存バックアップ復元含む）が成功。新規は入力/固定戻り先、API認可/CSRF/他人ID注入、DB署名のNodeとの相互照合・匿名/権限なし/停止/失効/不足scope/曖昧hint拒否。
- 通常の `pnpm build` は外部Google Fonts取得が環境で失敗。Next公式のフォントmock環境変数を使ったwebpackビルドは別途記録（実フォント配信や実端末の検証ではない）。本番migration・公開・ログイン往復は親担当が実施・記録するまで未検証。

## 2026-12-02 (15) Ver.4.0 ログイン画面（THE ENCOUNTER WITH YOUR TRUE SELF）・本番反映
- 発注者提供の絵コンテ GIF（9 コマ）のコマ 0〜7 で OPENING と Login→HOME の演出（約 6 秒・短縮版 約 3 秒・スキップ）。画像のボタン位置に本物の Login を重ねる。自作 3D 案は品質不足のため不採用。
- 認証・権限の判定は既存のまま。未ログインは Google 認証後に HOME で続きを 1 回だけ再生、権限なしは演出なしで /status。DB 変更なし。
- 検証：E2E v4 17/17、回帰（v21・APP01・APP00・SELF_VALUE・app-links・review-prompt・in-app-browser・admins）全件、単体＋DB 205。詳細 `docs/v4/LOGIN_V4.md`。
- 未検証：iPhone Safari 実機、本物の Google アカウントでの往復。課題：元画像が 553×309 のため大画面でややぼやける（高解像度版で差し替え可）、HOME 上部は Ver.2.1 の山の絵のまま。

## 2026-12-01 (14) Ver.2.1 APP01 統合改修：現行監査と試作（D-66〜D-70・本番未反映）
- 資料：引き継ぎパッケージ v2.1（md 4・PDF 4・画像 3）を確認。差分・未決事項は `docs/v21/GAP_AUDIT.md`、移行・復旧計画は `docs/v21/MIGRATION_PLAN.md`。
- 設問 70 問を自動照合：差異 2 件（L01-02「体験／経験」、L07-02 の中黒）。変更せず承認待ち。
- 試作（ブランチ `app01-v21`、DB 変更なし）：OPENING・Login→HOME・共通 HOME・APP01 HOME・10 LEVEL ロードマップ・1問ずつのワーク画面・VICTORY・BOOK・成果物 4 種（ビジョンボード・未来家計簿・未来年表・人生設計書）。`docs/v21/PROTOTYPE.md`。
- 検証：単体＋DB 205、E2E v21 13/13、APP01 回帰 34/34、他アプリの回帰（`docs/v21/TEST_RESULTS.md`）。iPhone・iPad・PC のスクリーンショットと画面録画を作成。
- 本番反映（発注者指示 2026-12-01）：`app01-v21` を main に統合（DB 変更なし）。本番で OPENING 表示・Login → Google 認証（戻り先 /account）・未ログイン時の各画面のログイン誘導・背景素材の配信を確認。本番のランタイムエラーなし。
- 未着手：7 工程の教育フロー・理解度・READY・APP00 参照の設問連携・AI 出力契約・共通成長・LIFE STATEMENT／DECISION PRINCIPLES／PRESENTATION・最終演出（いずれも原文・承認が必要）。

## 2026-12-01 (13) APP00 SELF DISCOVERY（D-61〜D-65）
- 仕様：構想設計仕様書 Ver.1.0・ビジュアル指示書 Ver.1.0（原案：開発仕様書 40p・構想書 25p）。詳細は `docs/app00/`。
- DB：migration 0019 `20261201000100_app00_self_discovery.sql`（11テーブル・`a0_*` RPC・APP00→APP01 経路）。開発 DB に適用し RLS・権限を確認。
- 画面：OPENING・はじめに・旅の約束・HOME・MAP・QUEST（7工程）・VICTORY JOURNEY・STATEMENT・DAILY・約束・30日実践・GROWTH・BOOK（目次/章/全章 PDF/版/共有）・FINAL・GRAND FINALE・NEXT JOURNEY・SETTINGS・メンター閲覧・APP01 参照画面。
- テスト：単体＋DB 205 件、E2E app00 16/16（不具合3件を修正。`docs/app00/TEST_RESULTS.md`）。
- 公開：`app00` ブランチの Vercel プレビューのビルド成功を確認後、main に統合し本番（https://life-stage-common-core.vercel.app/apps/APP00）に反映。未ログインはログインへ誘導されることを確認。APP00 の利用権限はまだ誰にも付与していない。
- 未検証：実機での演出・印刷、実 Google ログインからの通し操作。設問・STORY・AI 文は再構成案（`docs/app00/OPEN_ITEMS.md`）。

## 2026-11-30 (12) APP03 自己価値最大化 第1弾：恩感力・三の礼（D-59・D-60）
- 仕様：LIFE STAGE APP03 開発仕様書 v1.0。アプリコード `SELF_VALUE`（「APP03 自己価値最大化」）。既存の APP03 MAKE IT REAL（外部サイト）はそのまま残す（発注者回答「両方残す」）。
- DB：migration 0018 `20261130000100_app03_self_value.sql`（恩感ログ・三段階・日々の実践・月間目標と履歴・月間振り返りと履歴・変更履歴、書き込みは RPC のみ、本人のみ閲覧、管理者は件数のみの `admin_sv_overview`）。
- 画面：`/apps/SELF_VALUE`（HOME＝年月切替・完了/目標/達成率/残り・段階別件数・年間・累計・月別グラフ・次に会う予定）、恩感ログ一覧（進行中/完了/すべて・検索・段階・期間）、新規登録（一の礼の同時記録・二重登録防止）、詳細（三の礼の記録/修正/取り消し・コミット文のコピー/共有/LINE/メール・日々の実践・保留/中止・削除・変更履歴）、教育資料（画像3枚・拡大）、月間振り返り（設問4・下書き/提出・履歴・ChatGPT 相談文コピー）。管理：`/admin/self-value`（件数のみ）。
- APP01 連携：本人の確定済み人生設計の目標を「関連する目標」の候補に表示。三の礼の件数を APP02 の能力点に変換しない。
- テスト：単体＋DB 188 件（DB 10 件に拒否テストを含む）、E2E self-value 14/14、回帰 review-prompt 5/5・admins 6/6・app-links 4/4。
- 未実装（仕様の Phase 2 以降）：通知・フラグ、移行率の表示、CSV 出力、管理者向け振り返り共有、AI 分析の自動生成（有料 AI 不使用のためコピペ方式）。
- 未検証：実機（iPad・iPhone）の共有メニューから LINE・メールへの送付。

## 2026-11-30 (11) ホーム画面：アプリ一覧をホームに・ホーム画面に追加
- ログイン後のトップ（/）は管理者も含めアプリ一覧（/account）。`src/app/manifest.ts`（開始画面 /account）、`icon.png`・`apple-icon.png`、iOS 用 appleWebApp 設定。

## 2026-11-27 (10) ログイン不具合：LINE 内ブラウザ対策（D-58）
- 原因：iPad の LINE アプリ内ブラウザ（UA: Safari Line/26.17.0）から Google ログインを開始し、Google がアプリ内ブラウザを拒否。共通基盤・Supabase・Google の設定は正常（前日に2名が通常ブラウザでログイン成功）。
- 対策：`src/lib/in-app-browser.ts`（判定・LINE の外部ブラウザ URL）、`src/proxy.ts` で LINE を自動で外部ブラウザへ、`src/components/in-app-notice.tsx` をログイン・招待画面に表示。
- テスト：単体 173 件、E2E in-app-browser 4/4。実機の LINE での確認は未実施。

## 2026-11-23 (9) ChatGPT 分析・評価・改善提案ボタン（D-57）
- 共通：`src/lib/review-prompt.ts`（相談文の生成）、`src/components/review-prompt-panel.tsx`（コピー・ChatGPT を開く・相談文の確認・機微項目の任意追加）。
- APP01：`src/features/app01/review.ts`、各 LEVEL（ビジョンボード含む）に表示。APP02：`StepSaveBar` に組み込み全 STEP、10ヵ年計画にも表示。
- DB・保存処理の変更なし。テスト：単体 170 件、E2E review-prompt 5/5（コピー前後で保存データ不変を確認）、APP01 34/34・APP02 19/19・APP02 Phase2 13/13 の回帰合格。

## 2026-11-20 (8) 外部サイトのアプリへのリンク（D-56）
- migration 0017：APP03・LIFE ACCOUNTING の URL を登録、LIFE ACCOUNTING を公開中に。`admin_set_app_link`（Super Admin・MFA・理由必須・監査）。開発 DB に適用済み。
- 入口 `/apps/<code>`：権限確認後に登録 URL へ移動（権限なしは 403）。アカウント画面に「外部サイトに移動します」、設定画面に表示名・リンクの編集欄。
- テスト：DB 165 件合格（計画中アプリの付与不可は試験用アプリで検証に変更）、E2E app-links 4/4。

## 2026-11-20 (7) 管理者管理画面（D-55）
- `/admin/admins`：Super Admin・Admin・Mentor の人数、任命フォーム、役割ごとの一覧と解任（理由つき）。Super Admin 以外には案内のみ表示。メニューに ADMINS を追加。
- スマホ幅で管理メニューが横にはみ出す不具合を修正（`.shell` の列幅）。
- E2E `tests/e2e/admins.e2e.mjs` 6/6 合格（任命・解任・監査・Admin の拒否・自分は解任不可・最後の Super Admin の案内・スマホではみ出しなし）。

## 2026-11-20 (6) Super Admin の自己設定（D-54）
- migration 0016：`admin_list_users` が Super Admin には自分も返す（is_self）。`admin_set_app_role` は Super Admin に限り自分を対象にできる。
- 管理画面：USERS・PERMISSIONS に自分の行（「あなた」）を表示。自分の詳細画面でアプリ別権限・アプリ固有ロールを設定可（状態・管理ロール・削除は不可の案内を表示）。
- テスト：Super Admin の自己付与成功・自分の停止／ロール変更は拒否・Admin の自己付与と自分の表示は拒否。unit+DB 163 件合格。

## 2026-11-20 (5) APP03 1.0.9 連携表示と本物の Worker での結合試験
- APP03 ソースを改修（表示専用の src/linked.js、ホーム・マップ・マス詳細に APP01／APP02 の内容を表示）し ZIP で納品。APP03 側試験 58/58、verify_restart PASS。
- `tests/e2e/app03-real-worker.e2e.mjs` 追加：APP03 本物の Worker から共通基盤を呼ぶ結合試験 3/3 合格。
- 未検証：本番 Sites からの実接続（トークン登録・本人照合・Sites への反映は発注者の操作）。

## 2026-11-20（4）｜APP01 → APP03
- APP01 最終画面に「APP03 に渡す（任意・同意制）」、共通基盤に `/api/integrations/app03/app01`（必要最小限の項目のみ）。migration 0015 を開発 Supabase に適用。
- テスト：単体・DB 162件、E2E APP01 34・APP02 19・APP02 Phase2 13・APP03 連携 7 件 全件合格。

## 2026-11-20（3）｜APP03 MAKE IT REAL との連携
- APP03（別サイト、ソース v1.0.8）の既存の接続契約に合わせ、`/api/integrations/app03/app02` と連携トークン（管理画面で発行・失効）を実装（docs/INTEGRATION_APP03.md）。migration 0014 を開発 Supabase に適用。
- テスト：単体・DB 159件、E2E APP01 33・APP02 19・APP02 Phase2 13・APP03 連携 6 件 全件合格。実 APP03 からの呼び出しは未実施（トークン登録・本人照合が必要）。

## 2026-11-20（2）｜APP02 Phase 2・不具合修正
- APP01 LEVEL03 の ChatGPT ガイドを iPad 横向き（4:3）に変更。発注者に APP02 権限を付与（監査記録あり）。
- APP02 Phase 2：共有（SHARED VISION）、伴走者レビュー、RETURN TO PURPOSE（報告・割当・修正・再分析・本人の決定・エスカレーション）、経営者志望ラダー、履歴と版の復元・全体初期化、競合検出とオフライン時の端末保持（docs/APP02.md）。
- 不具合修正：①招待を受諾した利用者を削除できない（共通基盤、migration 0013）②APP02 の履歴がアカウント削除を妨げる ③ラダーの入力が保存されない（E2E で発見）。
- テスト：単体・DB 153件、E2E APP01 33・APP02 19・APP02 Phase 2 13 件 全件合格。開発 Supabase に migration 0012・0013 を適用（Advisors ERROR 0）。

## 2026-11-20｜APP02 SELF-REALIZATION ENGINE（Phase 1）＋ APP01 ChatGPT ガイド
- APP01 LEVEL03：ChatGPT 投げ込みガイド（ビジョン画像の作成文・手順・注意）を追加（D-43）。
- APP02：S00〜S10・S12・S13・S18 を実装（詳細 docs/APP02.md）。migration 0011 を開発 Supabase に適用（RLS 全有効、Advisors ERROR 0）。
- テスト：単体・DB 145件、E2E APP01 33件・APP02 19件 全件合格。
- 未実装（Phase 2）：RETURN TO PURPOSE、レビュー、SHARED VISION 共有、経営者志望ラダー、履歴一覧・任意版の復元、競合時の差分確認。AI 本体は導入しない（ChatGPT 相談文で代替）。

## 2026-11-19（3）｜APP01 試験公開前の最終検証
- ① 動作確認項目 33件を整理（docs/APP01_TEST_CHECKLIST.md）。
- ② ローカル Supabase 実スタック＋ブラウザ E2E **32/32 合格**。実 Supabase でロールバック検証 **20/20 合格**（残存データ 0）。実 Google での確認は未実施（発注者）。
- ③ 不具合 7件を修正（ログアウト不可視、スマホヘッダー、自動保存の取りこぼし、LEVEL10 の中途半端な確定、エラー表示位置、BLUEPRINT の要再確認漏れ、バックアップ復元の失敗）。自動テスト 119件・E2E 32件・lint・型・ビルド・秘密鍵検査に合格。
- ④ 仕様書 v7 と照合（docs/APP01.md §3）。⑤ docs/BACKUP_RUNBOOK.md。⑥⑦ docs/TRIAL_READINESS.md：**技術面は合格、5名の限定試験は条件付きで可**（C-1〜C-5）。

## 2026-11-19（2）｜APP01 THE FINAL DISCOVERY
- 実装：オンボーディング、ホーム（XP・バッジ・10ステージ）、LEVEL01〜10（自動保存・確定・要再確認・STAGE CLEAR）、未来家計簿の自動計算、ビジョンボード（非公開 Storage）、整合性レポート＋チェックリスト、MY LIFE DISCOVERY、MY LIFE BLUEPRINT 作成（life_blueprint 1.0）、最終メッセージ（原文）、APP02 引き継ぎ・再試行、共有（項目選択・プレビュー・文章・印刷PDF）・撤回・フィードバック。詳細 docs/APP01.md。
- DB：migration 0010（回答・確定履歴・フィードバック、RPC 4本）を開発 Supabase に適用。
- テスト：自動 118件 全件合格（APP01：DB 9件・単体 12件）。実 Supabase でロールバック方式の権限検証に合格。Advisors ERROR 0。
- 未実装：AI 精査（方針により導入しない）、PNG 画像共有、下書き共有、総復習全体・最終メッセージのアプリ内共有。
- 未実施：ログイン後の実操作確認（R-10）。2026-11-19 Super Admin に APP01 権限を付与済（監査記録あり）、発注者の確認待ち。
- 欠け字の補完（Q-17）は発注者承認により確定（D-33）。

## 2026-11-19｜実ログイン検証（一部）
- 初期 Super Admin（発注者アカウント）を招待リンクで登録。Google ログイン・招待受諾・TOTP 登録・二段階認証済みセッション（aal2）を DB で照合し合格。
- 残りの実ログイン検証（一般利用者・未招待者・停止/再開・誤コード・重要操作・iPhone/iPad 実機）は発注者指示により**保留**。

## 2026-11-18（4）｜検証環境の構築と認証設定
- 専用リポジトリ `yuuta-suwa/life-stage-common-core` へ履歴ごと移設（発注者判断で public）。
- Vercel 検証環境 `https://life-stage-common-core.vercel.app`（東京 hnd1、main 自動デプロイ）を作成。
- Supabase Auth：Site URL・Redirect URLs を設定、メール認証を無効化（管理API経由）。Google 有効・TOTP 有効を確認。
- 自動検証：未ログイン時の保護（ページ→/login、API→401）、ログイン→Supabase 認可（PKCE）→Google ログイン画面（エラーなし）を iPhone/iPad/PC プロファイルで確認。横はみ出しなし。
- 修正：セッション Cookie に Secure 属性が付いていなかった（@supabase/ssr の既定）→ 本番で Secure を付与。
- 未実施：実 Google アカウントでのログイン・MFA 登録・実機確認（docs/STG_VERIFICATION.md の手順で発注者・テスト担当者が実施）。

## 2026-11-18（3）｜STEP 01 承認後の開発（案C）

### 実装済み
- 新規 Supabase 開発プロジェクト（東京・Free・$0）を作成し、migration 9本を適用。実 Supabase で権限の静的検査と主要受入シナリオ（ロールバック方式）を実施し合格。
- LEI APP HUB の設計パターンを確認して取り込み（既定権限の取り消し、旧既定再現テスト、配布物の秘密鍵検査）。不採用2件（自動 profile 作成・メール一致のみの自動有効化）。
- アプリ登録マスター方式（公開段階・アプリ固有ロール・スナップショット種別・連携経路）。管理画面：SETTINGS で公開段階の変更、USERS 詳細でアプリ固有ロールの付与・取消。
- 履歴付き切り出しブランチ（ローカル `life-stage-core-export`）を作成。専用 private リポジトリ作成後に push する。

### テスト結果
- 自動テスト 97件 全件合格（DB 61、Unit 36）、lint・型・ビルド・配布物検査 合格。
- 実 Supabase：RLS 無効0、anon 権限0、authenticated 書込0、Advisors ERROR 0（WARN 1種は受容）。AT01/02/05/07/08/09/11/17 と MFA 必須を実 auth スキーマで確認。
- 検出・修正：関数の PUBLIC 実行権限がスキーマ単位では取り消せない問題（D-24）。

### 未実装・未実施
- 専用 private リポジトリへの移設（リポジトリ作成待ち）、Vercel STG（リポジトリ待ち）。
- Google OAuth・Auth の URL 設定（発注者側の操作）。
- 実環境の画面テスト（L4）、5名試験運用（L5）。
- 旧「LIFE STAGE Apps」の再開・バックアップ（承認待ち）。

### 問題点
- 作業ブランチへの push のたびに、既存アプリ event-management-system のプレビュービルドが失敗する（本番は無影響）。専用リポジトリ移設後は作業ブランチを使わない。

### 次の作業
専用リポジトリへの push → Vercel STG 作成・環境変数設定 → Google OAuth 設定 → 初期 Super Admin 作成 → 画面での AT01〜AT20 → 5名試験運用。

### 発注者確認事項
docs/TODO.md の R-02、R-05〜R-08、Q-02〜Q-08、Q-11、Q-12、Q-15、Q-16。

## 2026-11-18（2）｜Phase 0 追加調査
- 調査①〜⑤と3案比較を docs/ENVIRONMENT_AUDIT.md に記録（読み取りのみ。既存DB・既存アプリは無変更）。
- 推奨：案C（新規構築・実装済みの共通基盤を継続）＋ LEI APP HUB の設計パターンを取り込む。実装は承認後（ENVIRONMENT_AUDIT §8）。
- 発見：作業ブランチの分岐元が main より56コミット古く、push により既存アプリのプレビューデプロイが ERROR（本番は影響なし）→ 専用リポジトリへの移設で解消予定。
- 発見：「LIFE STAGE Apps」は Free プランの自動休止。復旧期限は休止から90日（期限日はダッシュボードで要確認）。

## 2026-11-18｜Phase 0〜5（ローカル検証まで）

### 実装済み
- **Phase 0**：GitHub / Supabase / Vercel / 既存 LIFE STAGE 実装の読み取り調査（docs/ENVIRONMENT_AUDIT.md）。既存アプリ・データは無変更。
- **Phase 1**：共通DB 16テーブル、制約・インデックス、全テーブル RLS、判定関数、監査ログ不変性、非公開 Storage ポリシー（migration 7本）。
- **Phase 2**：Google OAuth（PKCE）、単回招待（256bit・ハッシュ保存・72時間・取消・再発行）、認証済みメール照合、行ロックによる原子的な受諾＋権限付与、総当たり対策。
- **Phase 3**：APP01/02/03 個別権限、Super Admin / Admin（担当範囲）/ Mentor / User、停止・再開・剥奪、ロール管理、MFA(aal2)必須、権限昇格防止、削除手続き（二段階）。
- **Phase 4**：管理画面8画面（DASHBOARD, USERS(+詳細), INVITATIONS, PERMISSIONS, ASSIGNMENTS, TRANSFERS, AUDIT LOGS, SETTINGS）＋ MFA 画面、利用者向け（ログイン、招待受諾、状態、アカウント、アプリ入口ゲート）。
- **連携 API（契約検証）**：APP01→02、APP02→03、冪等キー、再試行、本人確認、変更時再確認、60セル検証。
- **Phase 5**：自動テスト84件（実DB 48件＋単体 36件）全件合格、lint/型/ビルド成功、未認証スモークテスト合格。

### テスト結果
docs/TEST_PLAN.md 参照。84/84 合格。テスト中に共有の復活不具合を1件検出し修正（D-14）。

### 未実装・未検証
- Supabase 実環境・実 Google アカウントでの動作（STG 未作成のため）。
- ログイン後の管理画面・MFA 画面の実描画確認。
- Phase 6 の5名試験運用。
- 招待メール自動送信、APP固有テーブル、各APP本体接続（対象外または承認待ち）。

### 問題点
- 共通基盤が public リポジトリ内にある（秘密情報は含まないが、仕様は非公開）。
- Supabase ローカルスタックがネットワーク制限で起動できず、Auth/Storage は互換シムでの検証。

### 次の作業
1. R-01〜R-06 の承認・提供を受けて STG（Supabase＋Vercel）を構築。
2. STG で AT01〜AT20 の手動テスト、UI 実機確認・修正。
3. 5名試験運用（Phase 6）と証跡保存。

### 発注者確認事項
docs/TODO.md の R-01〜R-07、Q-01〜Q-12。

### 完成判定
**未完成**。完成条件のうち「Googleログインの正常動作」「管理画面から主要操作が完結（実環境）」「試験運用」が未検証。自動テストで検証可能な範囲（DB・API の権限制御）は全件合格。


## (16) ログイン画面 Pattern 04「THE STORY OF MY LIFE」（2026-12-03）
- 開いた本から未来が立ち上がるログイン画面と Login 後の演出（約 4.8 秒）に刷新。文字・ボタン・光・粒子は HTML/SVG/Canvas で描画し、背景は AVIF/WebP の 2 解像度を縦横別の構図で配信。HOME 上部も同じ絵に統一。
- 大画面での拡大率を約半分に（MacBook 6.5→2.9 倍）。完全解消には高解像度の元絵が必要（docs/v5/LOGIN_P04.md §6）。実機確認は未実施。

## (17) OPENING を発注者提供の映像に差し替え（2026-12-04・本番未反映）
- 提供動画 2 本（本が開く → 本の中の世界 → 未来の街／続き：LIFE STAGE APP・LET'S START）を 0.17 秒のフェードでつないだ 7.5 秒・1920×1440・24fps・無音の映像（`public/v6/opening.mp4` 7.7MB、予備 `opening.webm` 5.0MB、1 コマ目 `poster.webp`）。
- 待機画面は映像の 1 コマ目。絵に描かれた Login の位置に本物のボタン（透明）を重ねる。未ログインは Login を押す場面（0〜0.7 秒）を再生して Google 認証へ、戻った HOME で 0.7 秒から最後まで再生して HOME。ログイン済みは最初から最後まで。スキップ・演出オフ・映像の読み込み失敗時の HTML 表示は従来どおり。
- 発注者の指示「そのまま使う」により、映像内の手・方位磁針・焼き込み文字、1920×1440（iPad・Mac では拡大表示）を許容。
- 検証：lint・typecheck・test 205・build・E2E v4 17/17。実機（iPad / iPhone / Mac の Safari）は未検証。
- 追記（同日）：待機画面を発注者提供の**正式なログイン画面**（`public/v6/login.webp`／`login.jpg`、1678×937）に変更。映像の 1 コマ目に写っていた手を待機中に出さない。Login を押して映像が動き出したら（`playing`）、ログイン画面を 0.42 秒で溶かして映像へ。横長は画面を覆い、縦長は副題が切れない大きさまで縮め、余白は絵の上端・下端の色でつなぐ。画像も映像も読めないときは HTML の文字とボタン。副題（読み上げ用）を「あなたのための人生創造&人生経営プログラム」に変更。`poster.webp` は削除。検証：lint・typecheck・test 205・build・E2E v4 17/17。実機は未検証。

## (18) HOME を発注者のホーム画面デザイン案に変更（2026-12-04・本番未反映）
- 構成：空と未来の街の帯の上に「LIFE STAGE PROGRAM／あなたのための人生創造&人生経営プログラム」、右上に HOME・MY PAGE の札、4 つのアプリカード（絵・コード・英名・和名・説明・状態・→）、MORE APPS（自己価値最大化・人生経理＋未来家計簿・優先順位管理・目標達成20工程）、MY PAGE の大きな札、大理石の床。
- 絵はデザイン案から文字のない部分を切り出したもの（`public/v8/*.webp`、合計約 230KB。元が 1448×1086 のため、PC の高精細画面では少し柔らかく見える）。文字はすべて HTML。
- 「優先順位管理」「目標達成20工程」はアプリ登録が無いため「準備中」（押せない）表示。登録済みで一覧にないアプリも漏らさず表示する。
- 状態表示は従来どおり実データ（例：1/15 QUEST・完了・外部サイト・権限なし・未開始）。「続きから」は小さな帯で表示。
- 設定（プロフィール・連携用ID・同意・共有の管理・データの出力と削除）は新しい MY PAGE（`/account/mypage`）へ移設。ヘッダーのメニュー・APP01／APP00 の案内・保存後の戻り先を変更。
- 検証：lint・typecheck・test 212・build、E2E home 4/4（新規）・v4 17/17・v21 13/13・app-links 4/4・app03-integration 7/7・self-value 14/14・app00 16/16・app01 34/34。実機は未検証。

## (19) APP01｜THE CATHEDRAL OF MY LIFE 人生設計の大聖堂 Ver.1.0（2026-12-05・本番未反映）
- ブランチ `feature/app01-cathedral-progress`。HOME（修了前・修了後）、STAGE 一覧、建築の軌跡（新規ページ）、STAGE CLEAR 建築演出、100% 完成演出を実装。詳細は `docs/APP01_CATHEDRAL.md`。
- DB 変更なし（既存の初回確定日時を読むだけ）。既存の回答・XP・初回確定日時・共有・APP02 導線は変更なし（E2E で確認）。
- 素材は参考画像からの切り出しの仮素材（低解像度）。高精細 11 枚が必要（プロンプト付き一覧を docs に記載）。
- 検証：lint・typecheck・build 合格、`pnpm test` 231/231（DB テスト含む）、大聖堂 E2E 12/12、既存 E2E 回帰（app01-visual 11・app00 16・app01 34・app01-v2 11・v21 13・home 4・app02 19・app-links 4）すべて合格。実機・録画は未検証。
- 検証環境：Vercel プレビュー（ブランチ）`life-stage-common-core-git-feature-app01-cathed-b53304-gmpdcasp.vercel.app`（本番と同じ Supabase に接続）。

## (20) ログイン演出：iPhone 縦で左右が切れる問題の修正（2026-12-05）
- スマホ縦（縦長かつ幅 640px 以下）では、映像（4:3）と待機中のログイン画面を画面幅に収めて全体を表示（縮小表示）。上下はグラデーションでなじませる。Login ボタンは幅 120px 以上を保つ。
- iPad・PC の表示は変更なし。E2E v4（17/17・スマホ縦で左右が切れないことを追加確認）・v21 合格。実機は未検証。

## (21) 人生設計の大聖堂 → 発注者提供の「MY LIFE BLUEPRINT」画像へ変更（2026-12-05）
- 11 枚（0〜100%）を WebP（1672×941 と 960 版）に変換して差し替え。10%・40% は 3:2 → 16:9 に上下を少し切り落とし。
- 見出しを「BLUEPRINT OF MY LIFE｜人生設計図」、各段階の説明・代替テキストを本の世界に合わせて変更。HOME は画像を大きく（PC は横幅いっぱい・数値は下に 2 列）。演出の画像は 16:9 で画面内に収まるよう調整。
- 進捗の計算・データは変更なし。検証：lint・typecheck・`pnpm test` 231/231、E2E app01-cathedral 12/12・app01-visual 11・app01 34・app01-v2 11・v4 17 合格。実機は未検証。

## (22) HOME の APP02 を DISCOVERY に入れ替え・旧 APP02 の記録を DISCOVERY に表示（2026-12-06・D-116／D-117）
- HOME の APP02 枠：DISCOVERY（本人の現在の世界の画像・進捗・続きのクエスト）。DISCOVERY 未付与の利用者には「APP02 準備中」だけを表示（名称・説明は出さない）。
- 旧 APP02「成長戦略」：HOME・JOURNEY・続きから外した。データ・URL（/apps/APP02）・権限・アプリ登録は変更なし（戻し方は D-116）。
- APP01 の NEXT STAGE と修了画面の案内先を DISCOVERY に変更。旧 APP02 への引き継ぎ欄は旧 APP02 の権限がある人にだけ残す。
- 旧 APP02 で本人が書いた記述（実現したい理由・セールス力の意味・各能力と願望の関係・まとめ）を、DISCOVERY の引き継ぎ確認画面と BOOK 第 5 章に「参考・原文のまま」で表示（migration 20261206000400：読み取り専用の関数の追加と `discovery_profile_of` の再定義。旧データは変更しない）。
- 検証：lint・typecheck・`pnpm test` 30 ファイル 285 件（DB テスト含む）・build 合格。E2E discovery-quests 25/25（HOME の入れ替え・旧 APP02 の URL 維持・未付与者の非表示を追加）、discovery-progress 20/20、app01-v2 11/11、app01-cathedral 12/12。
- 本番：migration を適用。`app02_steps` 16 行の md5 が適用前後で一致。旧 APP02 の記録がある 3 名で出力のキーだけ確認（本文は見ていない）。関数は authenticated・anon から実行不可。バックアップ 58 表との照合で既存行の変更・削除なし（差分は追加行、ログイン日時、発注者の管理画面での付与操作 07:38–07:39）。
- DECISIONS D-113 にあった非公開の後続フェーズ名を削除（以前のコミット 7830ab0 に含まれていたもの。履歴の書き換えは未実施・判断待ち）。
- 未検証：本番での本人ログイン後の画面、実機。

