#!/usr/bin/env bash
# 連番 → MP4（H.264、yuv420p、faststart）と 3 段比較動画。使い方：bash scripts/encode.sh out
set -euo pipefail
O=${1:-out}
for m in a3d a25 ahy; do
  ffmpeg -y -loglevel error -framerate 30 -i $O/$m/f_%04d.png -c:v libx264 -crf 16 -preset slow -pix_fmt yuv420p -movflags +faststart $O/$m.mp4
done
ffmpeg -y -loglevel error -i $O/a3d.mp4 -i $O/a25.mp4 -i $O/ahy.mp4 -filter_complex "[0][1][2]vstack=3" -c:v libx264 -crf 18 -pix_fmt yuv420p $O/compare.mp4
# 本番用の例（4K・HEVC。iPad / Mac の Safari 向け。未検証）
# ffmpeg -framerate 30 -i $O/final/f_%04d.png -c:v libx265 -crf 20 -tag:v hvc1 -pix_fmt yuv420p -movflags +faststart final_4k.mp4
ls -la $O/*.mp4
