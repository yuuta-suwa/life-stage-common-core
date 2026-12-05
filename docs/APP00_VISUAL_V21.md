# APP00 ビジュアル Ver.2.1｜THE DISCOVERY OF MY LIFE（実写・シネマティック）

2026-12-05。指示書「APP00｜SELF DISCOVERY 全15QUEST ビジュアルデザイン抜本改善指示書 Ver.2.1」の実装記録。あわせて APP01 の STAGE 順路と MY LIFE BOOK をリアル調に改善した。

## 1. 方針
- 絵本風の SVG 風景（山・木・雲）を全画面から撤去し、場面・QUEST ごとの実写写真に置き換えた（`landscape.tsx`）。15 QUEST で背景を使い回さない（E2E で 15 種を確認）。
- 文字・ボタンは写真に焼き込まず HTML。写真の上にアイボリーの薄い膜（`.a0-landscape::after`）を重ねて読みやすさを確保。
- 写真は象徴的な演出であり、本人の経験・人生として扱わない。架空の個人情報は作らない。
- 費用 0 円：Pexels（Pexels License：商用可・クレジット不要・改変可）の写真を WebP（標準 1600px／高精細 2560px、カードは 640／1200px）で静的配信。画像生成 API・有料素材・画像最適化サーバーは使わない。
- 本の革・紙の質感は写真ではなく手続き生成（Python）で作った自作テクスチャ（`public/app00/tex/`）。

## 2. 画面ごとの変更
| 画面 | 変更 |
|---|---|
| HOME | 次の QUEST のキービジュアルを映画のタイトルカードのように表示（`a0-home-hero`）。次の QUEST の写真＋本文。5 CHAPTER の写真カード（進捗・現在の章・未開放はモノクロ） |
| QUEST 一覧（MAP） | 章ごとの写真バナー、QUEST ごとのサムネイル（一覧・地図の両方） |
| QUEST HOOK | QUEST 固有のキービジュアル＋章名・英日タイトル・HOOK 文 |
| STORY | QUEST の写真を扉として表示 |
| MISSION | iPad 横・PC は左にキービジュアルと目的（スクロール追従）、右に質問。iPhone は 1 列。Q01 は 6 領域、Q02 は 4 作品（作品の画像・ポスター・出演者は使わず、主題を象徴する写真）、Q07 は 5 つの欲求の写真を設問に添える。Q09 の図は UI のまま |
| QUEST CLEAR | その QUEST の写真が全画面で立ち上がり、QUEST 固有の一文（指示書 §22）→「新しい発見が…」→ 宝物（約 1〜2 秒） |
| CHAPTER CLEAR | 章の最後の QUEST の確定時、章の写真と「◯◯ CLEAR｜章名」（約 2〜3 秒）。進捗・判定は変更なし |
| VICTORY JOURNEY | 4 テンプレートの背景を実写（STAIRWAY＝階段の建築／JOURNEY＝現実の道／ROOTS＝大樹／ASCENT＝雄大な山並み）。描き込みの山・木・太陽を撤去。テンプレート選択も写真。PNG 保存は写真を data URL に埋め込んで書き出す（外部送信なし） |
| GRAND FINALE（最終完了） | 約 7 秒（指示書「4〜7 秒」）。場面ごとの実写背景、最後は革装の本が開く。スキップ・一時停止・演出 OFF は従来どおり |
| MY SELF DISCOVERY BOOK | 表紙：濃紺の革・金箔押し（タイトル・本人の表示名・完成日）。本文：上質紙の質感、章扉の写真、大きな章番号、編集レイアウト。20 章・PDF（印刷）・版の保存/比較・共有は従来どおり |
| その他（RECORD・GROWTH・3 SCORE・FINAL・NEXT・設定 等） | 背景が場面の実写に。内容・操作は変更なし |
| 演出 | 演出 OFF（`.a0-still`）と OS の「視差効果を減らす」で全アニメーションを停止 |

## 3. APP01 の追加改善
- STAGE の順路：写真カードの一覧を、実写の空撮（山あいを登る一本の道）に 10 LEVEL の地点を重ねた順路に変更（`a1-route`）。確定した区間の道が金色に灯り、現在地が脈打つ。幅 860px 以上で各地点に LEVEL 名・状態のカード、スマホは道の部分を拡大して番号のみ＋現在地の案内。
- MY LIFE BOOK（`/apps/APP01/book`）：革装の表紙（金箔押し・本人の表示名）と、成果物ごとの実写の表紙（本の背の陰影）。成果物ページの見出しを革装、本文を上質紙に。コンパスの図案（絵本風）を撤去。内容・PDF は変更なし。

