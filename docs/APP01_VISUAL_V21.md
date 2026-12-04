# APP01 ビジュアル Ver.2.1｜THE STORY OF MY FUTURE

APP01 の 10 ステージを、写実的で落ち着いた大人向けの画面にしました。配色はロイヤルブルー・白・シャンパンゴールドです。
この改修では **DB・回答・XP・画像・認証・APP02 連携を変更していません**。変更は画面・CSS・静的画像の追加だけです。

## 変更点
| 画面 | 変更前 | 変更後 |
|---|---|---|
| APP01 HOME | 山の SVG イラストと SVG のロードマップ | 写真の大画面ヒーローと、10 ステージの写真ロードマップ |
| STAGE 管理（/quest） | SVG の地図（山・旗） | 写真ロードマップと、ステージカードの写真 |
| 各 LEVEL の導入 | テキスト見出し | 写真キービジュアル（LEVEL 番号・英日タイトル・テーマ・目的は HTML で重ねる） |
| ワーク画面 | 1 列 | iPad 横・PC：左にテーマ写真と進捗（固定表示）、右に質問。iPhone：縦 1 列 |
| L01 | — | 8 つの願望カテゴリーの写真カード（富だけを描かない）と本人の願望カード |
| L02 | — | 6 つの支出カテゴリーの写真カード（架空の資産の増加は描かない） |
| L05 | — | CURRENT／FUTURE と、お金・時間・人間関係・能力の 4 つの視点（否定的な表現なし） |
| L06 | — | 二つの未来（恐怖をあおらず、成功を約束しない） |
| L07 | 文字のカード | 6 大能力の活用場面の写真（名称・定義は承認済みのまま。詳細計画は APP02） |
| L08 | — | LIFE STAGE 1.0〜5.0 の写真付きの道筋（4.0・5.0 は概要のみで、内容は創作しない） |
| L09・L10 | — | 本人のビジョンボード画像（無い場合は「未作成」と表示し、見本を本人の画像として扱わない） |
| STAGE CLEAR | SVG の絵 | ステージの写真を背景にした演出。L03 は本人の画像を扇状に表示 |
| MY FUTURE LIFE STORY／MY LIFE BLUEPRINT | 表紙なし | 本の表紙（本人のメイン画像。無い場合は象徴写真と「写真はイメージです」） |

演出の長さ（開始 約 1 秒・クリア 約 2 秒）は Ver.2.0 のままです。スキップ・演出 OFF・OS の視差軽減で止まり、入力中は動きません。

## 写真素材（Pexels・Pexels License：商用利用可・クレジット不要・改変可）
- 各ステージに独立したキービジュアルを割り当て、使い回しません。文字・ボタンは写真に焼き込みません。
- 写真は象徴的な演出であり、利用者本人の願望・経験としては扱いません。本人の未来画像は VISION BOARD に登録した画像だけです。
- 形式は WebP（品質 78）です。
  - サイズ：キービジュアル 1280px／2560px、カード 640px／1200px の 2 種類を `srcset` で出し分けます。
  - 費用：画像最適化サーバーを使わないため、追加費用は 0 円です。
  - 容量：合計 約 7MB。遅延読み込みのため、1 画面で読み込むのは表示する分だけです。
- 選定時に避けたもの：暗い・不安をあおる写真、文字やロゴが写る写真、特定できる著名人、子ども向けのイラスト。

