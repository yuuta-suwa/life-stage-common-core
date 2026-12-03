"""Pattern 04「THE STORY OF MY LIFE」ログイン画面の背景素材を作る。
入力：発注者提供のモックアップ PNG（1672×941、iPad 画面部分 約1100×750 を使う）
処理：画面部分を切り出し → 焼き込みの紋章・タイトル・サブタイトル・Login を消す（画面側で HTML/SVG で描く）
      → 等倍（1091px）と 2 倍（Lanczos）を AVIF / WebP で書き出す。
使い方：python3 -I scripts/v5-book.py <mockup.png> <出力フォルダ>
"""
import sys, cv2, numpy as np
from PIL import Image, ImageFilter

src, out = sys.argv[1], sys.argv[2]
im = cv2.imread(src)[83 + 6:831 - 6 + 1, 82 + 6:1185 - 6 + 0]  # iPad 画面（ベゼル・角丸を除く）
h, w = im.shape[:2]
m = np.zeros((h, w), np.uint8)
yy, xx = np.ogrid[:h, :w]
for cx, cy in [(18, 18), (w - 19, 18), (18, h - 19), (w - 19, h - 19)]:
    q = ((xx < 18) | (xx > w - 19)) & ((yy < 18) | (yy > h - 19))
    m[q & ((xx - cx) ** 2 + (yy - cy) ** 2 > 14 ** 2)] = 255
o = 6
hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
reg = np.zeros_like(m)
for x0, y0, x1, y1 in [(525, 8, 668, 140), (268, 138, 928, 206), (262, 205, 930, 252)]:
    reg[y0 - o:y1 - o, x0 - o:x1 - o] = 255
v, s = hsv[..., 2].astype(int), hsv[..., 1].astype(int)
txt = ((v < 150) | (s > 70)) & (reg > 0)
m |= cv2.dilate(txt.astype(np.uint8) * 255, np.ones((7, 7), np.uint8))
m[216 - o:232 - o, 262 - o:930 - o] = 255  # サブタイトル左右の金の線
cv2.rectangle(m, (380 - o, 606 - o), (812 - o, 716 - o), 255, -1)  # Login ボタン
clean = cv2.inpaint(im, m, 9, cv2.INPAINT_TELEA)
img = Image.fromarray(cv2.cvtColor(clean, cv2.COLOR_BGR2RGB))
print("size", img.size)
x2 = img.resize((img.width * 2, img.height * 2), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=1.6, percent=40, threshold=2))
for name, pic in [("book", img), ("book@2", x2)]:
    pic.save(f"{out}/{name}.webp", quality=88, method=6)
    pic.save(f"{out}/{name}.avif", quality=70)