## 4. 使用写真（Pexels。ID は https://www.pexels.com/photo/{ID}/）
| ファイル | 用途 | Pexels ID | 内容 |
|---|---|---|---|
| `app00/photo/q01` | キービジュアル | 16502245 | 朝の光が差し込む部屋の窓から見える街並み |
| `app00/photo/q02` | キービジュアル | 8583821 | 柔らかな照明のプライベートシアター |
| `app00/photo/q03` | キービジュアル | 31974889 | 穏やかな海に沈む夕日の光 |
| `app00/photo/q04` | キービジュアル | 5207627 | テーブルに並ぶ古い手紙と写真 |
| `app00/photo/q05` | キービジュアル | 2161920 | 山の尾根道を歩いていく人たち |
| `app00/photo/q06` | キービジュアル | 5847734 | 感謝のカードを書く手元 |
| `app00/photo/q07` | キービジュアル | 7162253 | ろうそくの灯るリビングでくつろぐ時間 |
| `app00/photo/q08` | キービジュアル | 12900435 | 重厚な書斎の机と椅子 |
| `app00/photo/q09` | キービジュアル | 34862446 | 明るいデスクでノートに考えを書き出す手元 |
| `app00/photo/q10` | キービジュアル | 7854137 | 庭で子どもたちに植物の手入れを教える年配の男性 |
| `app00/photo/q11` | キービジュアル | 6779633 | カーテンを開け、部屋に光を迎え入れる人 |
| `app00/photo/q12` | キービジュアル | 3889704 | 夕暮れの空に浮かぶ気球と広い大地 |
| `app00/photo/q13` | キービジュアル | 6614757 | 設計図とスケッチが広がるデザインデスク |
| `app00/photo/q14` | キービジュアル | 5029929 | 仲間と一緒に木を植える人たち |
| `app00/photo/q15` | キービジュアル | 32414345 | 自然光の中で開かれた一冊の本 |
| `app00/photo/ch-awakening` | キービジュアル | 31234052 | カーテン越しに差し込む朝の光 |
| `app00/photo/ch-roots` | キービジュアル | 34384419 | 箱に収められた古い家族写真 |
| `app00/photo/ch-roman` | キービジュアル | 2325446 | 朝の大地に浮かぶたくさんの気球 |
| `app00/photo/ch-legacy` | キービジュアル | 5030010 | 苗木を植える仲間たちの手 |
| `app00/photo/ch-discovery` | キービジュアル | 19561464 | 温かな光の中で開かれた本 |
| `app00/photo/dawn` | キービジュアル | 6598909 | 窓辺でカーテンを開け、朝を迎える人 |
| `app00/photo/vj-stairway` | キービジュアル | 1816740 | 光の差す天窓へ続く螺旋階段 |
| `app00/photo/vj-journey` | キービジュアル | 5531580 | 海へと続く道 |
| `app00/photo/vj-roots` | キービジュアル | 1080401 | 大地に深く根を張る大樹 |
| `app00/photo/vj-ascent` | キービジュアル | 8910505 | 雲海の上の頂に立つ人 |
| `app01/photo/route` | APP01 STAGE 順路 | 26628629 | 山あいを縫うように続く一本の道（空撮） |
| `app00/photo/mv-1` | カード | 373290 | 夜の街に灯る飲食店の明かり |
| `app00/photo/mv-2` | カード | 2902747 | 山へ向かって続く一本道 |
| `app00/photo/mv-3` | カード | 38131267 | 差し伸べられた手と、それをつかむ手 |
| `app00/photo/mv-4` | カード | 1036866 | 大海原を進む大型タンカー |
| `app00/photo/d-work` | カード | 669615 | 資料とノートで仕事を進める手元 |
| `app00/photo/d-money` | カード | 5550904 | 手のひらの硬貨と芽吹く植物 |
| `app00/photo/d-health` | カード | 6039243 | 公園の小道を走る人 |
| `app00/photo/d-people` | カード | 9287491 | 笑い合う仲間たち |
| `app00/photo/d-growth` | カード | 13399469 | シャンデリアの下の図書館 |
| `app00/photo/d-time` | カード | 7130092 | 壁に掛かった時計 |
| `app00/photo/n-survival` | カード | 9969158 | 毛布にくるまり温かな飲み物を持つ手 |
| `app00/photo/n-love` | カード | 8380089 | 芝生に寝転び笑い合う仲間 |
| `app00/photo/n-power` | カード | 2915263 | 朝日に照らされた山で景色を見渡す人 |
| `app00/photo/n-freedom` | カード | 12712085 | 山へ続く道で両手を広げる人 |
| `app00/photo/n-fun` | カード | 7150075 | ピクニックで笑い合う友人たち |

## 5. 素材依頼リスト（4096px 級へ差し替える場合）
Pexels の写真は最大 2560px で配信しており、指示書の 4096×3072 には届かない。差し替える場合は以下を ChatGPT 等で制作（または撮影）し、**同じファイル名で置き換えるだけで反映**される（標準＝長辺 1600px、`@2`＝長辺 2560px 以上の WebP。文字は入れない）。有料サービスの利用は事前承認が必要。

