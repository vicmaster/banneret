// Sets a repo up for the pipeline in one go: a rules file, the compiled agents,
// deny rules for secrets, ignore lines, and a rule ledger (verderer). Design
// rules, the framesmith check and its binding come only with `design`, so a
// repo with no interface never hears of framesmith. Never overwrites a file it did not
// write and never commits, so it is safe to run again or on an existing repo.
import { readFile, writeFile, mkdir, symlink } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { basename, dirname, join, relative } from 'node:path';
import { compile, TARGETS } from './compile.js';

// Reading a secret into a session can't be undone, so prose is not enough.
export const DENY = ['Read(./.env)', 'Read(./.env.*)'];
const IGNORES = ['.claude/settings.local.json', '.claude/worktrees/', '.claude/verderer-probes/'];

const skeleton = (name) => `# ${name}

<!-- Only what an agent gets wrong without being told. A rule the code, the tests or a linter already shows doesn't belong here. -->

## What this is

## Stack

## Commands

## Workflow
`;

const DESIGN_RULES = `## Design

- Design every screen with the framesmith MCP tools, and no other design tool, before writing any code for it.
- Don't code a screen until its canvas is \`READY\` and the user has approved it in the viewer.
- The canvases in \`.framesmith/\` are the source of truth for the design: make a visual change in the canvas first, then in the code.`;

const step = (name, status, detail) => ({ name, status, detail });

export function runCommand(cmd, args) {
  const res = spawnSync(cmd, args, { encoding: 'utf8', shell: process.platform === 'win32' });
  return { ok: res.status === 0, output: (res.stdout ?? '').trim(), error: (res.stderr ?? '').trim() };
}

// A repo already set up keeps its tools: each target's agents live in .<target>/agents.
export function existingTargets(outDir) {
  return Object.keys(TARGETS).filter((target) => existsSync(join(outDir, `.${target}`, 'agents')));
}

async function link(outDir, from, to) {
  try {
    await symlink(to, join(outDir, from));
    return step('rules', 'linked', `${from} -> ${to}`);
  } catch (err) {
    return step('rules', 'skipped', `${from} not linked to ${to} (${err.code ?? err.message})`);
  }
}

async function setUpRules(outDir, targets, starter) {
  const main = targets.includes('claude') ? 'CLAUDE.md' : 'AGENTS.md';
  const twin = main === 'CLAUDE.md' ? 'AGENTS.md' : 'CLAUDE.md';
  const has = (file) => existsSync(join(outDir, file));
  // One file can answer to both names only while compile writes nothing into
  // AGENTS.md: the Codex target puts the whole playbook there.
  const shared = !targets.includes('codex');
  const steps = [];

  if (has(main)) {
    steps.push(step('rules', 'kept', main));
  } else if (shared && has(twin)) {
    steps.push(await link(outDir, main, twin));
  } else {
    await writeFile(join(outDir, main), starter ? await readFile(starter, 'utf8') : skeleton(basename(outDir)));
    steps.push(step('rules', 'wrote', starter ? `${main} from ${starter}` : `${main}, a skeleton to fill`));
  }

  if (shared && !has(twin)) steps.push(await link(outDir, twin, main));

  return { main, steps };
}

