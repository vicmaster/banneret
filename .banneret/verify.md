Proven: 2026-12-05 · Node v25.6.1, git 2.54.0, macOS · journeys 1 of 4

# Verify recipe: banneret

Written by the `/verify-recipe` procedure (`playbook/verify-recipe.md`). The blocks use three shell variables set in Setup: `SHA` (the commit under test), `COPY` (the scratch copy) and `VERIFY_EVIDENCE` (outside the copy, survives Cleanup). Shells may not persist between blocks: paste the `export` line Setup prints before any later block. Run every command in the foreground, unpiped, and read `$?` on the next line.

## Surface

The `banneret` CLI (`bin/banneret.js`): `compile`, `list`, `log`, `audit`, `snapshot`. What a user gets from it is files: compiled agent definitions in their repo, a decision log, a snapshot commit. Secondary: the library exports in `src/`, used only by the CLI and the tests.

Reach: banneret has no data dir, ports or config of its own. What reaches real state is where it writes and which repo it finds: `compile` writes to `--out` (default the current directory), `log` writes the file it is given, and `audit` and `snapshot` act on the git repo found by walking up from the current directory. Every journey passes `--out` into its own work dir or runs inside its own fresh git repo there, so none touches the copy, the user's repos or their home.

## Setup

Nothing to install: zero dependencies, no build step, nothing downloaded, so the cache state does not matter. Runtime: Node >= 20 and git on PATH. Measured: 0.11 s (dry run 2026-12-05). From the repo root:

```sh
SHA=$(git rev-parse HEAD)   # or the SHA npx banneret snapshot printed
COPY=$(mktemp -d "${TMPDIR:-/tmp}/banneret-copy.XXXXXX")
VERIFY_EVIDENCE=$(mktemp -d "${TMPDIR:-/tmp}/banneret-evidence.XXXXXX")
git archive "$SHA" | tar -x -C "$COPY"
node --version && git --version
echo "export SHA=$SHA COPY=$COPY VERIFY_EVIDENCE=$VERIFY_EVIDENCE"
```

## Doctor

Read-only: `list` writes nothing, in the copy or anywhere else. Exit 0 and five lines (three agents, `pipeline`, `verify-recipe`) mean the copy is worth driving. Dry run: 0.30 s.

```sh
cd "$COPY" && node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 20 ? 0 : 1)' && node bin/banneret.js list
```

## Journeys

Each journey is one script (`.banneret/verify/<journey>.sh`, helpers in `lib.sh`). It makes its own work dir (`banneret-journey.*` under `$TMPDIR`), which is also its marker, drives the CLI the way a user does, writes evidence to `$VERIFY_EVIDENCE/<journey>/` (refusing a path inside the copy), and removes its work dir on exit. No journey starts a long-lived process, so the marker check is one line: at exit, no process may name the work dir. Exit 0: every check passed. Exit 1: a check failed (each printed as `FAIL`). Exit 2: the journey crashed. The exit code and failed checks are written to `result.txt` in its evidence. Twins run with `VERIFY_EVIDENCE="$VERIFY_EVIDENCE/twins"`, so their evidence lands in `$VERIFY_EVIDENCE/twins/<journey>/`.

### 1. Compile for Claude Code

- Feature: `banneret compile --target claude` into an empty project, run twice.
- Command: `cd "$COPY" && sh .banneret/verify/compile-claude.sh`
- End state: exactly 5 files land (3 agents, `commands/pipeline.md`, `commands/verify-recipe.md`), the scout is on `model: haiku`, the recipe command takes `$ARGUMENTS`, and both compiles print the same files.
- Evidence: `$VERIFY_EVIDENCE/compile-claude/`: `compile-1.txt`, `compile-2.txt`, `files.txt`, `compiled/` (the whole compiled project), `result.txt`.
- Expected time: under 1 second (dry run 0.46 s).
- Broken twin, the wrong target: `cd "$COPY" && VERIFY_EVIDENCE="$VERIFY_EVIDENCE/twins" sh .banneret/verify/compile-claude.sh codex` must exit 1, failing `.claude/agents/scout.md exists` among others.

