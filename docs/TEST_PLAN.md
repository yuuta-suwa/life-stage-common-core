# TEST PLAN｜テスト計画と結果

## 1. 実行方法
```bash
pnpm install
pnpm db:local:start     # ローカル PostgreSQL（Supabase 互換シム＋全マイグレーション）
pnpm test               # unit（Supabase モック）＋ db（実DB・RLS）
pnpm lint && pnpm typecheck && pnpm build && pnpm check:bundle
```
実 Supabase での検証：`supabase/verify/rollback_acceptance_check.sql` を SQL Editor で実行（全件ロールバック）。

## 2. 検証環境の区分
| 区分 | 内容 | 状態 |
|---|---|---|
| L1 ローカル実DB | PostgreSQL 16 ＋ Supabase Auth/Storage 互換シム。**Supabase 旧既定（public の新規テーブル・関数を anon/authenticated へ自動 GRANT）を再現**した上で migration を適用 | ✅ 実施 |
| L2 単体 | アクセス判定、API の認可・CSRF（Supabase モック）、連携契約、共通ライブラリ | ✅ 実施 |
| L3 実 Supabase（DB） | 開発プロジェクト（東京）に migration 9本を適用。権限・RLS の静的検査＋主要シナリオを**1トランザクションで実行し全件ロールバック** | ✅ 実施 |
| L4 実 Supabase ＋ 実 Google ＋ Vercel（画面） | 招待リンク→Google ログイン→受諾、管理画面・MFA の実操作 | 🟡 一部実施：Super Admin の招待受諾・Google ログイン・TOTP 登録（aal2）を確認。他の項目は保留（docs/STG_VERIFICATION.md） |
| L5 試験運用（5名） | TEST_PLAN §6 | ❌ 未実施（L4 の後） |

## 3. 自動テスト結果（2026-11-18）
| 区分 | ファイル | 件数 | 結果 |
|---|---|---:|---|
| DB 招待・認証 | tests/db/invitations.test.ts | 14 | 合格 |
| DB 権限・停止・昇格・監査 | tests/db/access.test.ts | 20 | 合格 |
| DB 連携・共有・出力・削除 | tests/db/transfers.test.ts | 12 | 合格 |
| DB アプリ登録マスター・既定権限 | tests/db/registry.test.ts | 13 | 合格 |
| DB バックアップ復元 | tests/db/backup.test.ts | 2 | 合格 |
| Unit アクセス判定 | tests/unit/access-policy.test.ts | 9 | 合格 |
| Unit API 認可・CSRF | tests/unit/api-routes.test.ts | 9 | 合格 |
| Unit 共通ライブラリ | tests/unit/lib.test.ts | 14 | 合格 |
| Unit 連携契約 | tests/unit/transfer-contract.test.ts | 4 | 合格 |
| DB APP01 | tests/db/app01.test.ts | 9 | 合格 |
| Unit APP01 ロジック | tests/unit/app01-logic.test.ts | 12 | 合格 |
| **合計** | | **118** | **全件合格** |

そのほか：ESLint 0件、TypeScript 0エラー、`next build` 成功、`check:bundle`（配布物に秘密鍵・service_role・ソースマップなし）合格、未認証スモークテスト合格（保護ページ→/login、保護API→401、セキュリティヘッダー）、既存イベント管理アプリへの影響なし（lint/tsc/テスト45件）。

テスト中に検出・修正した不具合
1. 担当解除後に同じ担当者を再割当すると、解除前の共有が閲覧可能に戻る → 担当解除で共有を自動撤回（D-14）。
2. スキーマ単位の既定権限では関数の PUBLIC 実行権限が取り消せず、新規関数が匿名でも実行可能になる → 全体既定で取り消し（D-24）。

