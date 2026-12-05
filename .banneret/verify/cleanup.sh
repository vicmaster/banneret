#!/bin/sh
# Cleanup: delete the scratch copy, keep the evidence, and fail if a journey left a temp dir.
# Usage: cleanup.sh <scratch-copy> <evidence-dir>
set -eu
copy=${1:?usage: cleanup.sh <scratch-copy> <evidence-dir>}
evidence=${2:?usage: cleanup.sh <scratch-copy> <evidence-dir>}
copy=$(cd "$copy" && pwd)
evidence=$(cd "$evidence" && pwd)

case "$evidence/" in "$copy"/*) echo "evidence is inside the scratch copy; move it first" >&2; exit 1 ;; esac
[ -f "$copy/bin/banneret.js" ] || { echo "$copy is not a banneret copy; not deleting it" >&2; exit 1; }
rm -rf -- "$copy"

[ -n "$(ls -A "$evidence")" ] || { echo "evidence dir is empty" >&2; exit 1; }
left=$(ls -d "${TMPDIR:-/tmp}"/banneret-journey.* 2>/dev/null || true)
[ -z "$left" ] || { echo "journey temp dirs left behind: $left" >&2; exit 1; }
echo "cleanup ok: copy removed, evidence kept in $evidence"
