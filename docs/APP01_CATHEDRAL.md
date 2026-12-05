> **2026-12-05 更新**：大聖堂の画像は、発注者提供の「MY LIFE BLUEPRINT」11 枚（本が開き、設計図から理想の世界が立ち上がる）に差し替え済み。画面の見出しは「BLUEPRINT OF MY LIFE｜人生設計図」、建築の軌跡は「設計の軌跡」。仮素材表示は解除。10%・40% の 2 枚は 3:2 のため上下をわずかに切り落として 16:9（1672×941）にそろえた。960px 版も作成（srcset）。画像には発注者のデザインとして進捗率・タイトルの文字が含まれる（正確な値は HTML でも表示）。以下の §2「素材の状態」は差し替え前の記録。ファイル名（`cathedral-XXX.webp`）と内部の名前は変更していない。

# APP01｜THE CATHEDRAL OF MY LIFE 人生設計の大聖堂（Ver.1.0 実装記録）

ブランチ：`feature/app01-cathedral-progress`（**本番未反映**。指示書 STEP14 に従い、発注者の承認後に main へ取り込み本番反映する）

## 1. 何を作ったか

| 項目 | 実装 | 主なファイル |
|---|---|---|
| 進捗の計算 | 初回確定日時（`app01_stage_answers.first_confirmed_at`）がある LEVEL 数 ÷ 10。XP は既存の `xp()` と同じ（1 件 100XP、最大 1000）。読み取りのみ・新しい DB 構造なし | `src/features/app01/cathedral.ts` |
| HOME（修了前） | 大聖堂の現在段階の画像・APP01｜THE FINAL DISCOVERY／YOUR LIFE. YOUR QUEST.・QUEST PROGRESS（進捗率・X/10 STAGES CLEAR・XP/1000・現在の建築段階・次のステージ・メッセージ）・「次のクエストへ」「10ステージ一覧を見る」「建築の軌跡を見る」 | `src/app/apps/APP01/page.tsx`、`src/features/app01/cathedral-view.tsx` |
| HOME（修了後） | 大聖堂 100% 完成／人生設計：完成 or 更新中／関連項目：N 件の確認が必要。MY LIFE STORY・VISION BOARD・BLUEPRINT への導線。既存の修了後 HOME（ビジョンボード・APP02）はその下にそのまま | 同上 |
| STAGE 一覧 | 小さな大聖堂の進捗（画像・進捗率・XP・建築段階・建築の軌跡へ） | `src/app/apps/APP01/quest/page.tsx` |
| 建築の軌跡 | `/apps/APP01/cathedral`：11 段階（画像・段階名・クリア日・発見・獲得 XP）。達成はカラー、未達成は設計図風（彩度を落とし方眼を重ねる）。未来の段階も表示（プレビューで発注者が判断：非表示にする場合は 1 行の変更） | `src/app/apps/APP01/cathedral/page.tsx` |
| STAGE CLEAR 建築演出（約 2.2 秒） | 前の段階の画像の上に、新しい段階の画像を下から上へマスクで現し、金色の光の線を走らせる。進捗率をカウントアップ、STAGE CLEAR・+100 XP・メッセージ | `src/features/app01/cathedral-fx.tsx`、`cathedral.css` |
| 100% 完成演出（約 6.5 秒） | 90% の画像 → 最終建築（マスク）→ 光が横切る → 扉の位置から光が広がる → ALL STAGES CLEAR / 10/10 STAGES / 1000 XP / MY LIFE BLUEPRINT COMPLETE。その後は既存の流れ（DISCOVERY → 最終メッセージ → APP02〔権限確認あり〕）を変更なし | 同上 |
| 演出の制御 | スキップ・「今後は演出を表示しない」（既存の演出 OFF 設定と共通）・OS の視差効果を減らす設定では表示しない。演出は `?cleared=1`（サーバーが初回確定と判定したときだけ付く）でのみ表示 | 同上 |
| 読み込み失敗 | 進捗を読めないときは 0% と表示せず「進捗を読み込めませんでした」と表示（何も保存しない） | `loadStageRowsChecked`（`src/features/app01/data.ts`） |
| 画像の読み込み | 現在の段階は優先読み込み、次の段階は prefetch、建築の軌跡の一覧は遅延読み込み。画像が読めなくても文字・ボタンは表示 | `cathedral-view.tsx` |

**演出の方式について（正直な記載）**：2 枚の静止画をマスクで切り替える演出で、**3D の建築アニメーションではありません**。

## 2. 素材の状態（重要）

現在の 11 枚は、発注者の参考画像（1774×887 の一覧画像）から各段階のパネルを切り出した**仮素材（576×432・低解像度）**です。画面には「仮素材（参考画像から切り出し・低解像度）」と表示し、原寸以上に引き伸ばさない（表示幅の上限 576px・周囲は同じ画像のぼかし）ようにしています。指示書の「参考一覧画像を切り取って低解像度のまま全画面表示しない」に従い、全画面表示はしていません。