## 4. 実 Supabase（開発プロジェクト・東京）での検証結果
### 4-1. 静的検査（適用後）
| 項目 | 結果 |
|---|---|
| public テーブル数 / RLS 無効テーブル | 20 / **0** |
| anon のテーブル・シーケンス権限 | **0** |
| authenticated の INSERT/UPDATE/DELETE/TRUNCATE 権限 | **0**（profiles.display_name の列 UPDATE のみ） |
| anon が実行できる public/private 関数 | **0** |
| 初期 Super Admin 作成関数を authenticated が実行 | **不可** |
| Storage `user-files` | 非公開 |
| アプリ登録 | APP01〜03＝active、LIFE_ACCOUNTING＝planned |
| Supabase Security Advisors | ERROR 0件。WARN 1種（0029：SECURITY DEFINER 関数を authenticated が実行可能・29件）は設計上の意図として受容（D-29） |

### 4-2. ロールバック方式の受入シナリオ（実 auth スキーマ使用）
| 検証 | 結果 |
|---|---|
| 初期 Super Admin の受諾 | ACCEPTED |
| AT02 招待受諾 / 同じリンクの再使用 | ACCEPTED / INVITATION_USED |
| AT05 APP01 のみ付与 | APP01=true、APP02=false |
| AT11 user_metadata に `role=super_admin` を入れても | roles=[]（無視） |
| AT11 一般利用者の管理RPC / テーブル直接書き込み | FORBIDDEN / 42501（権限なし） |
| AT01 未招待の Google ユーザー | status=not_invited、見えるプロフィール0件、他人のリンクは使用不可 |
| AT07 他人のスナップショット / Super Admin による個人データ閲覧 | 0件 / 0件 |
| 管理操作の MFA（aal1） | MFA_REQUIRED |
| AT08 停止 | セッション0件に失効、status=suspended、APP01=false、見えるデータ0件 |
| AT09 再開 | APP01=true、データ保持（1件） |
| AT17 監査ログの改ざん | AUDIT_LOG_IMMUTABLE |
| 実行後の残存データ | auth.users=0、profiles=0、invitations=0、audit_logs=0 |

## 5. 受入テスト AT01〜AT20 の状況
「自動」＝L1/L2 で合格、「実DB」＝L3 で合格、「画面（STG）」＝L4 で実施予定。

| AT | 内容 | 自動 | 実DB | 画面（STG） |
|---|---|:-:|:-:|:-:|
| AT01 | 未招待拒否 | ✅ | ✅ | 未 |
| AT02 | 招待本人登録 | ✅ | ✅ | ✅（Super Admin で確認。一般利用者は保留） |
| AT03 | 期限切れ拒否 | ✅ | — | 未 |
| AT04 | 取消拒否 | ✅ | — | 未 |
| AT05 | APP別権限 | ✅ | ✅ | 未 |
| AT06 | 直URL拒否 | ✅（API・スモーク） | — | 未 |
| AT07 | 他人データ拒否 | ✅ | ✅ | 未 |
| AT08 | 停止後拒否 | ✅ | ✅ | 未 |
| AT09 | 再開 | ✅ | ✅ | 未 |
| AT10 | 担当範囲外拒否 | ✅ | — | 未 |
| AT11 | 権限昇格拒否 | ✅ | ✅ | 未 |
| AT12 | APP01→02（契約検証・モック） | ✅ | — | 未 |
| AT13 | APP02→03（契約検証・モック） | ✅ | — | 未 |
| AT14 | 二重転送防止 | ✅ | — | 未 |
| AT15 | 再試行時データ保持 | ✅ | — | 未 |
| AT16 | 本人共有・撤回 | ✅ | — | 未 |
| AT17 | 監査ログ | ✅ | ✅ | 未 |
| AT18 | 本人出力 | ✅ | — | 未 |
| AT19 | 削除方針 | ✅ | — | 未 |
| AT20 | バックアップ復元 | ✅（ローカル） | — | 未（STG で backup.sh） |

