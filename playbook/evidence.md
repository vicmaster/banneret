# Trial evidence

Why each rule in the playbook and agent contracts exists. `compile` doesn't read this file, so none of it reaches the `/pipeline` prompt or the agents. Each entry names the file and an anchor phrase from its rule; `npm test` checks that every anchor still appears in its file.

## How a rule gets in

- Each `/pipeline` run ends with "the one thing the pipeline got wrong". A miss seen once is recorded here under **Watching**. It becomes a rule when it happens a second time, or at once if it was severe (it shipped a defect, or only 3b caught it).
- Prefer folding a new case into an existing rule, especially hard rules 6 and 7, over adding a sentence.
- `pipeline.md` has a word cap, enforced by `npm test`. A rule that adds words has to merge or cut something else.
- A trial that only confirms a rule adds a line to its entry here, never to the playbook.
- A practice adopted from outside enters marked as adopted, with its source. It earns trial lines like any other rule, and is cut at the next consolidation if no run used it.

Trials are framesmith PRs (vicmaster/framesmith#N) unless named otherwise.

## Hard rules

### Report-only repo agents
Rule: `playbook/pipeline.md` · "runs as a report-only verifier on the pinned snapshot"
- #235: a docs steward run report-only by hand found eight over-claims for 66k, with little overlap with the cold-reader.
- #236 to #240: the steward ran report-only each time; #240 confirmed the tree unchanged after it returned.

### List the inputs (hard rule 6)
Rule: `playbook/pipeline.md` · "List the inputs before you cover them"
- #237: fix probes that skipped an axis missed two loosening fixes.
- #238: gate tests stressed one theme; a sweep over personalities × seeds found two stress failures.
- #239: a reload key built from the finding's inputs missed `safeArea`; only 3b caught it.
- #240: a round-1 fix got a one-axis probe instead of an input list; 3b found the case it missed.
- #251: a before/after render check left out the inputs the change touched and missed two regressions; a matrix from the full input list caught them.
- #253: stale-state inputs on the list went untested until mutation survivors showed them.

### A pass counts only if it could have failed (hard rule 7)
Rule: `playbook/pipeline.md` · "A pass counts only if it could have failed"
- Merged in 0.4.0 from seven rules that were each the same failure: a pass that would have passed anyway. The entries below are its cases.

### Twin tests
Rule: `playbook/pipeline.md` · "gets a twin in the same test that must fail"
- #246: a test asserted a control passed via one rule while the canvas padding passed it via another; only 3b caught it.
- #257: caught a test passing for the wrong reason.
- #258: the conformance verifier still listed five asserted passes without a failing twin.

### Red on the previous snapshot
Rule: `playbook/pipeline.md` · "copy the new test file into a `git archive` of that snapshot"
- #252: 14 fixes proved red this way; it caught a twin whose threshold was assumed at 2.97 and measured 3.03.
- #253: caught two half-vacuous fixtures that passed on the old code.

### Spec changes need a red test
Rule: `playbook/pipeline.md` · "every spec change made during build"
- #253: an approved mid-run spec change reached the snapshot with no test; all three of its wiring mutants survived.
- #257: held; a seeding change landed with a test red before it.

### Run a new kill against its mutant
Rule: `playbook/pipeline.md` · "run against that mutant before it's committed"
- #258: a survivor added in the fix round proved equivalent only when the orchestrator ran it.

### Probe every fix
Rule: `playbook/pipeline.md` · "whatever its claimed severity"
- #236: two loosening fixes let through cases the old code caught; only 3b saw it.
- #237: probes ran but picked the wrong neighbours; 3b found two more fixes that went too far.
- #238: a seeding fix skipped as "not a gate" left a partial case only 3b caught.
- #247: an unprobed tightening fix raised false blocking warnings on a correct table; only 3b caught it.
- #253: a fix judged "message only" fed a severity downgrade; only 3b caught it.
- #257: a "cosmetic" fix in a shared helper stripped attribution from every other rule's findings; only 3b caught it, and it was reverted.

### Pass over empty data
Rule: `agents/verifier.md` · "A passing assertion over empty or undefined data is a finding"
- #246: a conformance "minor" over blank values led to the slice's worst bug.

### Sampled sizes and realism
Rule: `agents/verifier.md` · "A pass at a few sampled sizes doesn't clear an axis"
- #258: the pre-freeze verifier saw a count widen to a 12-character figure in a badge that can't truncate, sampled two widths, and cleared it. The gate attack found the width where it fails.

### Skip clauses
Rule: `playbook/pipeline.md` · "is a verdict too"
- #252: the pre-freeze verifier passed a "skip silently" clause because the renderer draws nothing there; a misspelt token then gave an invisible checkbox with no finding.

## Phase 0

### Settle open decisions with the user first
Rule: `playbook/pipeline.md` · "First settle what the request leaves open"
- A private Rails app, before it used the pipeline: two features went from a short request to a full spec with nobody confirming the shape. The user rejected one draft; the other shipped and deployed the wrong thing.
- The same app's seven pipeline runs (2026-12-22 to 2026-12-27): the session confirmed the shape with the user before each spec, a habit kept in that repo's notes and not in the playbook. In one, the user replaced a ban the session had proposed with a rule that kept the use case. In the last four, the log shows no pick overruled.
- Only one of those seven specs has a Clarifications section, so spec-kit's clarify step doesn't cover this.
- Outside support: https://devexpert.io/blog/spec-driven-development (132 runs, one model, a simulated reviewer). Methods that stop for review got every hidden decision right, the others 77 to 81%. It did not test a decision list on its own.
- At the next consolidation, count the picks users changed and the open questions they answered.

### Pre-freeze verifier
Rule: `playbook/pipeline.md` · "send one `verifier` to break it on paper"
- #233 (Phase 30 spec): 22 findings, about ten real wrong verdicts, before any build.
- #252, #253, #257, #258: 12, 13, 14 and 9 findings. In #252, one would have failed the gate on every dark generated system.

### Gate input set
Rule: `playbook/pipeline.md` · "pin the gate's input set"
- #238: see hard rule 6.

### Fixture check
Rule: `playbook/pipeline.md` · "open the fixture and confirm the elements it names exist"
- #247: an acceptance named a fixture's toolbar icons; the fixture had none, and the spec could only fail until a mid-build spec change.

### Render a mock
Rule: `playbook/pipeline.md` · "render one mock of each pinned case"
- #251: a frozen disabled-state contract left a white label nearly invisible on a light page, seen in the first build render.
- #257: held; a mock showed a grey ink producing a maroon tint, fixed before build.

## Phase 1

### Scout foreign context only
Rule: `playbook/pipeline.md` · "Scout foreign context only"
- Early trials (0.1.0): in-repo scouts ran 3.3× budget and the builder re-read everything.

### Experiment instead of scouting
Rule: `playbook/pipeline.md` · "running the real tool path in a scratch copy"
- #253: one run before freezing settled three contract facts cheaply.

## Phase 3

### Snapshot uncommitted work with the command
Rule: `playbook/pipeline.md` · "snapshots uncommitted work, touching no branch or index"
- framesmith verify-recipe trial (2026-12-05): two sessions hand-rolled a temp-index snapshot. One swept unrelated untracked dirs (`reports/`, `research_notes/`) into the verified tree, and neither commit had a ref, so `git gc` could drop a SHA the decision log cites. `banneret snapshot` adds only tracked changes and the paths named, and keeps a ref.
- banneret recipe re-proof (2026-12-05): the command's first real uses; the dry run and the proof each pinned a snapshot of the recipe and the new source files, kept under `refs/banneret/snapshots/`, with HEAD, the index and `git status` unchanged.

### Every test tier first
Rule: `playbook/pipeline.md` · "every tier the repo's runner has"
- #245: a stale test that ran only in the browser tier reached the snapshot and cost findings in three verifiers.

### Test adequacy lane
Rule: `agents/verifier.md` · "Mutate each rule, threshold and branch"
- #247: about 35 untested behaviours past the twin rule.
- #252: 350 mutants, 176 survivors, about 80 new assertions.
- #253: the untested spec change and an untested branch were the survivors that mattered.

### Targeted kill sets
Rule: `agents/verifier.md` · "one or two test files that exercise its code"
- #257: a full 8-file kill set per mutant, including a slow gate, reached about 130 of 211 mutants in 34 minutes.

### Timeout kills are survivors
Rule: `agents/verifier.md` · "only by a timeout is a survivor"
- #258: a position guard "died" only because an unrelated e2e test hung for 170s.

### Gate attack
Rule: `agents/verifier.md` · "Find an input the docs allow that the gate doesn't cover"
- #252: four real holes after conformance passed every acceptance; its 65-seed sweep came back clean.

### Recipe preflight
Rule: `agents/verifier.md` · "its Setup and Doctor are your preflight"
- Adopted 2026-12-05 from pstack's `create-verification-skill` skill, not from a banneret miss. Every run re-derived how to make a scratch copy runnable; see "Preflight in every copy", "Fresh scratch directories" and "Symlink dependencies into scratch copies".

### Drive lane
Rule: `playbook/pipeline.md` · "one verifier drives the journeys the diff touches"
- Adopted 2026-12-05 from pstack's `create-verification-skill` skill, not from a banneret miss. No lane drove the real app the way a user does.

### Say when no journey was driven
Rule: `playbook/pipeline.md` · "Its first row is the verify recipe's state"
- A private Rails app with no recipe (2026-12-22 to 2026-12-26, #24): five of six feature runs never recorded that the recipe was missing. The last spent 3.2M sub-agent tokens; its report said "no browser" only because the orchestrator thought of it, and it did not know the lane exists.
- `audit` fails a row that cites the missing `.banneret/verify.md`, so the row cites the HEAD commit instead.

### Report journeys driven, recipe or not
Rule: `playbook/pipeline.md` · "even with a proven recipe"
- framesmith Phase 34 slices B and C (2026-12-07, 2026-12-08): the recipe was proven and both diffs changed `src/index.ts`, but no brief, report or log row mentions driving a journey or why not. Slice A drove journey 1.

### A touched feature with no journey
Rule: `agents/verifier.md` · "A feature the diff touches that has no journey is a finding"
- Adopted 2026-12-05 from pstack's `create-verification-skill` skill, not from a banneret miss.

### Steward and cold-reader lanes
Rule: `playbook/pipeline.md` · "split the lanes"
- #235: the steward found eight over-claims the cold-reader didn't flag.
- #252: the steward found 0 stale claims; the cold-reader found 7 comprehension gaps.

### Cold-reader glossary
Rule: `playbook/pipeline.md` · "a glossary of the terms the excerpt uses but defines elsewhere"
- #258: half the cold-reader's "can't tell" items were defined elsewhere in the same doc.

### Expected run time
Rule: `playbook/pipeline.md` · "states the verifier's expected run time"
- #257: with no expected time, a mutation verifier was stopped at 34 minutes after a progress question, with about 80 mutants unrun.

### Embedded documents
Rule: `playbook/pipeline.md` · "a cold-reader's document travels embedded by default"
- lead-crm issue 28 (Codex): a path-based cold-reader brief wasted a round in a runtime whose delegates had no file access.

### Placeholders
Rule: `playbook/pipeline.md` · "unfilled template placeholders"
- #237: a cold-reader brief went out with a literal `<<<DOC>>>` and wasted a 74k run.

### Fresh scratch directories
Rule: `playbook/pipeline.md` · "into a fresh `mktemp -d`"
- #245: a tool's safety layer blocked an `rm -rf` over unguarded variables.

### Preflight in every copy
Rule: `playbook/pipeline.md` · "run the brief's test command in every copy"
- lead-crm PR 47 (Codex): a `git archive` copy in /tmp ran the system Ruby 2.6 and failed in Bundler before any test.
- #234: the preflight was skipped in two of three copies when the rule said "the copy".

### Machine load
Rule: `playbook/pipeline.md` · "wait until no verifier is running"
- #245: a runner-timeout test and a perf-scaling test failed under verifier load and passed standalone.
- #247: with no verifier running, a test hit the 180s timeout at load average 9 and took 13s alone.
- #252: two load flakes at load average 7 and 8; #258: one at 11. Each passed alone, and the recorded `uptime` made triage immediate.

### Verifiers run only their tests
Rule: `agents/verifier.md` · "Run only the tests your brief needs"
- #245: see machine load.

### Re-run every finding in a fresh copy
Rule: `agents/verifier.md` · "run the Repro once more, alone, in a new `mktemp -d` copy"
- Adopted 2026-12-05 from pstack's `interrogate` skill, not from a banneret miss. It replaces "rerun a failing test alone", which kept the original scratch directory.
- #245, #247, #252, #258: failures under load that passed when run alone (see machine load). A second run in a new copy separates state and load from a real defect.

### Dropped on re-run
Rule: `agents/verifier.md` · "**Dropped on re-run**"
- Adopted 2026-12-05 from pstack's `interrogate` skill, not from a banneret miss. A count of dropped failures shows how much noise the re-run removed.
- banneret pstack-improvements build (2026-12-05): both recipe-proof verifiers reported the section; "None" both times, with load about 2.
- framesmith verify-recipe trial (2026-12-05): the verifier reported "none": nothing failed except the intended twin.

### The orchestrator runs the Repro
Rule: `playbook/pipeline.md` · "Run a CONFIRMED finding's Repro, or recheck its source"
- Adopted 2026-12-05 from pstack's `interrogate` skill, not from a banneret miss. A finding changes code only after the orchestrator has seen it fail.

### Foreground only
Rule: `agents/verifier.md` · "Run every command in the foreground"
- #246: a verifier left watch loops sending notifications after its report.

## Phase 3b

### Second round on the fixes
Rule: `playbook/pipeline.md` · "run ONE narrow verifier"
- From the reeve trial (0.1.0). Since then it was the only round to catch a defect in #236, #237, #238, #239, #240, #246, #247, #251, #253 and #257.

### Readers in the 3b brief
Rule: `playbook/pipeline.md` · "every reader of each function the diff changes"
- #257: see "Probe every fix".

### One fix round after 3b
Rule: `playbook/pipeline.md` · "At most one more fix round follows 3b"
- #236: the run's post-3b fix round had no rule.
- #237: the rule held: one round, proved red/green, recorded as not re-verified.

### Documents as deliverables
Rule: `playbook/pipeline.md` · "read the document end to end yourself"
- #233 (Phase 30 spec): fix rounds ran 20 → 10 → 4 → 4 findings, and only the orchestrator's read caught a bug one fix introduced.

## Phase 4

### Comments in the final read
Rule: `playbook/pipeline.md` · "comments and doc strings included"
- #245: the read caught an orphaned doc comment and a wrong function description that no verifier flagged.

### Background run deadlines
Rule: `playbook/pipeline.md` · "deadline at about twice its expected time"
- #240: a full-suite run hung for about 25 minutes and the user noticed first.

## Budget

### Estimate at 3×
Rule: `playbook/pipeline.md` · "at 3× your first intuition"
- Early trials (0.1.0): sub-agent spend ran about 3× naive estimates.
- #252, #253, #257: the phase 0 spec verifier ran 1.35×, 1.45× and 2.4× its budget.
- banneret pstack-improvements build (2026-12-05): the recipe scout, already budgeted at 3×, ran 2.25× that (90k against 40k).

### Decision log
Rule: `playbook/pipeline.md` · "Then start the decision log"
- Adopted 2026-12-05 from pstack's `show-me-your-work` skill (Lauren Tan, cursor/plugins, MIT), not from a banneret miss. The closing report was written at the end from the orchestrator's memory, which may be compacted by then; a log appended during the run survives that.
- banneret pstack-improvements build (2026-12-05): the first run to keep one; over 50 rows, written as the work happened, with every evidence pointer resolved by `banneret audit`.
- framesmith verify-recipe trial (2026-12-05): the log ran to the end and passed audit, but eleven rows first failed because evidence was split on ", " only; the separator was rewritten in place, breaking append-only. `audit` now splits on a comma with optional space. A pre-made `runs/` dir got no `.gitignore`, and the first snapshot swept the log into the verified tree; `log` now writes it whenever missing.

## Closing report

### Report from an audited log
Rule: `playbook/pipeline.md` · "Write it from the log once `npx banneret audit` passes on it"
- Adopted 2026-12-05 from pstack's `show-me-your-work` skill, not from a banneret miss. pstack audits the log by reading the transcript; here `banneret audit` checks the evidence pointers by code.
- banneret pstack-improvements build (2026-12-05): the final report to the planning session was written from the log after `banneret audit` exited 0.

## Verify recipe

### Prove the recipe before trusting it
Rule: `playbook/verify-recipe.md` · "A recipe nobody ran is a draft"
- Adopted 2026-12-05 from pstack's `create-verification-skill` skill, not from a banneret miss.
- banneret pstack-improvements build (2026-12-05): the first proof confirmed all six claims but found that journey 1's evidence held only file paths, so its end state could not be re-read once the journey removed its temp dir. One fix round copied the end state into evidence; the second proof confirmed it from the evidence alone.
- framesmith verify-recipe trial (2026-12-05): the recipe was proven, 6/6 claims confirmed by one Sonnet verifier (96k tokens), over four journeys with twins. The writer's own dry run before the verifier found two recipe bugs (a zsh glob that aborted Cleanup's `rm`, a twin overwriting the passing evidence) that would otherwise have spent the fix round.

### Broken twin per journey
Rule: `playbook/verify-recipe.md` · "a wrong input that must make it exit 1 for a stated reason"
- Adopted 2026-12-05 from pstack's `create-verification-skill` skill, not from a banneret miss. Hard rule 7 applied to the recipe: a journey that exits 0 counts only if it could have failed.
- banneret pstack-improvements build (2026-12-05): journey 1's twin (the wrong target) exited 1 with the named message in both proof rounds.
- framesmith verify-recipe trial (2026-12-05): every twin ended up a wrong input (an env var); a source mutation would have needed a rebuild of `dist/` with no place to apply it. The first dry run lost the passing journey's evidence to its twin, and a twin loop piped through `tail` lost the twins' exit codes.

### Refresh the Proven line at the final revision
Rule: `playbook/pipeline.md` · "refresh the recipe's Proven line"
- Adopted 2026-12-05 from pstack's `create-verification-skill` skill, not from a banneret miss. The line carries a date and a runtime, not a SHA: a file cannot name the commit that contains it, snapshot commits get pruned, and squash merges drop branch SHAs. `git log -1 .banneret/verify.md` names the commit.
- framesmith verify-recipe trial (2026-12-05): the Proven line was written after the proof, so the proven file was never the snapshot the verifier ran; three journeys stayed `unproven` under a `Proven:` line though the writer ran them all. The line now names the journeys it covers, and its edit is the only allowed difference from the snapshot.

### Journeys stay off real state
Rule: `playbook/verify-recipe.md` · "never touches the user's real data, ports or config"
- framesmith verify-recipe trial (2026-12-05): framesmith's MCP server probes ports 3001 to 3020 and reuses any viewer it finds, which serves the user's real `~/.framesmith`; the data dir defaults to the real store; a `.framesmith/` above the working dir binds a repo. The brief had to decide all three.

### Reach in the interview
Rule: `playbook/verify-recipe.md` · "every default that reaches real state"
- framesmith verify-recipe trial (2026-12-05): the three defaults above were found by the writer, not asked for by the interview.

### A real data dir is unchanged
Rule: `playbook/verify-recipe.md` · "a listing of the real one is identical before and after"
- framesmith verify-recipe trial (2026-12-05): the brief added this claim by hand; listings of `~/.framesmith` before and after matched.

### Leftover marker
Rule: `playbook/verify-recipe.md` · "stops them by recorded PID, never by name"
- framesmith verify-recipe trial (2026-12-05): a server spawned Chrome grandchildren outside the journey's PID list. The writer made the run dir the children's `TMPDIR` so Chrome's profile path names it, and checked that no process names the run dir.

### Evidence outside the copy
Rule: `playbook/verify-recipe.md` · "refuses a path inside the copy"
- framesmith verify-recipe trial (2026-12-05): a journey script lives in the copy and had no convention for where to write; the recipe invented `VERIFY_EVIDENCE`.

### Twins write elsewhere
Rule: `playbook/verify-recipe.md` · "writing to `$VERIFY_EVIDENCE/twins/<journey>/`"
- framesmith verify-recipe trial (2026-12-05): the first dry run lost the passing journey's evidence to its twin.

### Mutation twins only as a last resort
Rule: `playbook/verify-recipe.md` · "A source mutation is allowed only when no input can break the journey"
- framesmith verify-recipe trial (2026-12-05): a mutation needed a rebuild of `dist/` and had no copy to live in; every twin became a wrong input.

### Exit codes 0, 1, 2
Rule: `playbook/verify-recipe.md` · "1: a check failed; 2: it crashed"
- framesmith verify-recipe trial (2026-12-05): the procedure said only "exit non-zero", so a twin could pass by crashing. The recipe's journeys used 0/1/2 and wrote `result.json`.

### Read $? unpiped
Rule: `playbook/verify-recipe.md` · "Run journeys and twins unpiped and read `$?` on the next line"
- framesmith verify-recipe trial (2026-12-05): the shells were zsh, with no `PIPESTATUS`; the verifier's first Setup echoes were wrong, and a twin loop piped through `tail` lost the exit codes and had to be rerun.

### Verifier reads $? unpiped
Rule: `agents/verifier.md` · "Read an exit code from `$?` on the line after an unpiped command"
- framesmith verify-recipe trial (2026-12-05): see "Read $? unpiped".

### Doctor changes nothing
Rule: `playbook/verify-recipe.md` · "whatever it starts runs against a throwaway data dir"
- framesmith verify-recipe trial (2026-12-05): framesmith's CLI creates its data dir on import, so even `help` would write to `~/.framesmith`. Doctor ran it against a throwaway `FRAMESMITH_HOME` and checked it stayed empty.

### Per-run values and the export line
Rule: `playbook/verify-recipe.md` · "Setup ends by printing one `export` line"
- framesmith verify-recipe trial (2026-12-05): the SHA and copy path differ per run, and an agent's shell tool starts a fresh shell per call, so `COPY` and `EVIDENCE` vanished between Setup and the journey.

### Setup time with cache state
Rule: `playbook/verify-recipe.md` · "the measured time with the cache state"
- framesmith verify-recipe trial (2026-12-05): `npm ci` took 12 s warm; cold depends on the network.

### Dry run before the verifier
Rule: `playbook/verify-recipe.md` · "run Setup, Doctor, every journey, every twin and Cleanup yourself"
- framesmith verify-recipe trial (2026-12-05): the writer's dry run found two recipe bugs before the verifier did. Nobody else measures Setup or tries Doctor: the scout never runs the app.

### Snapshot for the proof
Rule: `playbook/verify-recipe.md` · "`npx banneret snapshot .banneret/verify.md .banneret/verify` prints the SHA"
- framesmith verify-recipe trial (2026-12-05): see "Snapshot uncommitted work with the command".

### What the proof verifier gets
Rule: `playbook/verify-recipe.md` · "the repo path, the pinned SHA and these claims"
- framesmith verify-recipe trial (2026-12-05): "nothing else" forbade the claims, the repo and ground truth that the verifier contract requires; the writer sent them anyway.
- framesmith trial and banneret recipe re-proof (2026-12-05): both proofs handed the verifier a pre-made copy and told it to skip Setup's `mktemp` and `git archive` lines, so those lines were never proven. The verifier now makes its own copy by running Setup as written.

### Second pin check before Cleanup
Rule: `playbook/verify-recipe.md` · "second pin check runs right before Cleanup"
- framesmith verify-recipe trial (2026-12-05): the contract's report-time pin check and the Cleanup claim contradicted each other, since Cleanup deletes the copy.

### Proven names its journeys
Rule: `playbook/verify-recipe.md` · "journeys <numbers> of <total>"
- framesmith verify-recipe trial (2026-12-05): a `Proven:` line sat over three journeys still marked `unproven`; a reader could take it as covering the whole file.

### Budget the re-run
Rule: `playbook/verify-recipe.md` · "A defect's re-run costs a full Setup"
- framesmith verify-recipe trial (2026-12-05): a re-run in a fresh copy means `npm ci` and a build per defect on an app like framesmith.

### Scout cap for the interview
Rule: `playbook/verify-recipe.md` · "an 800-word report cap"
- framesmith verify-recipe trial (2026-12-05): the Haiku scout went to 438 words on three surfaces and left five e2e specs unread, marking its own gap.

### Scout cap set by the brief
Rule: `agents/scout.md` · "unless the brief sets another cap"
- framesmith verify-recipe trial (2026-12-05): see "Scout cap for the interview".

### Servers only through journeys
Rule: `agents/verifier.md` · "Drive servers only through the recipe's journey commands"
- framesmith verify-recipe trial (2026-12-05): the foreground-only rule leaves a verifier no way to poke a server by hand; the one-command journey is the way.

## Watching

### Hash rendered output for renderer fixes
Status: watching
- #258: hashing the rendered markup of five untouched variants against the base settled "no regression" in one command.

### Symlink dependencies into scratch copies
Status: watching
- #252: symlinking `node_modules` into each `git archive` copy made the preflight pass with no toolchain trouble.
