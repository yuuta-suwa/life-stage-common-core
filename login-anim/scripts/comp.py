"""2.5D / ハイブリッド 合成スクリプト（PIL + numpy、追加費用0円）
python3 comp.py <mode> <W> <H> <outdir> <assetdir> [uidir]
 mode = 25d    : 高解像度静止画（背景・閉じた本・開いた本）を 2.5D で動かす
        hybrid : 背景は高解像度静止画、本は 3D レンダー（RGBA 連番）、UI は HTML（RGBA 連番）
素材（assetdir）:
  plate.png  背景（空・床・遠景）  closed.png / open.png  本（透明背景）
  book/f_0001.png …  3D の本（hybrid のみ）
"""
import sys, os, math, time
import numpy as np
from PIL import Image

mode, W, H, OUT, A = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4], sys.argv[5]
UI = sys.argv[6] if len(sys.argv) > 6 else None
os.makedirs(OUT, exist_ok=True)
FPS, N = 30, 60


def ease(t):
    t = max(0.0, min(1.0, t)); return t * t * (3 - 2 * t)


def load(p, rgba=False):
    return Image.open(p).convert("RGBA" if rgba else "RGB")


plate = load(f"{A}/plate.png")
if mode == "25d":
    closed, opened = load(f"{A}/closed.png", True), load(f"{A}/open.png", True)
# 光の出どころ（綴じ目）：開いた本の最も明るい点を素材から求める（手入力の座標を持たない）
ref = load(f"{A}/open.png", True) if mode == "25d" else load(f"{A}/book/f_0050.png", True)
lum = np.asarray(ref.convert("L"), np.float32) * (np.asarray(ref)[..., 3] > 0)
ys, xs = np.nonzero(lum >= lum.max() * 0.97)
GX, GY = xs.mean() / ref.width, ys.mean() / ref.height   # 0..1 の正規化座標


def view(img, zoom, cx, cy, size):
    """img を (cx,cy)（0..1）中心に zoom 倍で切り出して size に。高解像度素材から直接リサンプルするので拡大劣化を最小化"""
    iw, ih = img.size
    cw, ch = iw / zoom, ih / zoom
    x0 = min(max(cx * iw - cw / 2, 0), iw - cw); y0 = min(max(cy * ih - ch / 2, 0), ih - ch)
    return img.resize(size, Image.LANCZOS, box=(x0, y0, x0 + cw, y0 + ch))


rng = np.random.default_rng(7)
P = 260
seed = dict(x=rng.normal(0, 0.05, P), vy=rng.uniform(0.25, 0.7, P), vx=rng.normal(0, 0.12, P), t0=rng.uniform(0.6, 1.9, P),
            r=rng.uniform(0.0025, 0.008, P), life=rng.uniform(0.6, 1.2, P), gold=rng.random(P) < 0.72)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)


def fx_layer(t, gx, gy, zoom):
    """光（放射グロー）と光の粒を加算用の float 配列で返す"""
    f = np.zeros((H, W, 3), np.float32)
    lit = ease((t - 0.9) / 0.8)
    pulse = (0.5 + 0.5 * math.sin(t * 18)) * 0.25 if t < 0.5 else 0
    s = (pulse + lit) * min(zoom, 2.5)
    if s > 0:
        d2 = ((xx - gx * W) / W) ** 2 + ((yy - gy * H) / W) ** 2
        g = np.exp(-d2 / (0.004 + 0.05 * lit)) * 0.9 * s + np.exp(-d2 / 0.0008) * 1.4 * s
        f += g[..., None] * np.array([1.0, 0.82, 0.52], np.float32)
    for i in range(P):
        a = t - seed["t0"][i]
        if a < 0 or a > seed["life"][i]: continue
        u = a / seed["life"][i]
        px = (gx + (seed["x"][i] + seed["vx"][i] * a) * zoom) * W
        py = (gy - seed["vy"][i] * a * zoom) * H
        r = seed["r"][i] * W * zoom ** 0.5
        al = (u / 0.2 if u < 0.2 else 1 - (u - 0.2) / 0.8) * 0.9
        x0, x1, y0, y1 = int(max(px - 3 * r, 0)), int(min(px + 3 * r, W)), int(max(py - 3 * r, 0)), int(min(py + 3 * r, H))
        if x0 >= x1 or y0 >= y1: continue
        b = np.exp(-(((xx[y0:y1, x0:x1] - px) ** 2 + (yy[y0:y1, x0:x1] - py) ** 2) / (r * r))) * al
        c = np.array([1.0, 0.86, 0.55] if seed["gold"][i] else [0.85, 0.93, 1.0], np.float32)
        f[y0:y1, x0:x1] += b[..., None] * c
    return f


def over(dst, src):
    a = np.asarray(src, np.float32)[..., 3:4] / 255
    return dst * (1 - a) + np.asarray(src, np.float32)[..., :3] / 255 * a


t_all = time.time()
for fi in range(1, N + 1):
    t = fi / FPS
    if mode == "25d":
        # カメラ：ゆっくり寄る → 1.35 秒から綴じ目へ突入（背景は視差で遅く）
        z = 1 + 0.08 * ease(t / 1.4) + 2.2 * ease((t - 1.35) / 0.65) ** 2
        cx, cy = 0.5 + (GX - 0.5) * ease((t - 0.3) / 1.6), 0.5 + (GY - 0.5) * ease((t - 0.3) / 1.6)
        bg = np.asarray(view(plate, 1 + (z - 1) * 0.45, cx, cy, (W, H)), np.float32) / 255
        o = ease((t - 0.5) / 1.0)
        bc, bo = view(closed, z, cx, cy, (W, H)), view(opened, z, cx, cy, (W, H))
        img = over(bg, Image.blend(bc, bo, o))
        gx, gy = 0.5 + (GX - cx) * z, 0.5 + (GY - cy) * z
    else:
        # 背景だけ静止画を動かし、本は 3D レンダー（カメラ移動込み）を重ねる
        z = 1 + 0.05 * ease(t / 1.4) + 0.6 * ease((t - 1.35) / 0.65)
        bg = np.asarray(view(plate, z, 0.5, 0.5, (W, H)), np.float32) / 255
        book = load(f"{A}/book/f_{fi:04d}.png", True).resize((W, H), Image.LANCZOS)
        img = over(bg, book)
        b = np.asarray(book.convert("L"), np.float32) * (np.asarray(book)[..., 3] > 0)
        ys, xs = np.nonzero(b >= max(b.max() * 0.97, 1))
        gx, gy = (xs.mean() / W, ys.mean() / H) if len(xs) else (0.5, 0.6)
    img = img + fx_layer(t, gx, gy, z if mode == "25d" else 1 + (z - 1) * 2)
    wv = ease((t - 1.78) / 0.22)
    img = img * (1 - wv) + np.array([1.0, 0.97, 0.90]) * wv
    out = Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8))
    if UI and os.path.exists(f"{UI}/u_{fi:04d}.png"):
        u = load(f"{UI}/u_{fi:04d}.png", True).resize((W, H), Image.LANCZOS)
        out = Image.alpha_composite(out.convert("RGBA"), u).convert("RGB")
    out.save(f"{OUT}/f_{fi:04d}.png")
dt = time.time() - t_all
print(f"COMP_SECONDS {dt:.1f} per_frame={dt / N:.2f} {W}x{H} mode={mode} gutter=({GX:.3f},{GY:.3f})")
