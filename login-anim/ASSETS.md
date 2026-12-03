# 素材一覧と生成プロンプト（ログインアニメーション Ver.6.1）

この素材はすべて**追加費用0円**の範囲で用意する前提です（ChatGPT 無料枠の画像生成、または Blender でのプロシージャル制作）。
有料サービス・有料素材・GPU レンタルは発注者の承認なしに使いません。

## 共通ルール（全カテゴリ）

- **人物・手・足は描かない**（ログイン前に登場させないため）。シルエットも入れない。
- **方位磁針（コンパス）のロゴや意匠は入れない**。本の表紙は「金の輪＋中央の光点」だけにする。
- **文字・ロゴ・UI は画像に入れない**。タイトル・Login・APP 名・QUEST CLEAR・LEVEL UP は HTML/SVG で重ねます。
- **端末の枠・モックアップ・既存 GIF の切り抜き・拡大は使わない**。参考資料はデザインの方向性を見るためだけに使います。
- ブランド色：ネイビー #13294b、ゴールド #b8975a、白。夜明けの空、白い大理石、未来都市。
- 画風：写実寄りのシネマティック（フォトリアル 3D レンダーのような質感）。アニメ調・水彩調にはしない。
- 必要な解像度：横 **5120×2880（16:9）**、縦 **3072×4096（3:4）**。無料の生成では 1024〜1792 px 程度しか出ない場合が多いので、
  そのときは「横長と縦長を別々に生成」し、拡大は使わずに**レイヤー分け**（前景・中景・背景を別画像にする）で画面の画素密度を保ちます。
- ファイル名：`<番号>_<名前>_<16x9|3x4>_<layer>.png`（例：`01_closed-book_16x9_bg.png`）。
- 置き場所：`public/v6/src/`（元画像。リポジトリに入れる前に容量と権利を確認する）。

## 解像度の目安（表示側）

| 端末 | 実画素 | 必要な元画像（拡大1.0倍以下） |
|---|---|---|
| iPad Pro 13" 横 / 縦 | 2752×2064 / 2064×2752 | 横 3072 以上 / 縦 3072×4096 |
| 目標（指示書） | 4096×3072 / 3072×4096 | 同上 |
| MacBook Pro 16" | 3456×2234（指示書：約3840×2400） | 横 3840 以上 |
| iPhone 15 Pro Max 縦 | 1290×2796（指示書：約1440×3120） | 縦 1440×3120 以上 |

カメラが寄る（ズームする）場面では、寄る倍率ぶん大きな元画像が必要です。例：最後に 2 倍まで寄るなら、その範囲は 2 倍の解像度が必要。
寄る場面の画像は「寄った先の部分だけを別画像で生成」するのが無料で品質を保つ方法です。

---

## 1. 閉じた本と世界（0〜0.5秒：Login押下）

- 使い方：最初に見える全景。背景（空・街）／中景（台座・床）／前景（本）を**別々の画像**にして視差をつける。
- 構図：画面中央やや下に、白い大理石の円形台座。その上に閉じた本（ネイビーの革、金縁、表紙に金の輪）。背景は夜明け前の淡い空と遠くの白い未来都市。
- 解像度：16:9 5120×2880 ／ 3:4 3072×4096（本は透明背景 PNG で別に 4096 px 四方）

**プロンプト（背景：空と街）**
```
A cinematic ultra-detailed matte painting of a serene futuristic city at dawn, seen from a distance across a vast white marble plaza.
Elegant slender white and pale-blue towers with soft gold accents, gentle morning haze, a pale gold sunrise glow on the horizon,
soft pastel sky from deep navy at the top to warm champagne near the horizon, a few soft clouds.
No people, no hands, no text, no logos, no compass symbols. Photorealistic 3D render look, soft volumetric light, high dynamic range,
extremely fine detail, wide 16:9 composition, horizon at 45% from the top, center of the image left fairly empty for a foreground object.
```
**プロンプト（中景：台座）**
```
A round white Carrara marble pedestal with a thin polished gold rim, standing on a white marble floor, soft dawn light from behind,
gentle reflections, photorealistic product photography, centered, seen from slightly above at eye level of a standing person,
plain light background, no objects on top of the pedestal, no people, no text.
```
**プロンプト（前景：閉じた本・透明背景）**
```
A single closed luxurious hardcover book lying flat, deep navy blue leather cover with fine grain, polished gold metal corner guards,
thin gold border lines engraved around the cover, a simple gold ring medallion in the center with a small glowing point of warm light,
NO compass, NO letters, NO logo. Thick cream-colored pages visible on the side with gilded page edges.
Seen at a three-quarter angle from slightly above. Studio lighting with soft warm rim light. Photorealistic, ultra-detailed,
isolated on a transparent background (or pure white background for cut-out).
```