| ファイル | 用途 | Pexels 写真 ID |
|---|---|---|
| `home` | APP01 HOME 上部 | [211705](https://www.pexels.com/photo/211705/) |
| `l01` | LEVEL01 キービジュアル | [7031616](https://www.pexels.com/photo/7031616/) |
| `l02` | LEVEL02 | [5466814](https://www.pexels.com/photo/5466814/) |
| `l03` | LEVEL03 | [2480854](https://www.pexels.com/photo/2480854/) |
| `l04` | LEVEL04 | [37323039](https://www.pexels.com/photo/37323039/) |
| `l05` | LEVEL05 | [16090308](https://www.pexels.com/photo/16090308/) |
| `l06` | LEVEL06 | [18861919](https://www.pexels.com/photo/18861919/) |
| `l07` | LEVEL07 | [7495649](https://www.pexels.com/photo/7495649/) |
| `l08` | LEVEL08 | [4916281](https://www.pexels.com/photo/4916281/) |
| `l09` | LEVEL09 | [28353120](https://www.pexels.com/photo/28353120/) |
| `l10` | LEVEL10・成果物表紙（本人画像が無い場合） | [40387994](https://www.pexels.com/photo/40387994/) |
| `d-home` | LEVEL01 願望カテゴリー | [9976121](https://www.pexels.com/photo/9976121/) |
| `d-travel` | LEVEL01 願望カテゴリー | [1260993](https://www.pexels.com/photo/1260993/) |
| `d-people` | LEVEL01 願望カテゴリー | [9220876](https://www.pexels.com/photo/9220876/) |
| `d-work` | LEVEL01 願望カテゴリー | [7793697](https://www.pexels.com/photo/7793697/) |
| `d-hobby` | LEVEL01 願望カテゴリー | [20511264](https://www.pexels.com/photo/20511264/) |
| `d-society` | LEVEL01 願望カテゴリー | [6647014](https://www.pexels.com/photo/6647014/) |
| `d-growth` | LEVEL01 願望カテゴリー | [8199250](https://www.pexels.com/photo/8199250/) |
| `d-achieve` | LEVEL01 願望カテゴリー | [19167613](https://www.pexels.com/photo/19167613/) |
| `b-housing` | LEVEL02 支出カード | [34393499](https://www.pexels.com/photo/34393499/) |
| `b-food` | LEVEL02 支出カード | [30601584](https://www.pexels.com/photo/30601584/) |
| `b-travel` | LEVEL02 支出カード | [3770090](https://www.pexels.com/photo/3770090/) |
| `b-health` | LEVEL02 支出カード | [3759660](https://www.pexels.com/photo/3759660/) |
| `b-education` | LEVEL02 支出カード | [5088192](https://www.pexels.com/photo/5088192/) |
| `b-family` | LEVEL02 支出カード | [3171153](https://www.pexels.com/photo/3171153/) |
| `c-attract` | LEVEL07 6大能力 | [2961977](https://www.pexels.com/photo/2961977/) |
| `c-activate` | LEVEL07 6大能力 | [29267520](https://www.pexels.com/photo/29267520/) |
| `c-teach` | LEVEL07 6大能力 | [18999485](https://www.pexels.com/photo/18999485/) |
| `c-develop` | LEVEL07 6大能力 | [12903341](https://www.pexels.com/photo/12903341/) |
| `c-operate` | LEVEL07 6大能力 | [7792864](https://www.pexels.com/photo/7792864/) |
| `c-manage` | LEVEL07 6大能力 | [7644016](https://www.pexels.com/photo/7644016/) |
| `s-1` | LEVEL08 LIFE STAGE | [9159661](https://www.pexels.com/photo/9159661/) |
| `s-2` | LEVEL08 LIFE STAGE | [8199759](https://www.pexels.com/photo/8199759/) |
| `s-3` | LEVEL08 LIFE STAGE | [5257575](https://www.pexels.com/photo/5257575/) |
| `s-4` | LEVEL08 LIFE STAGE | [8761515](https://www.pexels.com/photo/8761515/) |
| `s-5` | LEVEL08 LIFE STAGE | [34086093](https://www.pexels.com/photo/34086093/) |

## 制約・未検証・Ver.2.0 との相違
- **解像度**：指示書の 4096px 級には届いていません（最大 2560px。Pexels の無料配信で、品質と容量の釣り合いを取った値）。大型ディスプレイで全面表示すると、やや甘く見える可能性があります。
- **実機**：iPhone・iPad・PC の表示はブラウザのエミュレーションで確認しました。実機では未検証です。画面録画は作成していません。
- **LIFE STAGE 2.0 の名称**：指示書は「自己実現に向けた学習と成長戦略」、承認済みのコードは「共通ビジョン」です。承認済みの名称を残しています（ご判断ください）。
- **L04（書斎・本のページ表現）**：キービジュアルは書斎の写真に変えました。回答欄を本のページ風にする表現は、入力のしやすさを優先して今回は見送りました。
- **差し替え方法**：オリジナル撮影や有料素材に変える場合は、`src/features/app01/photos.ts` の name と `public/app01/photo/` のファイルを差し替えるだけで済みます。
