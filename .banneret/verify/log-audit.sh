#!/bin/sh
# Journey: keep a decision log in a fresh git repo and audit it.
# Usage: log-audit.sh <evidence-dir> [pointer]   (pointer defaults to a.txt:2, a line that exists)
set -eu
evidence=${1:?usage: log-audit.sh <evidence-dir> [pointer]}
pointer=${2:-a.txt:2}
root=$(cd "$(dirname "$0")/../.." && pwd)
repo=$(mktemp -d "${TMPDIR:-/tmp}/banneret-journey.XXXXXX")
trap 'rm -rf "$repo"' EXIT

mkdir -p "$evidence"
git -C "$repo" init -q
printf 'one\ntwo\n' > "$repo/a.txt"
git -C "$repo" add a.txt
git -C "$repo" -c user.name=journey -c user.email=journey@localhost commit -qm init
sha=$(git -C "$repo" rev-parse HEAD)
log="$repo/.banneret/runs/2026-01-01-journey.tsv"

node "$root/bin/banneret.js" log "$log" spec "froze the spec" "journey start" "commit $sha" frozen > /dev/null
node "$root/bin/banneret.js" log "$log" build "a	tab" "a
newline" "$pointer" green > /dev/null
cp "$log" "$evidence/log.tsv"
git -C "$repo" status --porcelain --ignored > "$evidence/git-status.txt"

[ -f "$repo/.banneret/runs/.gitignore" ] || { echo "runs dir is not git-ignored" >&2; exit 1; }
[ -z "$(git -C "$repo" status --porcelain)" ] || { echo "log shows up in git status" >&2; exit 1; }
awk -F '\t' 'NF != 6 { bad = 1 } END { exit bad }' "$log" || { echo "a row does not have 6 cells" >&2; exit 1; }
[ "$(wc -l < "$log")" -eq 3 ] || { echo "expected header + 2 rows" >&2; exit 1; }

node "$root/bin/banneret.js" audit "$log" > "$evidence/audit.txt"
echo "log-audit ok: $(tail -1 "$evidence/audit.txt"), evidence in $evidence"