**判定：自動テストは20件すべて合格。実環境の画面テスト（L4）と試験運用（L5）は未実施のため、受入は未完了。**

## 6. 試験運用（Phase 6）シナリオ：テスト利用者5名
| 役 | 人数 | アカウント |
|---|---|---|
| Super Admin | 1 | 発注者指定 |
| Admin | 1 | テスト用 |
| Mentor | 1 | テスト用 |
| User | 2 | テスト用（A：APP01のみ、B：APP01＋APP02） |

手順（各項目の結果・日時・実施者を記録）
1. Super Admin を bootstrap SQL で作成→受諾→MFA 登録。
2. Super Admin が Admin・Mentor をロール付き招待、User A/B を招待（A は Admin の担当範囲へ）。
3. 招待されていない Google アカウントでログイン→拒否（AT01）。User A のリンクを B のアカウントで開く→EMAIL_MISMATCH。
4. 各自受諾→自分のアプリだけ表示（AT02/05）。/apps/APP03 直入力→403（AT06）。
5. User B が `/api/snapshots` で APP01 スナップショット登録→APP02 へ転送→二重送信（AT12/14）。
6. User A：APP02 権限なしで転送→失敗→Admin が APP02 付与→再試行成功（AT15）。
7. Super Admin が Mentor を User B に担当設定→B が共有→Mentor が閲覧→撤回→閲覧不可（AT16）。
8. Admin が担当外の User B を操作できないこと（AT10）。
9. Admin が User A を停止→A のログイン中画面で次の操作が拒否→再開（AT08/09）。
10. User A のアプリ権限削除→即時 403。
11. User B が削除申請→Super Admin がメール再入力で確定→B は /status（AT19）→取消。
12. AUDIT LOGS で 2〜11 の全操作が記録されていることを確認（AT17）。User B のデータ出力（AT18）。
13. 期限1時間の招待を発行→期限後に開く（AT03）。招待を取消→開く（AT04）。
14. `scripts/backup.sh backup`→`verify`（AT20）。
15. iPad（横・縦）・PC・スマホで各画面の表示崩れがないこと。

## 6-2. APP01 試験公開前検証（2026-11-19）
- ブラウザ E2E（`tests/e2e/app01.e2e.mjs`、ローカル Supabase 実スタック）：32/32 合格。
- 実 Supabase ロールバック検証（`supabase/verify/app01_general_user_check.sql`）：20/20 合格。
- 項目一覧と実行方法：docs/APP01_TEST_CHECKLIST.md。判定：docs/TRIAL_READINESS.md。
- AT20 バックアップ：`backup.sh` の復元手順をローカルで再検証し、空の DB への復元失敗を修正（BACKUP_RUNBOOK §9）。

## 7. 合格基準
AT01〜AT20 の自動・実DB・画面とも全件合格、Critical/High の権限不備 0 件、管理者操作マニュアルと引き継ぎ資料が完成していること。

## 8. APP00 SELF DISCOVERY（2026-12-01）
結果は `docs/app00/TEST_RESULTS.md`。実行：単体・DB は `pnpm test`、E2E は `node tests/e2e/app00.e2e.mjs`（ローカル Supabase 実スタック＋本番ビルドを localhost:3100 で起動）。

## APP03 初回接続（2026-12-04）
- `tests/unit/app03-link.test.ts`：state/hintの境界・固定戻り先2件。
- `tests/unit/api-routes.test.ts`：新規APIの未認証/権限なし/別Origin/不正入力/注入したsub無視/非キャッシュ2件。
- `tests/db/app03-link.test.ts`：DBとNode HMACの一致、本人ID/aud/5分期限、匿名/アプリ権限なし/停止、失効/範囲不足/衝突hint拒否3件。
- 全試験212件成功（24ファイル）。ローカルPG17、rootless公式Debianバイナリで実行。SQLの512文字量指定がPostgreSQL正規表現の量指定上限に抵触する点と監査actionのハイフン制限を検出し修正済み。
- 通常ビルドはGoogle Fonts接続エラー。フォントmock+webpackでビルド確認し、本番の実フォント確認は別途。
- 本番認証後往復、スマホ実機、別ブラウザCookie拒否は未検証。

