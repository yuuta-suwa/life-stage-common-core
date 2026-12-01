"""scripts/visuals/out/*.png → public/visuals/*.webp（PC 用 2400px と スマホ用 1200px）。python3 scripts/visuals/build.py"""
from PIL import Image
import os
OUT = "scripts/visuals/out"; DST = "public/visuals"
os.makedirs(DST, exist_ok=True)
for name, alpha in [("sky", False), ("mountains", True), ("clouds", True)]:
    im = Image.open(f"{OUT}/{name}.png").convert("RGBA" if alpha else "RGB")
    for w, suffix in [(2400, ""), (1200, "-sm")]:
        x = im if w == im.width else im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
        x.save(f"{DST}/{name}{suffix}.webp", "WEBP", quality=80 if not alpha else 82, method=6)
for f in sorted(os.listdir(DST)):
    print(f, os.path.getsize(f"{DST}/{f}") // 1024, "KB")