async function denySecrets(outDir) {
  const file = join('.claude', 'settings.json');
  const path = join(outDir, file);
  let settings = {};

  if (existsSync(path)) {
    try {
      settings = JSON.parse(await readFile(path, 'utf8'));
    } catch {
      settings = null;
    }
    if (settings === null || typeof settings !== 'object' || Array.isArray(settings)) {
      return step('settings', 'failed', `${file} is not a JSON object; left as it is`);
    }
  }

  const deny = settings.permissions?.deny ?? [];
  const missing = DENY.filter((rule) => !deny.includes(rule));
  if (!missing.length) return step('settings', 'kept', `${file} already denies ${DENY.join(', ')}`);

  settings.permissions = { ...settings.permissions, deny: [...deny, ...missing] };
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(settings, null, 2)}\n`);
  return step('settings', 'wrote', `${file} denies ${missing.join(', ')}`);
}

async function ignoreLocalFiles(outDir) {
  const path = join(outDir, '.gitignore');
  const current = existsSync(path) ? await readFile(path, 'utf8') : '';
  const lines = current.split('\n').map((line) => line.trim());
  // A repo that ignores its whole harness chose to keep it private.
  if (lines.includes('.claude/') || lines.includes('.claude')) return step('gitignore', 'kept', '.claude/ is ignored whole');

  const missing = IGNORES.filter((line) => !lines.includes(line));
  if (!missing.length) return step('gitignore', 'kept', 'already ignores the local files');

  const lead = current && !current.endsWith('\n') ? '\n' : '';
  await writeFile(path, `${current}${lead}${current ? '\n' : ''}${missing.join('\n')}\n`);
  return step('gitignore', 'wrote', `ignores ${missing.join(', ')}`);
}

async function addDesignRules(outDir, main) {
  const path = join(outDir, main);
  const current = await readFile(path, 'utf8');
  // Added once: a rule the ledger later retires must not come back on a re-run.
  if (/framesmith/i.test(current)) return step('design', 'kept', `${main} already has framesmith rules`);

  await writeFile(path, `${current.trimEnd()}\n\n${DESIGN_RULES}\n`);
  return step('design', 'wrote', `the Design rules in ${main}`);
}

function scanRules(outDir, run) {
  const { ok, output } = run('npx', ['-y', 'verderer', 'scan', outDir]);
  if (!ok) return step('ledger', 'failed', 'verderer scan did not run; later: npx verderer scan');

  return step('ledger', 'ran', output.split('\n').at(-1).replace(/\s*→.*$/, ''));
}

function checkFramesmith(run) {
  const { ok, output, error } = run('npx', ['-y', 'framesmith', 'doctor']);
  const said = [output, ok ? '' : error].filter(Boolean).join('\n');
  return step('doctor', ok ? 'ran' : 'failed', `framesmith doctor\n${said}`.trim());
}

// A framesmith from before `bind` would take the word for no command at all
// and start its server, so its help is asked first.
function bindToFramesmith(outDir, run) {
  const help = run('npx', ['-y', 'framesmith', 'help']);
  if (!help.ok || !help.output.includes('framesmith bind')) {
    return step('bind', 'skipped', 'this framesmith has no bind command');
  }

  const { ok, output, error } = run('npx', ['-y', 'framesmith', 'bind', outDir]);
  return step('bind', ok ? 'ran' : 'failed', `framesmith bind\n${ok ? output : error}`.trim());
}

export async function init({ root, outDir, targets, design = false, rules = null, run = runCommand }) {
  targets ??= existingTargets(outDir);
  if (!targets.length) targets = ['claude'];
  // Checked here too, before the first file is written.
  const unknown = targets.find((target) => !TARGETS[target]);
  if (unknown) throw new Error(`unknown target "${unknown}" (have: ${Object.keys(TARGETS).join(', ')})`);
  await mkdir(outDir, { recursive: true });

  const { main, steps } = await setUpRules(outDir, targets, rules);

  const written = await compile({ root, outDir, targets });
  for (const [target, files] of Object.entries(written)) {
    steps.push(step('agents', 'wrote', [target, ...files.map((file) => relative(outDir, file))].join('\n')));
  }

  if (targets.includes('claude')) steps.push(await denySecrets(outDir));
  steps.push(await ignoreLocalFiles(outDir));
  if (design) steps.push(await addDesignRules(outDir, main));
  // Last of the file steps, so the ledger starts with every rule written above.
  steps.push(scanRules(outDir, run));
  if (design) steps.push(checkFramesmith(run), bindToFramesmith(outDir, run));

  return { main, steps, next: nextSteps({ main, steps, design, targets }) };
}

function nextSteps({ main, steps, design, targets }) {
  const next = [];
  if (steps.some((s) => s.name === 'rules' && s.status === 'wrote')) next.push(`Fill ${main}.`);
  next.push(
    targets.includes('claude')
      ? 'Once the first feature works, run /verify-recipe.'
      : 'Once the first feature works, ask for the verify recipe.',
  );
  if (design) {
    next.push('If the doctor lists a client as not set up: npx framesmith install.');
    const bound = steps.some((s) => s.name === 'bind' && s.status === 'ran');
    if (!bound) next.push('In your first session, ask the agent to bind this repo to framesmith (canvas_bind).');
  }
  return next;
}