## APP00 ビジュアル Ver.2.1／APP01 STAGE 順路・MY LIFE BOOK（2026-12-05）
- `tests/e2e/app00.e2e.mjs`（追加の確認）：HOME の実写キービジュアル・5 CHAPTER の写真カード・SVG 風景なし、QUEST01 HOOK のキービジュアルと固有背景（q01）、QUEST CLEAR の固有の一文と写真、VICTORY の実写背景（JOURNEY）、15 QUEST で背景写真 15 種（使い回しなし）、BOOK の革装表紙と章扉の写真。GRAND FINALE は 7 秒に合わせて待ち時間を短縮。
- `tests/e2e/app01-visual.e2e.mjs`（追加の確認）：STAGE 順路の実写空撮・確定 9 地点・確定区間の道の点灯、MY LIFE BOOK の革装表紙と成果物 9 冊の写真表紙、成果物ページの革装見出し、5 端末幅（BOOK 一覧・家計簿を追加）で横はみ出しなし、順路のスクリーンショット。
- 回帰：app01・app01-v2・v21・home・app02・app-links。
- 未検証：実機、PNG 保存の実端末での動作（ブラウザ内の処理は E2E 外）、画面録画、4096px 素材。

## APP01 ビジュアル Ver.2.1（2026-12-04）
- `tests/e2e/app01-visual.e2e.mjs`：HOME の写真ヒーロー（文字は HTML）と写真ロードマップ 10 件、SVG 地図なし。各 LEVEL のキービジュアル 10 種（重複なし・読み込み成功・LEVEL 番号が HTML）。ステージ別セクション（L01 8・L02 6・L05 4・L06 2・L07 6・L08 5）。L09・L10 は本人画像が無ければ「未作成」で見本を出さない。STAGE 管理のカード写真。成果物の表紙（象徴写真の注記）。閲覧で回答・状態・初回クリア日が変わらない。5 端末幅で横はみ出しなし。
- 回帰：app01・app01-v2・v21・home・app00・app02・app-links。
- 未検証：実機、低速回線での読み込み体感、画面録画。

## APP01／APP00 Ver.2.0（2026-12-04）
- `tests/db/app01.test.ts`：依存関係による要確認（L01→3 のみ等）、管理モードの再確定で他を要確認にしない・初回クリア日不変、ビジョン作業の本人限定・APP01 権限なし拒否・不正 ID 拒否・直接 INSERT 拒否。
- `tests/unit/app01-v2.test.ts`：願望抽出・画像の紐づけ・指示文（空欄の省略・人物なし・写真ルール）・カード状態。
- `tests/e2e/app01.e2e.mjs`（34）：Ver.2.0 の挙動に合わせ再編集・修了後編集の手順を更新。
- `tests/e2e/app01-v2.e2e.mjs`（11）：願望選択、入力支援→指示文→コピー→移動後も保持、画像登録（LEVEL03 確定維持・他ステージ影響なし・不正画像拒否）、願望名変更後の紐づけ、MY FUTURE、演出のスキップ・視差軽減、最終メッセージ＋APP02 案内（権限なし時は案内のみ・自動引き継ぎなし）、修了後 HOME・STAGE 管理、願望未登録、5 端末幅で横はみ出しなし。
- 未検証：実機、実 ChatGPT での生成と登録、利用者試用。