## 2. 開いた本（0.5〜1.5秒：本が開く）

- 使い方：本が開いた状態。3D 方式では Blender のモデルを使うので、画像は「ページの質感テクスチャ」と「開いた本の高精細な静止画（2.5D 方式用）」。
- 構図：1 と同じカメラ角度・同じ位置で、本が左右に開き、綴じ目から金色の光が立ち上がる。
- 解像度：16:9 5120×2880 ／ 3:4 3072×4096、ページテクスチャは 4096×4096（模様のみ・文字なし）

**プロンプト（開いた本・透明背景）**
```
The same luxurious navy leather book with gold corners, now lying fully open, pages fanning gently upward from the center,
a soft beam of warm golden light rising from the gutter between the pages, tiny golden particles floating upward,
cream-colored paper with faint decorative gold filigree borders but NO readable text, NO letters, NO compass.
Same three-quarter camera angle from slightly above as a product shot. Photorealistic, cinematic lighting, ultra-detailed,
isolated on a transparent background.
```
**プロンプト（ページ用テクスチャ）**
```
Seamless flat scan of an antique cream paper page texture with very subtle fibers, a thin ornate gold filigree frame near the edges,
completely empty in the middle, no text, no letters, no symbols, evenly lit, top-down orthographic view, 4096x4096.
```

## 3. 本の中の冒険世界（1.5〜2.0秒：一人称で進入）

- 使い方：光を抜けた先に広がる世界の入口。カメラが前へ進むため、**手前（雲・光のアーチ）／中景（道）／奥（世界）**の 3 層で作る。
- 構図：一人称の目線。足元から奥へ伸びる光の道、両側に浮かぶ雲、遠くに 4 つの世界（APP00〜03）がかすかに見える。
- 解像度：各層 16:9 5120×2880 ／ 3:4 3072×4096（手前の層は透明背景）

**プロンプト（奥：世界の全景）**
```
First-person view standing at the beginning of a glowing golden path that stretches forward into a vast dreamlike world inside a book.
The path is made of soft light and white marble tiles, floating above a sea of soft clouds at sunrise.
In the far distance, four distinct floating realms are faintly visible: a calm sunlit garden island, a mountain with a winding trail and summit,
a crystal city of light, and a radiant golden gate. Warm volumetric god rays, delicate golden particles in the air,
deep navy-to-gold sky. No people, no hands, no feet, no text, no logos, no compass. Photorealistic cinematic matte painting, ultra-detailed, 16:9.
```
**プロンプト（手前：光のアーチと雲・透明背景）**
```
Soft glowing clouds and a ring of warm golden light framing the edges of the image, the center completely empty and transparent,
like passing through a portal of light. No objects in the center. Transparent background, ultra-detailed, cinematic.
```

## 4. APP00（2.0〜2.9秒）— はじまり・自分を知る世界

- 使い方：最初のクエストの世界。APP00 の名前・アイコンは HTML で重ねる。
- 構図：一人称で庭園の入口へ。朝の光、白い石の小道、低い生け垣、中央に透明な水鏡（自分を映す鏡＝自己理解の象徴）。
- 解像度：16:9 5120×2880 ／ 3:4 3072×4096、前景（花・葉）を透明背景で別層

**プロンプト**
```
First-person view walking into a serene white marble garden at early morning, a narrow stone path leading to a perfectly still
circular reflecting pool in the center that mirrors the pale gold sky, low trimmed hedges, white blossoms, soft mist, gentle sunbeams,
small golden light particles. Calm, hopeful, the feeling of a beginning. No people, no hands, no feet, no reflection of a person,
no text, no logos, no compass. Photorealistic cinematic matte painting, ultra-detailed, 16:9.
```

## 5. APP01（2.9〜3.8秒）— 10 の LEVEL を登る世界

- 構図：一人称で山道へ。手前から奥の山頂まで、10 段の光る石段（LEVEL 01〜10 の象徴）。山頂に小さな金の光。
- 解像度：同上。石段の手前部分は寄るので、手前だけを別画像で 2 倍解像度に。

