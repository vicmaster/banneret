---
name: verify-recipe
summary: Write and prove this repo's verify recipe (.banneret/verify.md), the commands that make a fresh copy runnable and drive real user journeys with evidence. Run once per repo, and again when it goes stale.
---

You (this session) are the **only writer**. One scout reads, you write and dry-run `.banneret/verify.md` in the target repo, one verifier proves it. A recipe nobody ran is a draft.

## 1 · Interview the repo

Send one `scout` this brief with an 800-word report cap; it only reads, as its contract says. Answer from the code, docs and tests:
- **Surface**: what a user touches (UI, CLI, HTTP, MCP tools, library), the main one first.
- **Run**: how it starts: commands, runtime, ports, env vars, seed data.
- **Drive**: existing harness first (e2e specs, CLI entry, HTTP routes, MCP calls), then the plainest way.
- **Observe**: capturable evidence (exit codes, output, files, screenshots).
- **Isolate**: can two copies run side by side (ports, data dirs)?
- **Reach**: every default that reaches real state: data dirs, port probes, config found by walking up.

## 2 · Write the recipe

Sections, every command real:
- **Surface**: the interview's, plus how journeys avoid what Reach found.
- **Setup**: commands that make a fresh `git archive` copy runnable, the runtime, and the measured time with the cache state (warm or cold).
- **Doctor**: one command that says the copy is worth driving. It changes nothing in the copy or the user's data; whatever it starts runs against a throwaway data dir.
- **Journeys**: 3 to 5 user-facing features.
- **Cleanup**: removes what the run created; the evidence survives.
- **Not covered**: what the recipe skips, and why.

Per-run values (SHA, copy, evidence dir) are shell variables set in Setup, never literal `<...>`. Shells may not persist between blocks, so Setup ends by printing one `export` line with their values, and every later block works when that line is pasted first.

A journey is one foreground command (a script under `.banneret/verify/` if the repo has none) that starts what it needs, drives the feature through the real user path, writes its evidence and stops what it started. It never touches the user's real data, ports or config: its own data dir, its own working dir, ports picked free at run time. Every process it starts carries a marker (its run dir in argv or env); it stops them by recorded PID, never by name, and checks at exit that no process carries the marker. It writes to `$VERIFY_EVIDENCE/<journey>/`, refuses a path inside the copy, and records there its exit code and failed checks. Exit 0: every check passed; 1: a check failed; 2: it crashed.

Each journey states: the feature, the command, the end state that proves it, the evidence path, the expected run time, and a **broken twin**: a wrong input that must make it exit 1 for a stated reason, writing to `$VERIFY_EVIDENCE/twins/<journey>/`. A source mutation is allowed only when no input can break the journey, in its own copy, with the rebuild written out.

Run journeys and twins unpiped and read `$?` on the next line.

The file starts `Status: draft`, every journey `unproven` until a verifier runs it.

## 3 · Dry run

In a fresh copy, run Setup, Doctor, every journey, every twin and Cleanup yourself, recording the measured times in the recipe. Fix what fails first.

## 4 · Prove it

`npx banneret snapshot .banneret/verify.md .banneret/verify` prints the SHA to pin. Send one `verifier` the recipe embedded verbatim, the repo path, the pinned SHA and these claims: Setup works as written, archive lines included, Doctor passes, the first journey exits 0 with its end state, its broken twin exits 1 for its stated reason, Cleanup leaves the evidence in place and nothing it started running. Where the app has a data dir, add: a listing of the real one is identical before and after. Its second pin check runs right before Cleanup, which deletes the copy. A defect's re-run costs a full Setup, so budget the verifier for it.

All CONFIRMED: replace the status line with `Proven: <date> · <runtime> · journeys <numbers> of <total>` and drop `unproven` from the journeys it ran. Those are the only allowed differences from the proven snapshot. The snapshot SHA goes in the decision log and your report; once the file is committed, `git log -1 .banneret/verify.md` names its commit. Anything else: one fix round, a new snapshot and copy, the same claims. If it still fails, the file keeps `Status: draft` and you report what failed.

Report the status line, dry-run times, each verdict with its Repro, any fix round, and journeys still `unproven`.
