#!/usr/bin/env bash
# 2 秒 PoC を 3 方式（A 3D / B 2.5D / C ハイブリッド）で作る。使い方：bash scripts/run_poc.sh [W] [H] [SPP]
set -euo pipefail
cd "$(dirname "$0")/.."
W=${1:-1280}; H=${2:-720}; S=${3:-16}; O=out; mkdir -p $O/a3d $O/as/book
B="blender -b -P scripts/book_poc.py --"
$B anim  $W $H $S $O/a3d/f_ 1 60      | grep RENDER_SECONDS            # A：全部 3D
$B plate 3840 2160 $S $O/as/plate.png 1 60 1 | grep RENDER_SECONDS   # 背景（4K 静止画）
$B book  3840 2160 $S $O/as/closed_ 1 1 1    | grep RENDER_SECONDS   # 閉じた本（4K・透明）
$B book  3840 2160 $S $O/as/open_ 50 50 1    | grep RENDER_SECONDS   # 開いた本（4K・透明）
mv $O/as/closed_0001.png $O/as/closed.png; mv $O/as/open_0050.png $O/as/open.png
$B book  $W $H $S $O/as/book/f_ 1 60  | grep RENDER_SECONDS            # C：本だけ 3D（透明）
node scripts/ui.cjs $W $H $O/ui                                         # HTML の UI 層
python3 scripts/comp.py 25d    $W $H $O/a25 $O/as $O/ui                 # B
python3 scripts/comp.py hybrid $W $H $O/ahy $O/as $O/ui                 # C
bash scripts/encode.sh $O
