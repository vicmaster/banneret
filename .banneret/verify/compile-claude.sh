#!/bin/sh
# Journey: compile for Claude Code into an empty project, twice, and check what lands.
# Usage: compile-claude.sh <evidence-dir> [target]   (target defaults to claude)
set -eu
evidence=${1:?usage: compile-claude.sh <evidence-dir> [target]}
target=${2:-claude}
root=$(cd "$(dirname "$0")/../.." && pwd)
out=$(mktemp -d "${TMPDIR:-/tmp}/banneret-journey.XXXXXX")
trap 'rm -rf "$out"' EXIT

mkdir -p "$evidence"
node "$root/bin/banneret.js" compile --target "$target" --out "$out" > "$evidence/compile-1.txt"
node "$root/bin/banneret.js" compile --target "$target" --out "$out" > "$evidence/compile-2.txt"
(cd "$out" && find . -type f | sort) > "$evidence/files.txt"
cp -R "$out/." "$evidence/compiled"

for f in agents/scout.md agents/verifier.md agents/cold-reader.md commands/pipeline.md commands/verify-recipe.md; do
  [ -f "$out/.claude/$f" ] || { echo "missing .claude/$f" >&2; exit 1; }
done
grep -q '^model: haiku$' "$out/.claude/agents/scout.md" || { echo "scout is not on the cheap model" >&2; exit 1; }
grep -q 'ARGUMENTS' "$out/.claude/commands/verify-recipe.md" || { echo "verify-recipe command takes no arguments" >&2; exit 1; }
[ "$(wc -l < "$evidence/files.txt")" -eq 5 ] || { echo "expected 5 files, got $(wc -l < "$evidence/files.txt")" >&2; exit 1; }

echo "compile-claude ok: 5 files, evidence in $evidence"
