#!/usr/bin/env node
// banneret — compile the canonical sub-agent contracts + pipeline playbook
// into per-tool formats (Claude Code, Codex), and keep a run's decision log.
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';
import { compile, TARGETS, loadSources } from '../src/compile.js';
import { appendRow, auditLog } from '../src/log.js';
import { snapshot, SNAPSHOT_REFS } from '../src/snapshot.js';

const KIT_ROOT = join(fileURLToPath(import.meta.url), '..', '..');

function usage() {
  console.log(`banneret — portable sub-agent pipeline kit

Usage:
  banneret compile [--target claude|codex|all] [--out <dir>]
  banneret list
  banneret log <file> <phase> <decision> <why> <evidence> <result>
  banneret audit <file>
  banneret snapshot [<path>...]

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

function parseFlags(rest) {
  const args = { target: 'all', out: '.' };
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === '--target') args.target = rest[++i];
    else if (rest[i] === '--out') args.out = rest[++i];
    else {
      console.error(`unknown argument: ${rest[i]}`);
      process.exit(2);
    }
  }
  return args;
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
    const targets = args.target === 'all' ? Object.keys(TARGETS) : [args.target];
    const written = await compile({ root: KIT_ROOT, outDir: resolve(args.out), targets });
    for (const [target, files] of Object.entries(written)) {
      console.log(`${target}:`);
      for (const file of files) console.log(`  ${file}`);
    }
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
