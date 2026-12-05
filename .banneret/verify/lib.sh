# Shared by the journey scripts. A journey sets JOURNEY, sources this file, runs its
# steps with `step` (a failure is a crash: exit 2) and its checks with `check` (a failure
# is exit 1), then calls `finish`, which writes result.txt and exits 0, 1 or 2.
set -u
root=$(cd "$(dirname "$0")/../.." && pwd -P)
failed=''
evidence=''

crash() {
  echo "CRASH  $*" >&2
  if [ -n "$evidence" ]; then printf 'exit 2\ncrash: %s\n' "$*" > "$evidence/result.txt"; fi
  exit 2
}

step() { "$@" || crash "step failed: $*"; }

check() {
  label=$1
  shift
  if "$@"; then echo "PASS  $label"; else echo "FAIL  $label"; failed="$failed$label; "; fi
}

[ -n "${VERIFY_EVIDENCE:-}" ] || crash "VERIFY_EVIDENCE is not set: point it at a directory outside $root"
mkdir -p "$VERIFY_EVIDENCE" || crash "cannot create $VERIFY_EVIDENCE"
base=$(cd "$VERIFY_EVIDENCE" && pwd -P) || crash "cannot enter $VERIFY_EVIDENCE"
case "$base/" in "$root"/*) crash "VERIFY_EVIDENCE ($base) is inside the copy $root" ;; esac
evidence="$base/$JOURNEY"
rm -rf -- "$evidence" && mkdir -p "$evidence" || crash "cannot reset $evidence"

# The work dir is the marker: every file and process the journey makes sits under it.
work=$(mktemp -d "${TMPDIR:-/tmp}/banneret-journey.XXXXXX") || crash "mktemp failed"
trap 'rm -rf -- "$work"' EXIT

# One line here: no journey starts a long-lived process, so nothing should name the work dir.
no_process_names_work_dir() { ! ps -axo command= | grep -F -- "$work" | grep -v grep > /dev/null; }

finish() {
  check "no process names the work dir" no_process_names_work_dir
  if [ -z "$failed" ]; then code=0; else code=1; fi
  { echo "exit $code"; [ -z "$failed" ] || echo "failed: $failed"; } > "$evidence/result.txt"
  echo "JOURNEY $JOURNEY exit $code"
  exit "$code"
}
