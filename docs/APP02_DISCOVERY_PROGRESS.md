# APP02 DISCOVERY｜QUEST PROGRESS SYSTEM（THE NEW WORLD）Ver.1.0 実装メモ

公開リポジトリ用の資料です（D-95）。教材本文・メンター原典・未公開フェーズの名称や識別子は書きません。原典照合・要件管理台帳は非公開の場所で管理します。

## 1. 概要
- 入口：`/apps/APP02_DISCOVERY`（アプリコード `APP02_DISCOVERY`、lifecycle `trial`）。既存 APP02（`/apps/APP02`）は変更していない。
- 管理者が利用権限（`app_entitlements`）を付与した本人だけが使える。未付与の利用者には、HOME の一覧・名称・画像・URL のいずれでも存在を示さない（`apps.listing = 'granted_only'`、`my_access()` が付与済みの本人にだけ返す）。
- 進捗 ＝ 完了したクエスト数 ÷ 10 × 100。正本はサーバーの完了記録（`discovery_quest_clears`）。

## 2. データ（追加 migration `20261205000200_discovery_progress.sql`）
| 表・関数 | 内容 |
|---|---|
| `apps.listing` | `all`（従来どおり一覧に出す）／`granted_only`（付与済みの本人だけに出す）。既定 `all` で既存アプリは変化なし |
| `discovery_quest_clears` | 利用者 × クエスト番号（1〜10）の完了記録。主キーで二重加算を防ぐ。本人だけ select 可、書き込みは不可 |
| `discovery_progress_state` | 最後に見た完了数（演出の要否）・正式修了日時・修了演出の閲覧日時 |
| `private.discovery_record_quest_clear(uid, quest, basis)` | 完了の記録（内部専用。利用者は呼べない）。権限・前のクエストの完了を確認し、監査ログに残す |
| `discovery_progress()` | 完了数・進捗率・完了一覧・修了日時・閲覧状態（本人のみ） |
| `discovery_mark_progress_seen()` | 最後に見た完了数をサーバーの実数に合わせる |
| `discovery_complete()` | 本人による修了の確定。10 クエスト完了が条件。一度だけ（日時は変わらない） |
| `discovery_mark_completion_seen()` | 修了演出を見た記録（修了後のみ） |

進捗率・画像キーは保存せず、毎回完了記録から計算する（保存値と実データのずれを作らない）。

## 3. 表示
- HOME の並び：タイトル → 進捗ビジュアル（4:3）→ 現在のクエスト → 学習を始める／続きから再開 → 10 クエストの状態 → 到達の記録・BOOK。
- 画像に進捗率が描かれているため、画像の上に数値を重ねない。数値は読み上げ用テキスト・状態表示（`n / 10 QUESTS`）に持つ。
- 10 クエスト完了・修了前は 90% の画像と「修了の確認」を表示し、本人の操作で修了すると 100% COMPLETE になる（画像と数値を一致させる）。
- 画像は `public/` に置かず `assets/app02/discovery/progress/` から権限確認付きのルート `/apps/APP02_DISCOVERY/world/[level]` で配信。許可は「到達済みの段階＋事前読み込み用の次の 1 段階」、100% は正式修了後だけ。それ以外・未付与・未ログインは画像を返さない。
- 事前読み込みは次の 1 枚だけ（11 枚を一括で読まない）。読み込み失敗時は別の段階の画像に差し替えず、進捗率を文字で表示。
- MY DISCOVERY JOURNEY：到達済みの段階だけを新しい順に表示（未到達の世界は予告しない）。

## 4. 演出（2 枚の静止画のクロスフェード＋光。3D ではない）
| 演出 | 構成 | 条件 |
|---|---|---|
| QUEST CLEAR | QUEST CLEAR 0.5 秒 → WORLD TRANSITION 1.3 秒 → NEW POSSIBILITY 0.5 秒 → NEXT QUEST（次のクエスト／HOME） | 完了数 > 最後に見た完了数 |
| 100% COMPLETE | 最終クリア 1 秒 → 90→100% 2 秒 → 100% COMPLETE「自分の可能性を発見しました。」2 秒 → PERSONAL DISCOVERY BOOK 2 秒 → 記念カード 1 秒（計 8 秒） | 正式修了済み・未閲覧 |

- 表示を始めた時点で閲覧を記録するため、再読み込み・再ログイン・別端末で繰り返さない。HOME の「修了演出をもう一度見る」から再生できる（記録は変えない）。
- スキップ可能。OS の「視差効果を減らす」設定では動きを省き、最後の画面だけを表示。

## 5. 画像素材
- `discovery_progress_000.webp`〜`discovery_progress_100.webp`（1448×1086・4:3、q82）、`-960.webp`（960×720）、`master/`（q94 の保存用）。
- 発注者提供の 11 枚。0〜20% は 16:9 で提供されたため、中央を 4:3 に切り出して拡大（画像内の文字・数値が欠けないことを確認）。30〜100% は提供時から 4:3。
- 2026-12-05 (20)：公開リポジトリから削除し、非公開バケット `discovery-private` へ移設（D-108、`docs/APP02_DISCOVERY_QUESTS.md` §7）。過去コミットには残る。

## 6. 未接続・未実装（正直な記載）
- 2026-12-05 (20)：各クエスト画面と正式な完了判定を接続済み（`docs/APP02_DISCOVERY_QUESTS.md`）。本 E2E は表示・演出に集中するため内部関数で完了を記録し、画面操作による完了は `discovery-quests.e2e.mjs` で検証。
- 実機（iPhone・iPad・PC）での確認は未実施。
