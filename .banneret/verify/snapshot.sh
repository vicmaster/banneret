#!/bin/sh
# Journey 4: snapshot uncommitted work in a fresh git repo, naming one untracked file.
# Usage: VERIFY_EVIDENCE=<dir outside the copy> sh snapshot.sh [path]   (path: new.txt)
JOURNEY=snapshot
. "$(dirname "$0")/lib.sh"
named=${1:-new.txt}
repo="$work/repo"

step git init -q "$repo"
printf 'one\n' > "$repo/a.txt" || crash "cannot write a.txt"
step git -C "$repo" add a.txt
step git -C "$repo" -c user.name=journey -c user.email=journey@localhost commit -qm init
printf 'changed\n' > "$repo/a.txt" && printf 'new\n' > "$repo/new.txt" && printf 'stray\n' > "$repo/stray.txt" || crash "cannot write files"

state() { git -C "$repo" rev-parse HEAD && git -C "$repo" status --porcelain && cksum < "$repo/.git/index"; }
state > "$evidence/state-before.txt" || crash "cannot read state"
sha=$(cd "$repo" && GIT_AUTHOR_NAME=journey GIT_AUTHOR_EMAIL=journey@localhost GIT_COMMITTER_NAME=journey \
  GIT_COMMITTER_EMAIL=journey@localhost node "$root/bin/banneret.js" snapshot "$named") || crash "snapshot failed"
state > "$evidence/state-after.txt" || crash "cannot read state"
echo "$sha" > "$evidence/sha.txt"
git -C "$repo" ls-tree -r --name-only "$sha" > "$evidence/tree.txt" || crash "cannot list $sha"
git -C "$repo" for-each-ref refs/banneret/snapshots > "$evidence/refs.txt" || crash "cannot list refs"

check "prints a full SHA" sh -c 'echo "$1" | grep -Eq "^[0-9a-f]{40}$"' sha "$sha"
check "tree is a.txt and new.txt, without stray.txt" test "$(tr '\n' ' ' < "$evidence/tree.txt")" = 'a.txt new.txt '
check "a.txt holds the uncommitted change" test "$(git -C "$repo" show "$sha:a.txt")" = changed
check "HEAD, status and index are unchanged" cmp -s "$evidence/state-before.txt" "$evidence/state-after.txt"
check "the commit is kept under refs/banneret/snapshots" grep -q "^$sha commit" "$evidence/refs.txt"

finish
