# banneret

**A portable sub-agent pipeline for AI coding tools.** One canonical set of agent contracts — scout, verifier, cold-reader — plus a function-staged pipeline playbook, compiled to whatever tool you work in. Claude Code and Codex today; the canonical format is the product, adapters are thin.

A banneret was a medieval knight who led a small company under his own banner. That's the shape of this kit: your session leads; a small, disciplined retinue reads and verifies for it.

## Why agents-by-function, not agents-by-role

The evidence on multi-agent coding is narrower than the hype: parallel writers diverge on implicit decisions ([Cognition](https://cognition.com/blog/multi-agents-working)), most failures come from under-specification and missing verification, not model capability ([MAST, Berkeley](https://arxiv.org/abs/2503.13657)), and fan-out pays on *reading* and *checking*, not on writing ([Anthropic](https://www.anthropic.com/engineering/multi-agent-research-system)). So this kit doesn't give you a PM-agent and a dev-agent. It gives you:

- **A frozen spec first.** Contracts pinned before anyone builds (use spec-kit if your repo has it).
- **Scouts** (read-only, cheap): fan out over *foreign* context — upstream docs, ecosystem, other repos — and return conclusions, never dumps. They don't scout the files the builder will edit anyway; trial data says that's spend without savings.
- **One builder: your main session**, single-threaded, full context. Sub-agents never write.
- **Verifiers** (fan-out, where the spend pays): falsifiable briefs in, `CONFIRMED / REFUTED / PLAUSIBLE-UNVERIFIED` verdicts out, with evidence, a one-line Repro for each defect that the verifier re-runs in a fresh copy before reporting, a "checked and not flagged" calibration section, and a falsification plan for anything unverifiable locally. Includes a **cold-reader** that tests docs by acting on them with no other context.
- **A mandatory integration pass**, and a per-phase budget with a hard stop line.

Verification is pinned: briefs and reports name the exact commit (plus hashes for inputs outside it), uncommitted work gets a committed snapshot first, and any later change makes earlier verdicts stale until re-verified. This is a contract the agents follow, not an automatic Git gate enforced by the compiler.

Every rule in the playbook traces to a real trial run (twenty-two so far), not to a diagram. The exception is practices adopted from outside, marked as adopted with their source in the evidence file: the decision log, re-running every finding, and the verify recipe, from [pstack](https://github.com/cursor/plugins) (Lauren Tan, MIT). They earn trial lines like any other rule, or get cut. The trials behind each rule are logged in [`playbook/evidence.md`](playbook/evidence.md), which isn't compiled, so the prompt carries only the rules. A miss seen once is watched there; it becomes a rule on its second occurrence, or at once if severe. `pipeline.md` has a word cap that `npm test` enforces, so a new rule merges or cuts something else.

## Install & use

```bash
npx banneret init                    # a repo's first setup in one go (see Init below)
npx banneret compile                 # emit for every supported tool, into ./
npx banneret compile --target claude # just .claude/agents/ + .claude/commands/pipeline.md
npx banneret compile --target codex  # just .codex/agents/*.toml + a managed AGENTS.md block
npx banneret list                    # what the kit ships
```

Compilation is idempotent: re-running replaces banneret-managed files and the `<!-- banneret:pipeline -->` block in `AGENTS.md`, and touches nothing else. Commit the emitted files — they're your repo's copy, yours to tune.

Then, in your tool:

- **Claude Code**: `/pipeline <task>` runs the playbook; `/verify-recipe` writes and proves the repo's verify recipe; `scout`, `verifier` and `cold-reader` are available as subagents (scouts on a cheap model by default).
- **Codex**: ask to run the pipeline on a task; the managed `AGENTS.md` block carries the playbook, and the agents live in `.codex/agents/` (scouts compiled with `sandbox_mode = "read-only"` — the read-only rule is enforced by the sandbox, not just prose). Codex spawns subagents only when asked, which is exactly how the playbook invokes them. The verify recipe procedure lands in `.codex/banneret/verify-recipe.md`, with one pointer line in the managed block.

## Init

`npx banneret init` does a new repo's first setup, or brings an existing repo up to it:

- **Rules.** `CLAUDE.md` as a skeleton to fill, with `AGENTS.md` linked to it (for Codex, `AGENTS.md` itself). `--rules <file>` copies your own starter instead. A rules file that exists is never touched; when only one of the two names exists, the other is linked to it.
- **Agents.** The same files as `compile`, for `--target claude|codex|all`. With no `--target`, a repo keeps the tools it already has and a new one gets `claude`.
- **Deny rules.** `Read(./.env)` and `Read(./.env.*)` in `.claude/settings.json`, merged into what is there. Reading a secret into a session can't be undone, so it is a deny rule and not a line of prose. `.env.example` is covered too.
- **Ignore lines.** `.claude/settings.local.json`, `.claude/worktrees/` and `.claude/verderer-probes/`, unless the repo ignores `.claude/` whole.
- **Ledger.** `npx verderer scan`, last, so the [verderer](https://github.com/vicmaster/verderer) ledger dates every rule from day one.

`--design` is for a repo with an interface: it adds three design rules for [framesmith](https://github.com/vicmaster/framesmith) to the rules file, once, runs `npx framesmith doctor`, and binds the repo with `npx framesmith bind` so its canvases live in `.framesmith/`. A framesmith from before that command is left alone, and init says to ask the agent for the binding (`canvas_bind`). Without `--design`, nothing init writes or runs names framesmith.

It never commits and never overwrites, so it is safe to run again. It exits 1 when a step failed: no network for `npx`, or a settings file that is not JSON.

## Verify recipe

`/verify-recipe` (or, in Codex, asking for the verify recipe) writes `.banneret/verify.md` in the target repo: how to make a fresh `git archive` copy runnable (Setup), one read-only check that it is worth driving (Doctor), 3 to 5 user journeys, Cleanup, and what it doesn't cover. A journey is one foreground command that drives a feature through the real user path in its own data dir, working dir and free ports, never the user's. It writes evidence to `$VERIFY_EVIDENCE/<journey>/` and exits 0 when every check passed, 1 when a check failed, 2 when it crashed. Each has a broken twin, a wrong input that must exit 1 for a stated reason, with its evidence under `$VERIFY_EVIDENCE/twins/`. Per-run values are shell variables, and Setup prints one `export` line to paste before later blocks. One scout reads the repo, the session writes the recipe and dry-runs all of it in a fresh copy, then `npx banneret snapshot` pins it and one verifier proves it in another. Only then does the file get its first line, `Proven: <date> · <runtime> · journeys <numbers> of <total>`; until then it says `Status: draft`. That line and the dropped `unproven` marks are the only differences from the proven snapshot. Once the file is committed, `git log -1 .banneret/verify.md` names the commit.

Once proven, the pipeline uses it: verifiers run its Setup and Doctor as their preflight, a Drive lane runs the journeys the diff touches, and at the final verified revision the session refreshes the Proven line: today's date, and `unproven` dropped from the journeys a verifier ran green.

## Snapshot

Verification pins a commit, but the work under test is often uncommitted. `banneret snapshot` builds one without touching it:

```bash
npx banneret snapshot .banneret/verify.md .banneret/verify   # prints the full SHA
git archive <that SHA> | tar -x -C "$(mktemp -d)"
```

It commits HEAD plus every tracked change plus the untracked paths you name (nothing else, so unrelated untracked dirs stay out), from a temp index with HEAD as parent. It never touches a branch, the real index, the stash or the working tree. The commit stays reachable under `refs/banneret/snapshots/`, so a SHA cited in a decision log survives `git gc`; delete those refs when you no longer need them.

## Decision log

A pipeline run keeps an append-only decision log in the target repo, one TSV row per decision: spec freeze, each choice the spec didn't cover, each finding and what it changed, each fix with its red/green proof, each phase's spend. The closing report is written from it, so it doesn't depend on what the session still remembers at the end.

```bash
npx banneret log .banneret/runs/2026-12-05-auth.tsv build "kept the old token format" "spec silent; clients pin it" "src/auth.js:42" "tests green"
npx banneret audit .banneret/runs/2026-12-05-auth.tsv
```

`log` stamps the time, writes the header on first use, and turns tabs and newlines inside a cell into spaces. It never rewrites a row: a wrong row is corrected by a later one. Whenever `.banneret/runs/.gitignore` is missing, it writes one, so logs stay out of Git; it never overwrites an existing one. To commit logs, edit that file: deleting it brings it back.

`audit` checks six cells per row, no empty evidence, and that every evidence pointer resolves: `commit <sha>` exists, `<path>` or `<path>:<line>` exists inside the repo, relative to its root. Separate several pointers with commas. A URL or `#123` is listed as not checked. Prose (`tests green`), absolute paths and paths that leave the repo are problems, so evidence that lives elsewhere (a temp dir) is copied under `.banneret/runs/<slug>/` first. It exits 1 on any problem, and the playbook requires it to pass before the closing report.

## The canonical format

Sources live in [`agents/`](agents/) and [`playbook/`](playbook/): markdown bodies (the contract: what the brief must contain, the rules, the report format) under a small tool-neutral frontmatter:

```yaml
---
name: scout
summary: <one line: when to use it>   # becomes each tool's description
tier: cheap | standard                # model hint (claude: haiku/sonnet; codex: inherits)
access: read | read+exec              # read → enforced read-only where the tool supports it
---
```

The contracts are defined by their **artifacts** — brief in, report out — never by a runtime. That's what makes them portable: a verifier is anything that takes a falsifiable brief and returns verdicts with evidence, whether it runs as a Claude subagent, a Codex agent, or a headless CLI call.

## Adding a target

One emitter function in [`src/compile.js`](src/compile.js) (`TARGETS`): map the frontmatter, wrap the body, decide where files land. If you'd rather centralize distribution across many tools, [Ruler](https://github.com/intellectronica/ruler) syncs generic agent definitions from one source tree — banneret's canonical files are compatible source material for that route; what this repo adds is the *content*: contracts and a playbook with trial evidence behind them.

## Development

```bash
npm test   # node --test
```

No dependencies. Node ≥ 20.

## Who built this

Built by [Victor Velázquez](https://victorvelazquez.dev) — COO at [MagmaLabs](https://www.magmalabs.io) and author of [*The Agentic Engineer*](https://leanpub.com/theagenticengineer). Sibling of [reeve](https://github.com/vicmaster/reeve), where this pipeline ran its first end-to-end trial.

## License

MIT — see [LICENSE](LICENSE).
