#!/bin/bash
# Builds people from people.json. Usage: tools/people/build.sh <work folder> <id> ...
# The results are in <work folder>/final. Nothing in public/people changes.
set -e
here=$(cd "$(dirname "$0")" && pwd)
work=$(cd "$1" && pwd)
shift
blender=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
mkdir -p "$work/work" "$work/final"

# run <log> <script> <arguments>: the log of a failed step stays in <work folder>/work.
run() {
  local log=$work/work/$1.log script=$2
  shift 2
  "$blender" -b --factory-startup --python-exit-code 1 -P "$here/$script" -- "$@" > "$log" 2>&1 || { echo "failed: $log"; grep -E 'Error|, line' "$log"; return 1; }
}
export -f run
export blender here work

[ -f "$work/rb-hat/beanie.json" ] || run hat hat.py "$work"

# The bones of the clips give the place of the cup, so people come after the motions.
motions() {
  [ -f "$work/work/hold-$1.json" ] || { run "motions-$1" motions.py "$work" "$1" "$2" "$3" && run "hold-$1" hold.py "$work" "$1"; }
}
export -f motions
printf '%s\n' 'women Female_Adult_14 f' 'men Male_Adult_12 m' 'girls Female_Child_01 f' 'boys Male_Child_01 m' | xargs -P 3 -L 1 bash -c 'motions "$@"' _
node "$here/packMotions.mjs" "$work" women men girls boys

printf '%s\n' "$@" | xargs -P 3 -I{} bash -c 'run {} person.py "$work" {}'
node "$here/pack.mjs" "$work" "$@"
"$here/indoors.sh" "$work" "$@"
node "$here/sheet.mjs" "$work"
python3 -I "$here/manifest.py" "$work"
for file in "$work"/final/*.glb; do gzip -9nc "$file" > "$file.gz"; done
