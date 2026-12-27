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
  # The colour must stay where alpha is 0, because alpha is the share of the dye.
  cwebp -quiet -exact -sharp_yuv -m 6 -q 86 -alpha_q 80 "$work/$id.png" -o "$public/$id.webp"
  cwebp -quiet -sharp_yuv -m 6 -q 84 "$work/$id-n.png" -o "$public/$id-relief.webp"
done
ls -l "$public"
