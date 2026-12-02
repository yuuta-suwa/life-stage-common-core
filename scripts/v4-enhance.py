# Ver.4.0 絵コンテ画像の高画質化（発注者提供 GIF → public/v4）。実行：GIF の各コマを src0〜7.png に書き出したフォルダで python3 scripts/v4-enhance.py <出力先>
# 処理：コマ 0・1 の紋章・文字・ボタンを消す（HTML/SVG で描き直すため）→ GIF の粒を弱く除去 → 2 倍／4 倍に拡大 → 輪郭を締める。外部サービス・AI モデルは使わない（OpenCV のみ）。
import cv2, numpy as np, sys
def text_mask(img):
    h, w = img.shape[:2]
    m = np.zeros((h, w), np.uint8)
    reg = img[4:127, 128:443].astype(np.int16)
    b, g, r = reg[..., 0], reg[..., 1], reg[..., 2]
    lum = (0.299 * r + 0.587 * g + 0.114 * b)
    gold = (r - b > 38) & (r > 120)
    navy = (lum < 205) & (b >= r - 5)
    sub = ((gold | navy)).astype(np.uint8) * 255
    m[4:127, 128:443] = sub
    m = cv2.dilate(m, np.ones((3, 3), np.uint8), iterations=2)
    return m
def pill_mask(img, grow=0):
    m = np.zeros(img.shape[:2], np.uint8)
    cv2.ellipse(m, (279, 264), (108 + grow, 28 + grow), 0, 0, 360, 255, -1)
    cv2.rectangle(m, (205 - grow, 236 - grow), (353 + grow, 292 + grow), 255, -1)
    return m
def enhance(img, scale):
    # GIF の粒（ディザ）だけを弱く取り、拡大後に輪郭を少し締める（油絵のような質感にしない）
    d = cv2.fastNlMeansDenoisingColored(img, None, 2, 3, 5, 11)
    d = cv2.addWeighted(d, 0.75, img, 0.25, 0)
    up = cv2.resize(d, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
    blur = cv2.GaussianBlur(up, (0, 0), 0.8 * scale)
    return cv2.addWeighted(up, 1.55, blur, -0.55, 0)
out = sys.argv[1]
base_mask = None
for i in range(8):
    img = cv2.imread(f"src{i}.png")
    if i in (0, 1):
        if base_mask is None: base_mask = text_mask(img)
        mask = cv2.bitwise_or(base_mask, pill_mask(img, 16 if i == 1 else 12))
        img = cv2.inpaint(img, mask, 6, cv2.INPAINT_TELEA)
        # 消した跡のむらを、ぼかしてなじませる（境目はなだらかに）
        soft = cv2.GaussianBlur(cv2.dilate(mask, np.ones((5, 5), np.uint8), iterations=2), (0, 0), 4).astype(np.float32)[..., None] / 255
        img = (img * (1 - soft) + cv2.GaussianBlur(img, (0, 0), 3.5) * soft).astype(np.uint8)
        cv2.imwrite(f"clean{i}.png", img)
    for s, suf in ((4, "@2"), (2, "")):
        e = enhance(img, s)
        cv2.imwrite(f"{out}/f{i}{suf}.webp", e, [cv2.IMWRITE_WEBP_QUALITY, 86])
    print("frame", i)