参考画像はパネルごとに画角・カメラ位置・構図が少しずつ違う（上段は横長、下段は寄り）ため、指示書の「同じ大聖堂・同じカメラ・同じ背景」を満たしていません。**本番用には高精細素材 11 枚が必要です。** 絵本風イラストや簡易 SVG での代用はしていません。

### 差し替え手順
1. 下表のパスに同名で上書き（WebP、4096×3072 目標、最低 2048×1536、4:3、文字なし）。
2. `src/features/app01/cathedral.ts` の `CATHEDRAL_PROVISIONAL` を `false` にする（「仮素材」表示と表示幅の上限が外れる）。
3. `cathedral-view.tsx` の `width/height`（576×432）を新しい寸法にする。
4. 必要なら 1600px 版を作り srcset を追加（費用 0 円・ローカルで変換）。

### 必要な素材一覧（費用 0 円：発注者の ChatGPT で生成していただく想定）

制作手順：**先に 100%（完成形）を作り、それを「基準画像」として添付しながら残り 10 枚を作る**と、同じ大聖堂・同じカメラを保ちやすくなります。全プロンプト共通の前提文：

> 共通：A photorealistic wide shot of the same Gothic cathedral on a hill, with mountains and a valley behind it at golden-hour morning light. Exactly the same camera position, lens (35mm), framing, horizon line and background as the attached base image. The whole building including the tallest spire top and the main entrance steps must be fully inside the frame with margin. 4:3 aspect ratio, 4096×3072. No text, no letters, no logos, no people in the foreground, no religious symbols such as crosses. Only the construction stage changes.

| 段階 | ファイル | 追加する部分 | 段階別プロンプト（共通文の後に続ける） |
|---|---|---|---|
| 0% THE BEGINNING | `public/app01/cathedral/cathedral-000.webp` | 何もない整地された敷地、建築範囲を示す杭とロープ | Construction has not started: an empty leveled site where the cathedral will stand, marked only by survey stakes and ropes outlining the floor plan. |
| 10% FOUNDATION | `cathedral-010.webp` | 石の基礎 | Only the stone foundation slab and low foundation walls are complete, following the same floor plan. |
| 20% PILLARS | `cathedral-020.webp` | 基礎＋柱 | The foundation plus the first stone columns standing in rows, no walls yet. |
| 30% VISION | `cathedral-030.webp` | 下層の壁と最初のアーチ | Columns plus the lower walls and the first pointed arches of the nave. |
| 40% PURPOSE | `cathedral-040.webp` | 中央の大アーチ・主構造、足場 | The main structure: tall central arches and the façade frame rising, wooden scaffolding on the sides. |
| 50% STRUCTURE | `cathedral-050.webp` | 外壁と中央の大空間 | Outer walls enclosing the central nave are complete up to the clerestory, no roof yet, scaffolding remains. |
| 60% DETERMINATION | `cathedral-060.webp` | 屋根と塔の建築開始 | The roof is being installed and the two front towers are rising, still unfinished at the top. |
| 70% POWER | `cathedral-070.webp` | 建物全体の形 | The whole building shape is complete with roof and towers, spires not yet added, some scaffolding. |
| 80% GROWTH | `cathedral-080.webp` | 尖塔・ステンドグラス | Spires added and stained-glass windows installed, the rose window glowing, little scaffolding left. |
| 90% FINAL DESIGN | `cathedral-090.webp` | 最終仕上げ | Almost complete: final ornaments being finished, one small scaffold remains, warm light inside. |
| 100% FINAL DISCOVERY | `cathedral-100.webp` | 完成・扉が開き光があふれる（**基準画像**） | Fully completed cathedral in morning light, the main doors open with warm golden light pouring out, gardens and a reflecting path in front. |

確認ポイント：11 枚を重ねて切り替えたとき、地平線・山・建物の位置がずれないこと。尖塔の先端と入口の階段が切れていないこと。

## 3. 検証結果（ローカル Supabase・テスト用利用者のみ）

- 単体テスト `tests/unit/app01-cathedral.test.ts`：0/5/10 件、下書きは数えない、修了後の再編集で 100% 維持、重複・範囲外、XP が既存 `xp()` と一致、11 枚の存在。
- E2E `tests/e2e/app01-cathedral.e2e.mjs`（T01〜T16 を 12 ステップに統合）：12/12 合格。11 段階すべての HOME 画面を撮影。
- 既存の E2E（app01-visual・app00・app01・app01-v2・v21・home・app02・app-links）の回帰：結果は PROGRESS に記載。

**未検証**：実機（iPhone・iPad・MacBook）、演出の画面録画、高精細素材（未入手）、本番データでの表示（本番 DB は参照していない）。端末確認は Playwright の画面幅エミュレーション（320/390/834/1194/1440px）のみ。

## 4. 反映・ロールバック手順（承認後）

1. 発注者がプレビュー URL で確認し承認。
2. `feature/app01-cathedral-progress` を main にマージして push（Vercel が本番へ自動デプロイ）。DB 変更はないため migration 適用は不要。
3. 本番 URL で HOME・STAGE 一覧・建築の軌跡を確認。
4. 問題があれば Vercel で直前の本番デプロイ（反映前の ID を記録）へ Instant Rollback。データは変更しないため、ロールバックで記録は失われない。