### 2. Compile for Codex into an existing project (unproven)

- Feature: `banneret compile --target codex` into a project that already has an `AGENTS.md`, run twice.
- Command: `cd "$COPY" && sh .banneret/verify/compile-codex.sh`
- End state: the user's line in `AGENTS.md` is kept, exactly one managed block and one recipe pointer, scouts compiled `sandbox_mode = "read-only"`, `.codex/banneret/verify-recipe.md` written.
- Evidence: `$VERIFY_EVIDENCE/compile-codex/`: `compile-1.txt`, `compile-2.txt`, `compiled/` (including `AGENTS.md`), `result.txt`.
- Expected time: under 1 second (dry run 0.45 s).
- Broken twin, the wrong target: `cd "$COPY" && VERIFY_EVIDENCE="$VERIFY_EVIDENCE/twins" sh .banneret/verify/compile-codex.sh claude` must exit 1, failing `.codex/agents/scout.toml exists` among others.

### 3. Keep and audit a decision log (unproven)

- Feature: `banneret log` twice in a fresh git repo, then `banneret audit`.
- Command: `cd "$COPY" && sh .banneret/verify/log-audit.sh`
- End state: header plus 2 rows of 6 cells, a tab and a newline inside cells flattened, `.banneret/runs/.gitignore` written so `git status` shows `.banneret/` only as ignored, and `audit` exits 0 with `2 rows, 2 pointers resolved, 0 not checked, 0 problems`.
- Evidence: `$VERIFY_EVIDENCE/log-audit/`: `log.tsv`, `audit.txt`, `git-status.txt`, `result.txt`.
- Expected time: under 1 second (dry run 0.76 s).
- Broken twin, a line past the end of the file: `cd "$COPY" && VERIFY_EVIDENCE="$VERIFY_EVIDENCE/twins" sh .banneret/verify/log-audit.sh a.txt:3` must exit 1, failing `banneret audit exits 0`, with `line 3: "a.txt:3": file has 2 lines` in `audit.txt`.

### 4. Snapshot uncommitted work (unproven)

- Feature: `banneret snapshot new.txt` in a fresh git repo with a tracked change and two untracked files.
- Command: `cd "$COPY" && sh .banneret/verify/snapshot.sh`
- End state: a full SHA printed; its tree is `a.txt` (with the uncommitted change) and `new.txt`, without the unnamed `stray.txt`; HEAD, `git status` and the index unchanged; the commit kept under `refs/banneret/snapshots/`.
- Evidence: `$VERIFY_EVIDENCE/snapshot/`: `sha.txt`, `tree.txt`, `refs.txt`, `state-before.txt`, `state-after.txt`, `result.txt`.
- Expected time: under 1 second (dry run 0.62 s).
- Broken twin, the wrong file named: `cd "$COPY" && VERIFY_EVIDENCE="$VERIFY_EVIDENCE/twins" sh .banneret/verify/snapshot.sh stray.txt` must exit 1, failing `tree is a.txt and new.txt, without stray.txt`.

## Cleanup

Run from outside the copy (dry run 0.09 s). Deletes `$COPY` (after checking it holds `bin/banneret.js`), keeps `$VERIFY_EVIDENCE`, and exits 1 if the evidence dir is empty or a journey left a `banneret-journey.*` work dir.

```sh
cd / && sh "$COPY/.banneret/verify/cleanup.sh"
```

## Not covered

- Claude Code or Codex actually loading the compiled files: needs those tools, not in a scratch copy.
- `npx banneret` from the npm registry: the journeys run the copy's `bin/banneret.js`.
- `--target all` and the usage errors: covered by `npm test`, not by a journey.