**プロンプト**
```
First-person view at the foot of a majestic stone stairway climbing a grand mountain at sunrise. Exactly ten wide landings of white stone,
each landing edged with a faint glowing gold line, rising toward a summit where a small warm golden light shines.
Clouds below, crisp clear air, navy and gold sky, soft god rays. Inspiring sense of steady progress.
No people, no hands, no feet, no numbers, no text, no logos, no compass. Photorealistic cinematic matte painting, ultra-detailed, 16:9.
```

## 6. APP02（3.8〜4.7秒）— 設計図・計画が形になる世界

- 構図：一人称で光の都市の大通りへ。空中に浮かぶ金色の設計図の線（建物の輪郭）が、白い建物へと実体化していく途中。
- 解像度：同上。設計図の線は HTML/SVG やパーティクルで動かすため、画像は「線のない都市」と「線だけ（透明背景）」の 2 枚。

**プロンプト（都市）**
```
First-person view walking down a wide elegant avenue of a white and glass futuristic city of light at golden hour,
some buildings fully formed and others still partially made of translucent glowing golden wireframe as if being constructed from a blueprint,
clean geometry, reflective white marble ground, warm light and navy sky. No people, no hands, no feet, no text, no logos, no compass.
Photorealistic cinematic matte painting, ultra-detailed, 16:9.
```

## 7. APP03 MAKE IT REAL（4.7〜5.6秒）— 自己価値が現実になる世界

- 構図：一人称で大きな光の門へ。門の向こうに実体化した豊かな世界が見える。中央に大きな余白（MAKE IT REAL の文字を HTML で置く）。
- 解像度：同上。

**プロンプト**
```
First-person view approaching a monumental radiant golden archway standing on a white marble terrace above the clouds.
Through the archway a vivid, fully realized world is visible: sunlit gardens, elegant homes, flowing water, a bright city skyline.
Brilliant but soft golden light pours through the gate, light particles rising, triumphant and warm atmosphere.
Leave the upper center of the image calm and uncluttered for overlay text. No people, no hands, no feet, no text, no logos, no compass.
Photorealistic cinematic matte painting, ultra-detailed, 16:9.
```

## 8. 豊かな未来の人生（5.6〜6.6秒：LEVEL UP）

- 構図：カメラが空へ上昇し、全景を見下ろす。白い未来都市、緑、水、夜明けの海。LEVEL UP は HTML で重ねる。
- 解像度：同上。上昇するので**縦に長い画像**（16:9 なら 5120×5760 など、上下2枚に分けて生成してつなぐ）。

**プロンプト**
```
A breathtaking aerial view rising above a harmonious, prosperous future city at sunrise: white elegant architecture with gold accents,
abundant green parks, clear rivers and a calm sea, gentle clouds drifting below, a warm golden sun rising on the horizon,
navy sky turning to gold. Peaceful, abundant, hopeful. No people visible, no text, no logos, no compass.
Photorealistic cinematic matte painting, ultra-detailed, very wide 16:9.
```

## 9. NEXT QUEST と HOME へのつながり（6.6〜7.0秒）

- 構図：光がやわらかく白へ収束し、HOME 画面の背景（白・淡いゴールドのグラデーション）へ自然につながる。画像よりも**HTML のグラデーション**で作る方がきれいに HOME へつながるため、画像は「光の帯」1 枚のみ。
- 解像度：16:9 5120×2880 ／ 3:4 3072×4096（透明背景）

**プロンプト**
```
Soft horizontal streaks and a gentle bloom of warm golden and white light converging toward the center, fading into pure white
at the edges, very soft and elegant, like the moment light settles. Transparent background, no objects, no text, no logos.
Ultra-smooth gradients, 16:9.
```

---

## 受け取り後の確認（素材チェック）

1. 解像度：横 5120×2880 / 縦 3072×4096 か、レイヤー分けで同等の画素密度があるか。
2. 人物・手・足・文字・ロゴ・コンパスが入っていないか（拡大して全面を確認）。
3. 本（1・2）は同じカメラ角度か。ずれていたら Blender の 3D 本で置き換える（ハイブリッド方式）。
4. 生成サービスの利用規約で商用利用できるか（ChatGPT の画像は利用規約上、利用者に権利が帰属。最新の規約を発注者が確認）。
