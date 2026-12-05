---
name: verify-recipe
summary: Write and prove this repo's verify recipe (.banneret/verify.md), the commands that make a fresh copy runnable and drive real user journeys with evidence. Run once per repo, and again when it goes stale.
---

You (this session) are the **only writer**. One scout reads, one verifier proves, you write `.banneret/verify.md` in the target repo. A recipe nobody ran is a draft.

## 1 · Interview the repo

Send one `scout` with this brief, read-only as its contract says (it never runs the app). Answer from the code, docs and existing tests:
- **Surface**: what a user touches (web UI, CLI, HTTP API, MCP tools, library). Name the main one and list the rest.
- **Run**: how it starts locally: commands, runtime and version, ports, env vars, seed data.
- **Drive**: existing harness first (e2e specs, CLI entry, HTTP routes, MCP tool calls), then the plainest generic way.
- **Observe**: what evidence can be captured (exit codes, output, response bodies, files written, screenshots).
- **Isolate**: can two copies run side by side (ports, data dirs)? If not, say so.

## 2 · Write the recipe

Write `.banneret/verify.md` with these sections, every command real, no placeholders:
- **Surface**: from the interview.
- **Setup**: commands that make a fresh `git archive` copy runnable, the runtime named, the expected time.
- **Doctor**: one read-only command that says the copy is worth driving.
- **Journeys**: 3 to 5 user-facing features.
- **Cleanup**: removes what the run created. Evidence survives at a named path outside the scratch copy.
- **Not covered**: surfaces and features the recipe skips, and why.

A journey is one foreground command that starts what it needs, drives the feature through the real user path, writes its evidence and stops what it started. Exit 0 means the feature works. Where the repo has no such command, write a script under `.banneret/verify/`. Each journey states: the feature, the command, the end state that proves it, the evidence path, the expected run time, and a **broken twin**: a wrong input or one-line mutation that must make it exit non-zero.

Start the file with `Status: draft`. Mark every journey `unproven` until a verifier runs it.

## 3 · Prove it

Create a fresh scratch copy (`git archive <full SHA>` into a new `mktemp -d`). Send one `verifier` the recipe embedded verbatim, the pinned SHA and the copy's path, nothing else. Its claims: Setup works, Doctor passes, the first journey exits 0 with its end state, its broken twin exits non-zero, Cleanup leaves the evidence in place and nothing it started running.

All CONFIRMED: replace the status line with `Proven: <date> · <runtime>` and drop `unproven` from the journeys it ran. The proof's snapshot SHA goes in the decision log and your report, not in the file: `git log -1 .banneret/verify.md` names the commit that wrote the line. Anything else: one fix round, a new copy, the same claims. If it still fails, the file keeps `Status: draft` and you report what failed.

## Report

The recipe's status line, each verifier verdict with its Repro, the fix round if any, and the journeys still `unproven`.