## APP01 人生設計の大聖堂 Ver.1.0（2026-12-05）
- 単体：`tests/unit/app01-cathedral.test.ts`（進捗率・XP・下書き除外・修了後再編集で 100% 維持・重複除外・素材の存在）
- E2E：`tests/e2e/app01-cathedral.e2e.mjs`
  - T01・T02 0〜100% の 11 段階で HOME の進捗率・XP・画像が DB と一致、引き伸ばし・切り取りなし、次段階の先読み
  - T04 表示・再読み込みで記録・XP が変わらない
  - T05 STAGE CLEAR 建築演出（前→新段階・スキップ）／T06・T07 100% 完成演出と既存の修了導線
  - T08 修了後の再編集で 100% 維持・XP 不変／T09 建築の軌跡（11 段階・達成/未達成・クリア日・発見）と STAGE 一覧
  - T10 演出 OFF／T11 視差効果軽減／T12〜T14 5 画面幅で横はみ出しなし・演出の配置／T15 画像欠落時も文字と操作が表示／T16 APP02 導線
- 未検証：実機・録画・高精細素材・本番データ

## APP02 DISCOVERY｜QUEST PROGRESS Ver.1.0（2026-12-05）
- DB：`tests/db/discovery-progress.test.ts`（10）未付与者の一覧非表示・名称非返却／未付与者の全 RPC 拒否／利用者による完了記録・表への書き込み拒否／他人の記録不可視／権限の取り消しと再付与で進捗保持／1 工程 10%・二重加算なし／順序・範囲外の拒否／10 工程前の修了拒否・修了は一度だけ／最後に見た完了数／修了前の閲覧記録なし
- 単体：`tests/unit/discovery-progress.test.ts`（7）表示段階・修了前 90%・画像の配信許可・演出の要否・入力検証
- E2E：`tests/e2e/discovery-progress.e2e.mjs`（20）
  - Q01 素材 11 枚＋縮小版・4:3／Q19・Q20 未付与者：HOME に名称なし・直打ち 403・画像不可・未ログイン不可
  - Q02・Q16 0% 表示と「学習を始める」／閲覧・再読み込みで進捗が増えない
  - Q03・Q04・Q06 0〜90% の各段階で画像・進捗率・記録が一致、QUEST CLEAR 演出は一度だけ
  - Q05 二重加算・順序飛ばし／Q07・Q08 別端末で同じ進捗・演出の再表示なし／画像配信の制限
  - Q09 修了前は COMPLETE なし／Q10・Q22 本人の修了操作→100% 演出（約 8 秒）→記念カード／Q11 自動再生なし・再生・スキップ
  - Q18・Q22 到達の記録（到達済みのみ）／Q23 取得は現在＋次の 1 枚／Q17 画像失敗時の文字表示／視差軽減／Q15 5 画面幅
  - 権限の取り消し直後の拒否と記録保持／Q21 既存アプリのデータ不変
  - 実行時に `E2E_HIDDEN_TERMS`（未公開フェーズ名、カンマ区切り）を渡すと非表示の検査を行う（公開リポジトリには書かない）
- 目視：Q12（世界観の一貫性）・Q13（人物なし）・Q14（画像内の進捗率・タイトル）は提供画像の目視確認
- 未検証：Q24 実機、本番環境、各クエスト画面（未実装）

