#!/bin/sh
# Journey 1: compile for Claude Code into an empty project, twice, and check what lands.
# Usage: VERIFY_EVIDENCE=<dir outside the copy> sh compile-claude.sh [target]   (target: claude)
JOURNEY=compile-claude
. "$(dirname "$0")/lib.sh"
target=${1:-claude}

step node "$root/bin/banneret.js" compile --target "$target" --out "$work" > "$evidence/compile-1.txt"
step node "$root/bin/banneret.js" compile --target "$target" --out "$work" > "$evidence/compile-2.txt"
(cd "$work" && find . -type f | sort) > "$evidence/files.txt" || crash "cannot list $work"
step cp -R "$work/." "$evidence/compiled"

for f in agents/scout.md agents/verifier.md agents/cold-reader.md commands/pipeline.md commands/verify-recipe.md; do
  check ".claude/$f exists" test -f "$work/.claude/$f"
done
check "scout is on model: haiku" grep -q '^model: haiku$' "$work/.claude/agents/scout.md"
check "verify-recipe command takes \$ARGUMENTS" grep -q 'ARGUMENTS' "$work/.claude/commands/verify-recipe.md"
check "exactly 5 files land" test "$(wc -l < "$evidence/files.txt")" -eq 5
check "the second compile writes the same files" cmp -s "$evidence/compile-1.txt" "$evidence/compile-2.txt"

finish
