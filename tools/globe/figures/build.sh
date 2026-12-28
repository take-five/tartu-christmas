#!/bin/bash
# Builds figures and publishes them in public/globe/figures. Usage: tools/globe/figures/build.sh <work folder> <id> ...
set -e
here=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$1"
work=$(cd "$1" && pwd)
shift
blender=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
public=$here/../../../public/globe/figures
mkdir -p "$public"
node "$here/joints.mjs" > "$work/joints.json"
# One at a time, because each one fills the graphics chip for a minute or two.
for id in "$@"; do
  nice -n 10 "$blender" -b --factory-startup --python-exit-code 1 -P "$here/figure.py" -- "$work/joints.json" "$id" build "$work" < /dev/null > "$work/$id.log" 2>&1 || { tail -20 "$work/$id.log"; exit 1; }
  grep "^$id:" "$work/$id.log"
  gzip -9nc "$work/$id.bin" > "$public/$id.bin.gz"
  cwebp -quiet -sharp_yuv -m 6 -q 70 "$work/$id.png" -o "$public/$id.webp"
  # Thick fur makes a large picture, and the limit for a figure is 1 MB.
  if [ "$(wc -c < "$public/$id.webp")" -gt 750000 ]; then cwebp -quiet -sharp_yuv -m 6 -q 50 "$work/$id.png" -o "$public/$id.webp"; fi
done
ls -l "$public"