## APP02 DISCOVERY｜教育クエスト本体（2026-12-05 (20)）
- DB：`tests/db/discovery-quests.test.ts`（13）教材の表は直接読めない／教材登録は最上位管理者＋MFA のみ・同じ版の改ざん拒否／未付与者の拒否／未解放クエストの教材取得拒否／不正値の拒否・表への直接書き込み拒否・CONFLICT・履歴・取り消し／他人の回答不可視／閲覧・未回答では完了しない・保留は許可項目のみ／順序・同時完了で 1 回だけ／BOOK 必須・C07 欠落で修了不可（進捗は減らない）／低評価でも完了／BOOK の版は上書きしない／画像ストレージ RLS（開始時 0・10 のみ・修了前 100 不可・未付与者不可・書き込み不可）／引き継ぎは本人の確定分のみ
- 単体：`tests/unit/discovery-content.test.ts`（13）回答状態・保留・画面の達成数・診断・能力マップ・重点候補（低い能力を押し付けない）・70 マス・レーダー・条件ラベル・BOOK 10 章・外部 AI 依頼文（sensitive 除外）
- E2E：`tests/e2e/discovery-quests.e2e.mjs`（24）画面操作だけで Q01〜Q10 → 正式修了
  - 未付与者 403・RPC 拒否／閲覧だけでは完了しない／未解放クエストは URL・RPC とも不可
  - Q01 引き継ぎ表示・自動保存・再開／保存失敗（通信断）→入力保持→再試行／端末間の競合は上書きしない
  - Q01〜Q10 の各クリア後に画像段階・進捗率・記録が一致、修了前は 100% 画像を取得できない
  - Q02 低評価・判断できない、Q02 の回答で Q05 が満たされない／Q04 依頼文（本人記録のみ・sensitive 除外）・AI 不同意でも完了／Q05 保留のグラフ表示／Q06 未経験・維持／Q07 開始年・70 マス保存／Q09 保留・「もう少し考えたい」
  - Q10 BOOK 未確認では完了不可 → 生成・10 章・図表・70 マス・PDF（ヘッドレス印刷）・保存・再生成で版を保持
  - 10/10 で 90% のまま → D23 で 13 条件 → 本人の確定で 100% COMPLETE／修了後の修正で進捗不変
  - 他人の回答・BOOK 不可視（画面・RPC・表）／教材読込失敗の表示／レスポンシブ（PC・iPad 横・iPhone：横はみ出し・入力 16px・ボタン）／権限取り消し直後の拒否と記録保持／既存アプリのデータ不変
- 実行：`/tmp` 側の実行スクリプトで DB 初期化 → 非公開の教材パック登録 → 画像登録 → E2E（教材と画像はリポジトリ外）
- 結果（2026-12-05）：lint・typecheck・`pnpm test` 274（単体＋DB）・build 合格。E2E discovery-quests 24/24、discovery-progress 20/20、回帰 home 4・app-links 4・admins 6・app00 16・app01 34・app01-v2 11・app01-cathedral 12・app02 19・app02-phase2 13（すべて合格）
- 未検証：実機（iPhone・iPad・Mac）、本番環境

## APP02 DISCOVERY｜最終品質検証（2026-12-06・対象コミット abd60ad）
上の「教育クエスト本体」の結果（2026-12-05）とは別の実行。`.next` を削除して abd60ad の作業ツリーから本番ビルドし直し、ローカル Supabase（DB 初期化 → 非公開の教材パック・画像の登録）で実行。実行時刻 2026-12-06T00:03:51Z〜00:16:32Z。
- lint 0 件・typecheck 合格・`pnpm test` 274/274（単体＋DB）・build 合格
- E2E（画面操作）：discovery-quests 24/24、discovery-progress 20/20
- 既存アプリの回帰：home 4/4・app-links 4/4・admins 6/6・app00 16/16・app01 34/34・app01-v2 11/11・app01-cathedral 12/12・app02 19/19・app02-phase2 13/13
- 混入検査（公開される配信物）：
  - `pnpm check:bundle`：`.next/static` 325 ファイルに秘密鍵・service_role・ソースマップなし
  - 追加の機械検査（`.next/static`＋`public` 548 ファイル）：secret key・service_role・JWT・秘密鍵・DB 接続文字列・メールアドレス・テスト用アカウント・未公開フェーズの名称・進捗画像はすべて 0 件。原典の行（20 文字以上）との一致は既存の製品名 1 種のみ（APP01 由来・教材本文ではない）
  - サーバー出力（`.next/server`）：原典の行との一致は画面見出し・製品名の英語表記 5 種のみ（コードに書いた見出し）。教材本文・設問は含まれない（教材は DB から本人の権限で取得）
