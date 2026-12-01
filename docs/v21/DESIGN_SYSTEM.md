# DESIGN SYSTEM（BRIGHT CINEMATIC PREMIUM・試作）

## 色（`src/features/program/program.css` の `.ls-root`）
| トークン | 値 | 用途 |
|---|---|---|
| `--ls-white` | #FFFFFF | カード・入力 |
| `--ls-ivory` | #FAF8F3 | 下地 |
| `--ls-sky-50` | #EAF4FB | 淡青（選択・強調の背景） |
| `--ls-navy` | #14263D | 文字・主ボタン |
| `--ls-gold` | #C5A46D | 達成・装飾のみ（**文字には使わない**） |
| `--ls-gold-deep` | #8A6A33 | どうしても金系の文字が必要な場合（白地でコントラスト確保） |
| `--ls-sky` | #78B7DC | フォーカス枠・強調 |
| `--ls-sage` | #91B5A4 | 補助 |
| `--ls-dawn` | #F3D49B | 朝日 |
| `--ls-line` | #DCE5EC | 境界 |
| `--ls-sub` | #526477 | 補助文字 |
既存（`globals.css`）の navy #13294B・gold #B8975A は変えていない（管理画面・他アプリはそのまま）。

## 書体
英語の正式表記（小文字を含む「LIFE STAGE Program」「Login」）：Cormorant Garamond。英語の見出し（大文字）：Cinzel。日本語見出し：Noto Serif JP。本文：Noto Sans JP。すべて Google Fonts（OFL）を `next/font` で自前配信（CSP の `font-src 'self'` を維持）。

## 部品
ボタン（`ls-btn primary / gold / ghost`、高さ 44〜56px）、カード（`ls-card`・`ls-glass`）、進捗リング（`ls-ring`）、状態ピル（`ls-pill done / doing / none`）、地平線（`Horizon`）、光のコンパス（`Compass`）、アプリの象徴（`AppArt`：大樹・朝日・道・山頂）。

## 操作性
本文 16px、入力 16px（iOS の拡大防止）、タップ 44px 以上、フォーカス枠（淡青 3px）、iPhone は 1 列＋下部ナビ（安全領域対応）、PC は左ナビ・入力幅制限。320px から横スクロールなし（E2E で確認）。
