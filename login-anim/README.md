# login-anim｜ログインアニメーション制作パッケージ

LIFE STAGE Program のログイン演出（Ver.6.0 / 6.1 指示書：7 秒・一人称で APP00〜03 を巡る物語）を、
**追加費用 0 円**で、別の環境（発注者の Mac の Claude Code など）でも続きから作れるようにまとめた一式です。

| ファイル | 内容 |
|---|---|
| `CLAUDE.md` | このフォルダで作業する AI への指示（本番反映禁止・0 円・禁止事項） |
| `STATUS.md` | 現在の進捗・環境ごとの実測・3 方式の比較・未解決事項 |
| `SPEC.md` | 開発仕様（7 秒の絵コンテ・品質目標・方式・組み込み方） |
| `ASSETS.md` | 素材一覧（9 カテゴリ）と ChatGPT 等で使える生成プロンプト |
| `RENDER.md` | レンダリング設定・実行コマンド・テスト手順 |
| `scripts/book_poc.py` | Blender 制作スクリプト（本・台座・空・カメラ・光。外部素材なし） |
| `scripts/comp.py` | 映像合成スクリプト（2.5D／ハイブリッド、PIL + numpy） |
| `scripts/ui.html` / `scripts/ui.cjs` | HTML の文字・Login ボタン層を透明 PNG 連番にする（Playwright） |
| `scripts/encode.sh` | 連番 → MP4（H.264）と 3 方式の比較動画 |

## すぐ試す（約 15 分・720p）

```bash
cd login-anim && bash scripts/run_poc.sh 1280 720
```

出力は `login-anim/out/`（コミットしない）。詳しくは `RENDER.md`。
