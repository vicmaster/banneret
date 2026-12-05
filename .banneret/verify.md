Proven: 2026-12-05 · Node v25.6.1, git 2.54.0, macOS

# Verify recipe: banneret

Written by the `/verify-recipe` procedure (`playbook/verify-recipe.md`). Two parameters appear below: `<copy>` is a fresh `git archive` of the pinned SHA in a new `mktemp -d`, and `<evidence>` is the directory Setup creates. Run every command from `<copy>`, in the foreground.

## Surface

The `banneret` CLI (`bin/banneret.js`): `compile`, `list`, `log`, `audit`. What a user gets from it is files: compiled agent definitions in their repo, and a decision log. Secondary: the library exports in `src/compile.js` and `src/log.js`, used only by the CLI and the tests.

## Setup

Nothing to install: zero dependencies, no build step. Runtime: Node >= 20 and git on PATH. Expected time: under 5 seconds.

```sh
node --version && git --version
mktemp -d "${TMPDIR:-/tmp}/banneret-evidence.XXXXXX"
```

The second line prints the path to use as `<evidence>`. It is outside `<copy>`, so it survives Cleanup.

## Doctor

Read-only. Exit 0 and five lines (three agents, `pipeline`, `verify-recipe`) mean the copy is worth driving.

```sh
node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 20 ? 0 : 1)' && node bin/banneret.js list
```

## Journeys

Each journey is one script that makes its own temp dir (`banneret-journey.*` under `$TMPDIR`), drives the CLI the way a user does, writes evidence, and removes its temp dir on exit. Exit 0 means the feature works.

### 1. Compile for Claude Code

- Feature: `banneret compile --target claude` into an empty project, run twice.
- Command: `sh .banneret/verify/compile-claude.sh <evidence>/compile-claude`
- End state: exactly 5 files land (3 agents, `commands/pipeline.md`, `commands/verify-recipe.md`), the scout is on `model: haiku`, the recipe command takes `$ARGUMENTS`.
- Evidence: `<evidence>/compile-claude/`: `compile-1.txt`, `compile-2.txt`, `files.txt`, and `compiled/`, the whole compiled project (the end state above can be re-read there).
- Expected time: under 2 seconds.
- Broken twin: `sh .banneret/verify/compile-claude.sh <evidence>/compile-claude-twin codex` (wrong target) must exit non-zero with `missing .claude/agents/scout.md`.

### 2. Compile for Codex into an existing project (unproven)

- Feature: `banneret compile --target codex` into a project that already has an `AGENTS.md`, run twice.
- Command: `sh .banneret/verify/compile-codex.sh <evidence>/compile-codex`
- End state: the user's line in `AGENTS.md` is kept, exactly one managed block and one recipe pointer, scouts compiled `sandbox_mode = "read-only"`, `.codex/banneret/verify-recipe.md` written.
- Evidence: `<evidence>/compile-codex/`: `compile-1.txt`, `compile-2.txt`, and `compiled/`, the whole compiled project including `AGENTS.md`.
- Expected time: under 2 seconds.
- Broken twin: `sh .banneret/verify/compile-codex.sh <evidence>/compile-codex-twin claude` (wrong target) must exit non-zero with `missing .codex/agents/scout.toml`.

### 3. Keep and audit a decision log (unproven)

- Feature: `banneret log` twice in a fresh git repo, then `banneret audit`.
- Command: `sh .banneret/verify/log-audit.sh <evidence>/log-audit`
- End state: header plus 2 rows of 6 cells, a tab and a newline inside cells flattened, `.banneret/runs/.gitignore` written so `git status` is clean, and `audit` exits 0 with `2 rows, 2 pointers resolved, 0 not checked, 0 problems`.
- Evidence: `<evidence>/log-audit/`: `log.tsv`, `audit.txt`, and `git-status.txt` (`git status --porcelain --ignored`, showing `.banneret/` only as ignored).
- Expected time: under 3 seconds.
- Broken twin: `sh .banneret/verify/log-audit.sh <evidence>/log-audit-twin a.txt:3` (a line past the end of the file) must exit non-zero, with `line 3: "a.txt:3": file has 2 lines` in `audit.txt`.

## Cleanup

```sh
sh .banneret/verify/cleanup.sh <copy> <evidence>
```

Deletes `<copy>` (after checking it holds `bin/banneret.js`), keeps `<evidence>`, and exits non-zero if the evidence dir is empty or a journey left a `banneret-journey.*` temp dir. Nothing to stop: no journey starts a process that outlives it. Run it from outside `<copy>`, for example `sh <copy>/.banneret/verify/cleanup.sh <copy> <evidence>` from `$TMPDIR`.

## Not covered

- Claude Code or Codex actually loading the compiled files: needs those tools, not in a scratch copy.
- `npx banneret` from the npm registry: the journeys run the copy's `bin/banneret.js`.
- `--target all` and the usage errors: covered by `npm test`, not by a journey.