- 未検証：実機（iPhone・iPad・Mac。手順は `docs/APP02_DISCOVERY_RELEASE.md` §4）、本番環境（未反映）

## APP02 DISCOVERY｜本番反映（2026-12-06・管理者限定の先行利用）
| 項目 | 方法 | 結果 |
|---|---|---|
| 反映前の回帰 | lint・typecheck・vitest（DB テスト含む 30 ファイル 281 件）・build | 合格 |
| 既存データの保全 | 反映前スナップショット（58 表）と反映後の全行比較（EXCEPT・md5） | 既存行の変更・削除 0。追加のみ（apps 1・権限 1・監査ログ 2・Storage 24・バケット 2） |
| 教材・画像の登録 | 登録結果のハッシュ照合・`storage.objects` の件数 | 教材 29 画面／156 設問、画像 22 枚、保管 2 ファイル。SHA-256 一致 |
| 非公開性 | 未ログインで非公開バケット・進捗画像 API・保管庫を直接取得 | すべて拒否（400／401） |
| 権限の範囲 | `app_entitlements`・`has_app_access` を全利用者で集計 | 付与 1 名（諏訪優太）・アクセス可能 1 名 |
| APP01 継承（本番データ） | `discovery_profile_of` の出力を件数・有無で確認 | 10 LEVEL・ビジョン画像 2（願望・時期・本体あり）・目的・願望・家計簿・目標 6 項目 |
| 本番スモーク | 未ログインの主要 URL・ランタイムエラー | 想定どおり・エラー 0 |
| 本番の画面操作（本人ログイン） | — | **未検証**（本人の受講で確認） |
| 実機 | — | **未検証** |

## APP02 DISCOVERY｜HOME の APP02 入れ替え・旧 APP02 の記録（2026-12-06・D-116／D-117）
| 項目 | 方法 | 結果 |
|---|---|---|
| HOME の APP02 枠 | E2E discovery-quests「HOME」：枠の名称・遷移先・世界の画像、旧 APP02 の枠・名称なし、/apps/APP02 は 200 | 合格 |
| 未付与者の非表示 | 同：DISCOVERY 未付与の利用者の HOME に固有の名称・説明がない、「準備中」 | 合格 |
| 旧 APP02 の記録の表示 | E2E D03・D12・BOOK、単体テスト 3 件 | 合格 |
| 他人の記録・直接実行の拒否 | DB テスト：他人の app02_steps は出ない、現在地の根拠は出ない、関数は利用者から実行不可、app02_steps の md5 不変 | 合格 |
| APP01 の案内先 | E2E app01-v2 11/11・app01-cathedral 12/12（DISCOVERY へ遷移、未付与時の表示） | 合格 |
| 本番データの保全 | 適用前後の app02_steps md5、バックアップ 58 表との照合 | 既存行の変更・削除なし |
| 本番の画面（本人ログイン）・実機 | — | **未検証** |

## APP02 EXPANSION v5.3（2026-12-10・ローカル Supabase 実スタック）
| 試験 | 結果 |
|---|---|
| lint・typecheck・build | 合格 |
| 単体＋DB（`pnpm test`） | 287/287（追加：`admin_discovery_overview` の本文非含有・担当外の非表示・一般利用者 FORBIDDEN・aal1 MFA_REQUIRED・不正な日付 INVALID_REQUEST） |
| E2E discovery-quests | 25/25（追加：D04 カード写真 7 枚・価値カード写真 7 枚・AI GUIDE の未接続表示と依頼文に識別情報なし・F01 の A／B 写真 2 枚・70 マスの詳細入力と記入数） |
| E2E discovery-progress | 20/20 |
| 画面サイズ再現（PC 1440・iPad 1194・iPhone 390） | 全 37 画面＋管理画面、111 枚で横はみ出し 0。管理画面の報告文に回答本文なし |
| 実機 | 未検証 |

