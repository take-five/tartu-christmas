#!/bin/bash
# Builds people without a coat and a hat, for rooms. Usage: tools/people/indoors.sh <work folder> <id> ...
# People without `indoors` in people.json are left out. The results are <work folder>/final/<id>-in.glb.gz.
set -e
here=$(cd "$(dirname "$0")" && pwd)
work=$(cd "$1" && pwd)
shift
blender=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
mkdir -p "$work/work" "$work/final"
for id in "$@"; do
  grep -q "\"$id\": {\"indoors\"" "$here/people.json" || continue
  log=$work/work/$id-in.log
  "$blender" -b --factory-startup --python-exit-code 1 -P "$here/indoors.py" -- "$work" "$id" > "$log" 2>&1 || { echo "failed: $log"; grep -E 'Error|, line' "$log"; exit 1; }
  node "$here/pack.mjs" "$work" "$id-in"
  gzip -9nc "$work/final/$id-in.glb" > "$work/final/$id-in.glb.gz"
done
