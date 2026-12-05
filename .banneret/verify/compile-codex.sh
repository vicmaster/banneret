#!/bin/sh
# Journey: compile for Codex into a project that already has an AGENTS.md, twice.
# Usage: compile-codex.sh <evidence-dir> [target]   (target defaults to codex)
set -eu
evidence=${1:?usage: compile-codex.sh <evidence-dir> [target]}
target=${2:-codex}
root=$(cd "$(dirname "$0")/../.." && pwd)
out=$(mktemp -d "${TMPDIR:-/tmp}/banneret-journey.XXXXXX")
trap 'rm -rf "$out"' EXIT

mkdir -p "$evidence"
printf '# My project\n\nKeep this line.\n' > "$out/AGENTS.md"
node "$root/bin/banneret.js" compile --target "$target" --out "$out" > "$evidence/compile-1.txt"
node "$root/bin/banneret.js" compile --target "$target" --out "$out" > "$evidence/compile-2.txt"
cp -R "$out/." "$evidence/compiled"

for f in agents/scout.toml agents/verifier.toml agents/cold-reader.toml banneret/verify-recipe.md; do
  [ -f "$out/.codex/$f" ] || { echo "missing .codex/$f" >&2; exit 1; }
done
grep -q '^sandbox_mode = "read-only"$' "$out/.codex/agents/scout.toml" || { echo "scout is not read-only" >&2; exit 1; }
grep -q 'Keep this line.' "$out/AGENTS.md" || { echo "AGENTS.md lost the user's content" >&2; exit 1; }
[ "$(grep -c 'banneret:pipeline' "$out/AGENTS.md")" -eq 2 ] || { echo "managed block is not exactly one" >&2; exit 1; }
[ "$(grep -c 'follow .codex/banneret/verify-recipe.md' "$out/AGENTS.md")" -eq 1 ] || { echo "recipe pointer is not exactly one" >&2; exit 1; }

echo "compile-codex ok: user content kept, one managed block, evidence in $evidence"
