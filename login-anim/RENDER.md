# RENDER｜レンダリング設定・実行コマンド・テスト手順

## 1. 準備（すべて無料）

### Mac（推奨）
```bash
brew install --cask blender
```
```bash
brew install ffmpeg node python
```
```bash
pip3 install numpy pillow
```
```bash
npm i -g playwright && npx playwright install chromium
```
- Blender は 4.2 以降（EEVEE Next）。`Edit > Preferences > System` で Metal（GPU）を選ぶ。スクリプトは Blender 4.0 の EEVEE（Legacy）設定で書いてあるため、
  4.2 以降では `scene.render.engine = "BLENDER_EEVEE_NEXT"` に変え、`use_bloom` などの Legacy 専用設定を外す（4.2 で bloom は合成の Glare ノードで行う）。**未検証**。

### Linux（このクラウドで実施した手順）
```bash
apt-get install -y blender ffmpeg libegl1 libgl1-mesa-dri libegl-mesa0
```
- `libegl1` などが無いと EEVEE が `Couldn't open libEGL.so.1` で止まる。入れるとソフトウェア GL（llvmpipe）で動く。

## 2. レンダリング設定（`scripts/book_poc.py`）

| 項目 | 試作の値 | 最終の目安 |
|---|---|---|
| エンジン | EEVEE（4.0 Legacy） | Mac：EEVEE Next（Metal）。質感を上げるなら本だけ Cycles（Metal、128 サンプル＋デノイズ） |
| サンプル | 16 | 64〜128 |
| 解像度 | 1280×720（試作）／3840×2160（素材） | iPad 4096×3072・3072×4096、Mac 3840×2400、iPhone 1440×3120 |
| fps | 30 | 30（60 にする場合はフレーム数 2 倍） |
| 色 | Filmic / Medium High Contrast | 同じ（4.x では AgX も比較） |
| ブルーム | 閾値 0.9・強さ 0.12・半径 6.5 | 同等 |
| 背景 | 透明（`book` モード） | ハイブリッドでは本だけ透明で書き出す |

使い方：`blender -b -P scripts/book_poc.py -- <mode> <W> <H> <samples> <出力接頭辞> [開始F] [終了F] [カメラ固定F]`
- `anim`：全部 3D／`book`：本だけ透明背景／`plate`：背景だけ／`still`：1 枚
- 縦向き（iPad 縦・iPhone）はカメラの画角と位置を縦用に変える必要がある（**未実装**。`cam_d.lens` を 24 前後にし、本を画面下 1/3 に置く）。

## 3. 実行コマンド

```bash
bash login-anim/scripts/run_poc.sh 1280 720 16
```
```bash
bash login-anim/scripts/run_poc.sh 3840 2160 16
```
4K は CPU のみのクラウドで A 方式 60 フレーム約 71 分（実測 71 秒/フレームから）。Mac では大幅に短い見込み（未計測）。

## 4. テスト手順

1. **コマ確認**：`out/a3d/f_0001.png, 0015, 0030, 0045, 0060` を見て、0.5 秒で開き始め、1.5 秒で開き終わり、2.0 秒で光に入っているか。
2. **解像度**：`ffprobe -v error -show_entries stream=width,height,r_frame_rate out/ahy.mp4` で解像度と 30fps を確認。
3. **禁止事項**：人物・手・足・文字（動画内）・方位磁針ロゴが無いこと。参考 GIF の切り抜き・拡大を使っていないこと。
4. **拡大率**：元素材の画素 ÷ 表示画素 ≥ 1.0（寄る区間を含む）。`comp.py` の `view()` の切り出し幅で確認。
5. **実機**：iPad（横・縦）、iPhone、MacBook の Safari で `<video playsinline muted>` が自動再生し、粗さが見えないこと（**未検証**）。
6. **アプリ組み込み後**：`pnpm lint && pnpm typecheck && pnpm test && pnpm build` と `tests/e2e/v4.e2e.mjs`。本番反映は発注者の承認後のみ。
