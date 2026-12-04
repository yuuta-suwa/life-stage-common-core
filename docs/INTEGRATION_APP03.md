# 2026-12-04 追加：本人による初回接続
管理者の利用者別ID登録に代わり、APP03から「APP01・APP02と接続する」を押し、共通基盤でログイン中の本人を確認して接続する。初回だけ操作し、APP03が両接続元に本人の共通基盤IDを保存する。
`POST /api/integrations/app03/connect` は本人セッション・APP03権限・同一OriginのJSONのみ受け付ける。RPC `issue_app03_link_proof(state,hint)` が現在の本人UUID・state・exp(now+300秒)・aud(APP03固定)をJSON文字列として返す。署名はこの文字列そのもののUTF-8 bytesに対するHMAC-SHA256、鍵はSHA256(機械間トークン)の32bytes、署名は小文字hex。APP03側で文字列を再構成せず検証する。
共通基盤からの戻り先は固定 `https://app03-make-it-real-work.suwayuuta.chatgpt.site/api/integrations/connect/callback`。payloadとsignatureをURLエンコードして渡す。双方ともCache-Control:no-store/Referrer-Policy:no-referrerとし、ログに完全なURL・証明・state・トークンを記録しない。
APP01/APP02の引き継ぎ同意はこれまで通り必要。接続そのものはデータ提供への同意を代行しない。以下は既存連携契約の履歴。

# INTEGRATION｜APP03 MAKE IT REAL との連携

最終更新：2026-11-20。APP03（別サイト・別DB。ソース v1.0.8）に用意済みの接続契約（APP03 `docs/INTEGRATION_CONTRACT.md`）に、共通基盤側を合わせた。**APP03 のプログラム変更は不要**で、設定と本人照合だけで連携できる。

## 1. しくみ
```
本人：APP02 で計画を承認 →「APP03 に引き継ぐ」に同意（APP03 の利用権限が必要）
本人：APP03 で「APP02：計画参照・認定反映」を押す
APP03 サーバー → POST https://life-stage-common-core.vercel.app/api/integrations/app03/app02
                 Authorization: Bearer <APP03_INTEGRATION_TOKEN>
                 {"externalUserId": "<共通基盤の連携用ID>", "certifications": [...]}
共通基盤      → {"records": [ { "id": "app02-growth-plan-<承認版ID>", "kind": "APP02_GROWTH_PLAN", ... } ]}
APP03         → external_imports に保存（参照用。認定にはならない）
```
- 返すのは、本人が APP03 への引き継ぎに同意し成功した**最新の承認済み計画1件**だけ。同意なし・停止中・ID 不一致は区別せず空（`records: []`）。
- record の内容：版・承認日時・開始年〜終了年・モード・目標年度、6能力（集客力・採用力・教育力・育成力・運営力・経営力）×10年の到達目標・目標レベル（APP02 の目標。APP03 の認定 LV とは別軸）・必要な経験・到達判断基準・重点。**セールス力の行は含めない**（APP03 側で設定する。発注者合意 2026-11-20）。
- 送られてくる `certifications`（APP03 の認定）は保存しない（APP02 の承認済み計画を APP03 の実績で上書きしない。APP02 仕様 §21）。
- すべての取得を監査ログ（`integration.fetch`）に記録。1トークンあたり1分60回まで。

## 1-2. APP01 → APP03（人生設計）
- 本人が APP01 の最終画面「APP03 MAKE IT REAL に渡す（任意）」で、渡す内容・渡さない内容を確認して同意（APP03 の利用権限が必要。権限がなければ失敗し、付与後に再試行できる）。
- APP03 の「APP01：理想を参照」→ `POST https://life-stage-common-core.vercel.app/api/integrations/app03/app01`（同じトークン）。
- 返す項目：人生の目的、優先したい願望、目標と期限、優先して身につけたい力（APP03 の能力名）、最初の行動と開始日。
- **返さない項目**：未来家計簿・資産（budget_summary）、ギャップ分析（gap_analysis）、ビジョンボード画像の参照。

## 2. 設定手順
1. **共通基盤（Super Admin・MFA）**：管理画面 SETTINGS →「外部アプリ連携（APP03）」→「APP03 連携トークンを発行」。表示は1回だけ。
2. **APP03（ChatGPT Sites の実行時設定）**に2つ登録（チャット・メール・GitHub には貼らない）：
   - `APP03_APP01_ENDPOINT` = `https://life-stage-common-core.vercel.app/api/integrations/app03/app01`
   - `APP03_APP02_ENDPOINT` = `https://life-stage-common-core.vercel.app/api/integrations/app03/app02`
   - `APP03_INTEGRATION_TOKEN` = 発行したトークン
3. **APP03 の管理画面「外部アカウントの本人照合」**：利用者ごとに 接続元＝APP01 と APP02 のそれぞれについて、照合済み外部ユーザーID＝その人の共通基盤の「連携用ID」（共通基盤のアカウント画面に表示）。
4. 本人が APP02 で計画を承認し「APP03 に引き継ぐ」→ APP03 で「APP02：計画参照・認定反映」。

## 3. 運用
- 漏えいの疑い・担当者交代：SETTINGS の一覧から失効 → 再発行 → APP03 の設定を更新。
- 一覧で最終利用日時を確認できる。

## 4. 検証（2026-11-20）
- DB テスト `tests/db/integration-app03.test.ts`：発行は Super Admin（MFA）のみ、平文を保存しない、同意なし・停止中・ID 不一致は空、不正・失効トークンの拒否、回数制限。
- E2E `tests/e2e/app03-integration.e2e.mjs`：APP03 の同期処理（redirect:'error'・15秒・Bearer・1MB 上限・records 最大100件・id 200文字以内）を再現して 7/7 合格（APP01 エンドポイントと失効を含む）。HTTPS 必須の確認のみローカルでは未再現。
- E2E `tests/e2e/app03-real-worker.e2e.mjs`（`APP03_SRC=<APP03 ソースのフォルダ>` を指定して実行）：APP03 本物の Worker（1.0.9）の同期処理から共通基盤のローカル環境を呼び、APP01・APP02 の取り込み2件・認定0件・再同期で重複なし・家計の非送信、ビルド済み画面での表示（ホームの理想、マップの APP02 目標、マス詳細、表示切替、スマホで横はみ出しなし）を確認して 3/3 合格。APP03 のソースは本リポジトリに含めない。

## 5. APP03 1.0.9（表示側の改修、ZIP で納品）
- ホーム「あなたの理想（APP01）」、マップ各マスに APP02 の目標（段階1〜10＝1〜10年目、目標LV、★重点）、列見出しに西暦、マス詳細に必要な経験・到達判断基準。セールス力の行は「APP03で設定」。
- 連携データは参照表示のみ。認定・解放条件・審査・API・DB は変更なし。APP03 の試験 58/58、clean copy 再ビルド一致（verify_restart PASS）。

- **未実施**：実際の APP03（Sites）からの呼び出し（トークン登録と本人照合が必要）。
