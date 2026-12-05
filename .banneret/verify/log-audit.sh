#!/bin/sh
# Journey 3: keep a decision log in a fresh git repo and audit it.
# Usage: VERIFY_EVIDENCE=<dir outside the copy> sh log-audit.sh [pointer]   (pointer: a.txt:2)
JOURNEY=log-audit
. "$(dirname "$0")/lib.sh"
pointer=${1:-a.txt:2}
repo="$work/repo"
log="$repo/.banneret/runs/2026-01-01-journey.tsv"
tab=$(printf '\t')

step git init -q "$repo"
printf 'one\ntwo\n' > "$repo/a.txt" || crash "cannot write a.txt"
step git -C "$repo" add a.txt
step git -C "$repo" -c user.name=journey -c user.email=journey@localhost commit -qm init
sha=$(git -C "$repo" rev-parse HEAD) || crash "no HEAD"

step node "$root/bin/banneret.js" log "$log" spec "froze the spec" "journey start" "commit $sha" frozen > /dev/null
step node "$root/bin/banneret.js" log "$log" build "a${tab}tab" "a
newline" "$pointer" green > /dev/null
step cp "$log" "$evidence/log.tsv"
git -C "$repo" status --porcelain --ignored > "$evidence/git-status.txt" || crash "git status failed"

check "runs/ is git-ignored" test -f "$repo/.banneret/runs/.gitignore"
check "git status shows .banneret/ only as ignored" test "$(cat "$evidence/git-status.txt")" = '!! .banneret/'
check "header plus 2 rows of 6 cells" awk -F '\t' 'NF != 6 { bad = 1 } END { exit bad || NR != 3 }' "$log"
check "banneret audit exits 0" sh -c 'node "$1" audit "$2" > "$3"' audit "$root/bin/banneret.js" "$log" "$evidence/audit.txt"

finish