共通の指示文（ChatGPT）：
> 写実的なドキュメンタリー写真。自然光、明るく上品、大人向け。シネマティックな構図、浅い被写界深度。文字・ロゴ・透かしを入れない。実在の人物・有名人・作品を描かない。人物は後ろ姿または顔が判別できない構図。イラスト・絵本調・3DCG 調にしない。構図：{構図}。比率：{比率}。

| ID | 対象 | 画面 | 構図 | 解像度 | 置き換えるファイル |
|---|---|---|---|---|---|
| A0-Q01 | QUEST 01 CURRENT POSITION｜人生の現在地 | HOOK・背景・CLEAR・BOOK 章扉 | 朝の光が差し込む静かな部屋の窓辺。窓の外に街並み。人物なし、または後ろ姿のみ | 4096×3072（4:3）＋3840×2160（16:9） | `public/app00/photo/q01.webp`・`q01@2.webp` |
| A0-Q02 | QUEST 02 MY LIFE REVIEW｜映画からの発見 | HOOK・背景・CLEAR・BOOK 章扉 | 柔らかな照明のプライベートシアター。スクリーンは光のみ（作品・ポスター・俳優を写さない） | 4096×3072（4:3）＋3840×2160（16:9） | `public/app00/photo/q02.webp`・`q02@2.webp` |
| A0-Q03 | QUEST 03 MY TIME VALUES｜時間の価値 | HOOK・背景・CLEAR・BOOK 章扉 | 穏やかな海に沈む夕日と、砂浜に置かれた懐中時計。死・恐怖を連想させない | 4096×3072（4:3）＋3840×2160（16:9） | `public/app00/photo/q03.webp`・`q03@2.webp` |
| A0-Q04 | QUEST 04 MY LIFE TIMELINE｜人生年表 | HOOK・背景・CLEAR・BOOK 章扉 | 木のテーブルに並ぶ古い手紙・写真・ノート。実在の人物の顔は写さない | 4096×3072（4:3）＋3840×2160（16:9） | `public/app00/photo/q04.webp`・`q04@2.webp` |
| A0-Q05 | QUEST 05 LIFE VICTORY｜勝利の記録 | HOOK・背景・CLEAR・BOOK 章扉 | 山の尾根道を歩いていく人々の後ろ姿、朝日 | 4096×3072（4:3）＋3840×2160（16:9） | `public/app00/photo/q05.webp`・`q05@2.webp` |
| A0-Q06 | QUEST 06 GRATITUDE MAP｜受け取った支援 | HOOK・背景・CLEAR・BOOK 章扉 | 感謝のカードを書く手元、温かな室内光 | 4096×3072（4:3）＋3840×2160（16:9） | `public/app00/photo/q06.webp`・`q06@2.webp` |
| A0-Q07 | QUEST 07 BASIC NEEDS｜幸福の条件 | HOOK・背景・CLEAR・BOOK 章扉 | ろうそくの灯るリビング、くつろぎの時間 | 4096×3072（4:3）＋3840×2160（16:9） | `public/app00/photo/q07.webp`・`q07@2.webp` |
| A0-Q08 | QUEST 08 VALUE MAP｜価値観 | HOOK・背景・CLEAR・BOOK 章扉 | 重厚な書斎の机と椅子、窓からの自然光 | 4096×3072（4:3）＋3840×2160（16:9） | `public/app00/photo/q08.webp`・`q08@2.webp` |
| A0-Q09 | QUEST 09 SELF RELATIONSHIP｜思考と行動の関係 | HOOK・背景・CLEAR・BOOK 章扉 | 明るいデスクでノートに考えを書き出す手元 | 4096×3072（4:3）＋3840×2160（16:9） | `public/app00/photo/q09.webp`・`q09@2.webp` |
| A0-Q10 | QUEST 10 CHARACTER｜ありたい人間像 | HOOK・背景・CLEAR・BOOK 章扉 | 庭で次の世代に植物の手入れを教える人（顔は判別できない構図） | 4096×3072（4:3）＋3840×2160（16:9） | `public/app00/photo/q10.webp`・`q10@2.webp` |
| A0-Q11 | QUEST 11 POSSIBILITY｜可能性 | HOOK・背景・CLEAR・BOOK 章扉 | カーテンを開け、部屋に光を迎え入れる人の後ろ姿 | 4096×3072（4:3）＋3840×2160（16:9） | `public/app00/photo/q11.webp`・`q11@2.webp` |
| A0-Q12 | QUEST 12 ROMAN｜望む人生 | HOOK・背景・CLEAR・BOOK 章扉 | 夕暮れの空に浮かぶ気球と広い大地 | 4096×3072（4:3）＋3840×2160（16:9） | `public/app00/photo/q12.webp`・`q12@2.webp` |
| A0-Q13 | QUEST 13 LIFE CONDITIONS｜実現の条件 | HOOK・背景・CLEAR・BOOK 章扉 | 設計図とスケッチが広がるデザインデスク | 4096×3072（4:3）＋3840×2160（16:9） | `public/app00/photo/q13.webp`・`q13@2.webp` |
| A0-Q14 | QUEST 14 LEGACY｜届けたい価値 | HOOK・背景・CLEAR・BOOK 章扉 | 仲間と一緒に木を植える手元 | 4096×3072（4:3）＋3840×2160（16:9） | `public/app00/photo/q14.webp`・`q14@2.webp` |
| A0-Q15 | QUEST 15 SELF DISCOVERY｜自己発見の統合 | HOOK・背景・CLEAR・BOOK 章扉 | 自然光の中で開かれた一冊の本 | 4096×3072（4:3）＋3840×2160（16:9） | `public/app00/photo/q15.webp`・`q15@2.webp` |
| A0-CH0 | PROLOGUE AWAKENING | HOME 章カード・MAP 章バナー・CHAPTER CLEAR | 朝の光・カーテン越しの柔らかな光 | 4096×3072 | `public/app00/photo/ch-awakening.webp`・`@2` |
| A0-CH1 | CH01 ROOTS | HOME 章カード・MAP 章バナー・CHAPTER CLEAR | 箱に収めた古い家族写真・手紙（顔は判別できない） | 4096×3072 | `public/app00/photo/ch-roots.webp`・`@2` |
| A0-CH2 | CH02 ROMAN | HOME 章カード・MAP 章バナー・CHAPTER CLEAR | 朝の大地に浮かぶ多数の気球 | 4096×3072 | `public/app00/photo/ch-roman.webp`・`@2` |
| A0-CH3 | CH03 LEGACY | HOME 章カード・MAP 章バナー・CHAPTER CLEAR | 苗木を植える仲間たちの手 | 4096×3072 | `public/app00/photo/ch-legacy.webp`・`@2` |
| A0-CH4 | FINAL SELF DISCOVERY | HOME 章カード・MAP 章バナー・CHAPTER CLEAR | 温かな光の中で開かれた本 | 4096×3072 | `public/app00/photo/ch-discovery.webp`・`@2` |
| A0-VJ-stairway | VICTORY THE STAIRWAY | VICTORY JOURNEY 背景・テンプレート選択 | 光の差す天窓へ続く螺旋階段（建築）。下 1/3 は文字が重なるため暗めで単純な構図 | 3840×2560 | `public/app00/photo/vj-stairway.webp`・`@2` |
| A0-VJ-journey | VICTORY THE JOURNEY | VICTORY JOURNEY 背景・テンプレート選択 | 海へと続く現実の道。下 1/3 は文字が重なるため暗めで単純な構図 | 3840×2560 | `public/app00/photo/vj-journey.webp`・`@2` |
| A0-VJ-roots | VICTORY THE ROOTS | VICTORY JOURNEY 背景・テンプレート選択 | 大地に深く根を張る大樹。下 1/3 は文字が重なるため暗めで単純な構図 | 3840×2560 | `public/app00/photo/vj-roots.webp`・`@2` |
| A0-VJ-ascent | VICTORY THE ASCENT | VICTORY JOURNEY 背景・テンプレート選択 | 雲海の上の雄大な山並み。下 1/3 は文字が重なるため暗めで単純な構図 | 3840×2560 | `public/app00/photo/vj-ascent.webp`・`@2` |
| A0-BOOK | MY SELF DISCOVERY BOOK 表紙 | BOOK 表紙・GRAND FINALE | 濃紺のシボ革の平置き（正面・均一照明・文字なし） | 3072×4096（3:4） | `public/app00/tex/leather-navy.webp`（現在は手続き生成のテクスチャ） |
| A1-ROUTE | APP01 STAGE 順路 | HOME・STAGE 管理 | 真上からの空撮、S 字に登る一本の道（下から上へ）。左上・右下に余白 | 4096×2304 | `public/app01/photo/route.webp`・`@2`（差し替え時は `v3.tsx` の ROUTE 座標を合わせる） |

## 6. 制約・未検証
- 実機（iPhone Safari・iPad 横）での表示・読み込み速度は未検証（ブラウザのエミュレーションのみ）。
- 4096px 級の素材は未制作（§5 の依頼リスト）。革の表紙は手続き生成テクスチャで、実物の革写真ではない。
- 画面録画は未実施。
- 写真の差し替え希望は `photos.ts`（APP00）・`photos.ts`／`v3.tsx`（APP01）で行う。
