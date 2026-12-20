#!/usr/bin/env node
// banneret — compile the canonical sub-agent contracts + pipeline playbook
// into per-tool formats (Claude Code, Codex), set a repo up with them, and keep
// a run's decision log.
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';
import { compile, TARGETS, loadSources } from '../src/compile.js';
import { init } from '../src/init.js';
import { appendRow, auditLog } from '../src/log.js';
import { snapshot, SNAPSHOT_REFS } from '../src/snapshot.js';

const KIT_ROOT = join(fileURLToPath(import.meta.url), '..', '..');

function usage() {
  console.log(`banneret — portable sub-agent pipeline kit

Usage:
  banneret init [--target claude|codex|all] [--out <dir>] [--design] [--rules <file>]
  banneret compile [--target claude|codex|all] [--out <dir>]
  banneret list
  banneret log <file> <phase> <decision> <why> <evidence> <result>
  banneret audit <file>
  banneret snapshot [<path>...]

init      Set a repo up in one go: a rules file (CLAUDE.md, or AGENTS.md for
          Codex; --rules copies your own starter), the compiled agents, deny
          rules for .env files, ignore lines, and a rule ledger (npx verderer
          scan). --design adds the design rules, runs the framesmith doctor
          and binds the repo (npx framesmith bind, when that framesmith has
          it); without it nothing names framesmith. With no --target it
          keeps the tools the repo already has, else claude. Never overwrites
          a rules file, never commits, safe to run again. Exit 1 when a step
          failed.
compile   Write the agent definitions and playbook for the chosen tool(s)
          into <dir> (default: current directory). Idempotent: re-running
          replaces banneret-managed files and the managed AGENTS.md block,
          and touches nothing else.
list      Show the canonical agents and playbook this kit ships.
log       Append one row to a run's decision log (TSV, append-only). Stamps
          ts, writes the header on first use. Convention:
          .banneret/runs/<YYYY-MM-DD>-<slug>.tsv. Writes .banneret/runs/.gitignore
          whenever it is missing and never overwrites it: to commit logs, edit
          that file (deleting it brings it back).
audit     Check a decision log: six cells per row, evidence never empty,
          and every evidence pointer resolves. Pointers, comma-separated:
          "commit <sha>", "<path>" or "<path>:<line>" inside the repo, relative
          to its root. URLs and "#123" are listed as not checked; prose and
          paths outside the repo are problems. Exit 1 on a problem.
snapshot  Commit HEAD plus every tracked change plus the untracked paths
          named, from a temp index, and print the full SHA. Touches no
          branch, index, stash or working tree; keeps the commit under
          ${SNAPSHOT_REFS}/<first 12 of the sha> so it survives gc.
`);
}

// Flags that take a value are the keys of `defaults`; `switches` take none.
function parseFlags(rest, defaults = { target: 'all', out: '.' }, switches = []) {
  const args = { ...defaults };
  for (let i = 0; i < rest.length; i++) {
    const name = rest[i].startsWith('--') ? rest[i].slice(2) : null;
    if (Object.hasOwn(defaults, name)) args[name] = rest[++i];
    else if (switches.includes(name)) args[name] = true;
    else {
      console.error(`unknown argument: ${rest[i]}`);
      process.exit(2);
    }
  }
  return args;
}

const allTargets = (target) => (target === 'all' ? Object.keys(TARGETS) : [target]);

function printSteps({ steps, next }) {
  for (const { name, status, detail } of steps) {
    const [first, ...more] = detail.split('\n');
    console.log(`${name.padEnd(10)}${status.padEnd(8)}${first}`);
    for (const line of more) console.log(`${' '.repeat(18)}${line}`);
  }
  console.log('\nNext:');
  for (const line of next) console.log(`- ${line}`);
}

async function audit(file) {
  const { rows, checked, unchecked, problems } = await auditLog(file);
  for (const { line, message } of problems) console.log(`line ${line}: ${message}`);
  for (const { line, pointer } of unchecked) console.log(`line ${line}: not checked: ${pointer}`);
  console.log(`${rows} rows, ${checked} pointers resolved, ${unchecked.length} not checked, ${problems.length} problems`);
  return problems.length ? 1 : 0;
}

const firstSentence = (text) => text.split(/(?<=\.)\s/)[0];

const [cmd, ...rest] = process.argv.slice(2);

try {
  if (cmd === 'log') {
    if (rest.length !== 6) {
      console.error('usage: banneret log <file> <phase> <decision> <why> <evidence> <result>');
      process.exit(2);
    }
    const [file, ...cells] = rest;
    console.log(await appendRow(file, cells));
  } else if (cmd === 'audit') {
    if (rest.length !== 1) {
      console.error('usage: banneret audit <file>');
      process.exit(2);
    }
    process.exitCode = await audit(rest[0]);
  } else if (cmd === 'snapshot') {
    console.log(snapshot({ paths: rest }));
  } else if (cmd === 'compile') {
    const args = parseFlags(rest);
    const written = await compile({ root: KIT_ROOT, outDir: resolve(args.out), targets: allTargets(args.target) });
    for (const [target, files] of Object.entries(written)) {
      console.log(`${target}:`);
      for (const file of files) console.log(`  ${file}`);
    }
  } else if (cmd === 'init') {
    const args = parseFlags(rest, { target: null, out: '.', rules: null }, ['design']);
    const result = await init({
      root: KIT_ROOT,
      outDir: resolve(args.out),
      targets: args.target ? allTargets(args.target) : undefined,
      design: args.design,
      rules: args.rules && resolve(args.rules),
    });
    printSteps(result);
    if (result.steps.some((s) => s.status === 'failed')) process.exitCode = 1;
  } else if (cmd === 'list') {
    parseFlags(rest);
    const { agents, playbook, recipe } = await loadSources(KIT_ROOT);
    for (const a of agents) console.log(`${a.meta.name} (${a.meta.tier ?? 'standard'}, ${a.meta.access ?? 'read'}) — ${firstSentence(a.meta.summary)}`);
    for (const p of [playbook, recipe]) console.log(`${p.meta.name} — ${firstSentence(p.meta.summary)}`);
  } else {
    usage();
    process.exit(cmd ? 2 : 0);
  }
} catch (err) {
  console.error(err.message);
  process.exit(1);
}
