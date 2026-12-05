#!/bin/sh
# Journey 2: compile for Codex into a project that already has an AGENTS.md, twice.
# Usage: VERIFY_EVIDENCE=<dir outside the copy> sh compile-codex.sh [target]   (target: codex)
JOURNEY=compile-codex
. "$(dirname "$0")/lib.sh"
target=${1:-codex}

printf '# My project\n\nKeep this line.\n' > "$work/AGENTS.md" || crash "cannot seed AGENTS.md"
step node "$root/bin/banneret.js" compile --target "$target" --out "$work" > "$evidence/compile-1.txt"
step node "$root/bin/banneret.js" compile --target "$target" --out "$work" > "$evidence/compile-2.txt"
step cp -R "$work/." "$evidence/compiled"

for f in agents/scout.toml agents/verifier.toml agents/cold-reader.toml banneret/verify-recipe.md; do
  check ".codex/$f exists" test -f "$work/.codex/$f"
done
check "scout is sandboxed read-only" grep -q '^sandbox_mode = "read-only"$' "$work/.codex/agents/scout.toml"
check "AGENTS.md keeps the user's line" grep -q 'Keep this line.' "$work/AGENTS.md"
check "exactly one managed block" test "$(grep -c 'banneret:pipeline' "$work/AGENTS.md")" -eq 2
check "exactly one recipe pointer" test "$(grep -c 'follow .codex/banneret/verify-recipe.md' "$work/AGENTS.md")" -eq 1

finish
