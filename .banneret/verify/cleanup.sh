#!/bin/sh
# Cleanup: delete the scratch copy, keep the evidence, and fail if a journey left a temp dir.
# Usage: COPY=... VERIFY_EVIDENCE=... sh "$COPY/.banneret/verify/cleanup.sh"   (run from outside the copy)
set -u
copy=$(cd "${COPY:?COPY is not set}" && pwd -P) || exit 1
evidence=$(cd "${VERIFY_EVIDENCE:?VERIFY_EVIDENCE is not set}" && pwd -P) || exit 1

case "$evidence/" in "$copy"/*) echo "evidence is inside the scratch copy; move it first" >&2; exit 1 ;; esac
[ -f "$copy/bin/banneret.js" ] || { echo "$copy is not a banneret copy; not deleting it" >&2; exit 1; }
rm -rf -- "$copy"

[ -n "$(ls -A "$evidence")" ] || { echo "evidence dir is empty" >&2; exit 1; }
left=$(find "${TMPDIR:-/tmp}" -maxdepth 1 -name 'banneret-journey.*' 2>/dev/null)
[ -z "$left" ] || { echo "journey temp dirs left behind: $left" >&2; exit 1; }
echo "cleanup ok: copy removed, evidence kept in $evidence"
