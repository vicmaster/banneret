import test from 'node:test';
import assert from 'node:assert/strict';
import { chmod, lstat, mkdir, mkdtemp, readFile, readdir, readlink, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { init, DENY } from '../src/init.js';

const ROOT = join(fileURLToPath(import.meta.url), '..', '..');
const out = () => mkdtemp(join(tmpdir(), 'banneret-init-'));
const read = (dir, ...path) => readFile(join(dir, ...path), 'utf8');

// Stands in for npx: records each call, answers like verderer and framesmith.
// `bind: false` is a framesmith from before it had the bind command.
function fakeRun({ bind = true } = {}) {
  const calls = [];
  const says = {
    'verderer scan': 'CLAUDE.md (untracked)\n9 active · 9 new · 0 reworded · 0 retired → /x/.claude/verderer.json',
    'framesmith doctor': 'Render: ok (2s)\nReady.',
    'framesmith help': bind ? '  framesmith bind [dir] [--name <workspace>]' : '  framesmith verify <canvasIdOrName>',
    'framesmith bind': 'Bound: /x/.framesmith',
  };
  const run = (cmd, args) => {
    calls.push([cmd, ...args].join(' '));
    return { ok: true, output: says[`${args[1]} ${args[2]}`], error: '' };
  };
  return { run, calls };
}

const setUp = (outDir, opts = {}) => init({ root: ROOT, outDir, run: fakeRun().run, ...opts });
const statuses = ({ steps }, name) => steps.filter((s) => s.name === name).map((s) => s.status);

async function everyFile(dir, base = dir) {
  const files = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await everyFile(path, base)));
    else files.push(path);
  }
  return files;
}

test('a new repo gets rules, agents, deny rules, ignore lines and a ledger scan', async () => {
  const dir = await out();
  const { run, calls } = fakeRun();
  const result = await init({ root: ROOT, outDir: dir, run });

  const rules = await read(dir, 'CLAUDE.md');
  assert.match(rules, /^# banneret-init-/);
  assert.match(rules, /^## Workflow$/m);
  assert.ok((await lstat(join(dir, 'AGENTS.md'))).isSymbolicLink());
  assert.equal(await readlink(join(dir, 'AGENTS.md')), 'CLAUDE.md');
  assert.ok(existsSync(join(dir, '.claude', 'agents', 'verifier.md')));
  assert.ok(existsSync(join(dir, '.claude', 'commands', 'pipeline.md')));
  assert.deepEqual(JSON.parse(await read(dir, '.claude', 'settings.json')), { permissions: { deny: DENY } });
  assert.match(await read(dir, '.gitignore'), /^\.claude\/settings\.local\.json$/m);
  assert.deepEqual(calls, [`npx -y verderer scan ${dir}`]);
  assert.match(result.steps.find((s) => s.name === 'ledger').detail, /^9 active · 9 new · 0 reworded · 0 retired$/);
  assert.match(result.next.join('\n'), /Fill CLAUDE\.md/);
});

test('without design, nothing the repo gets names framesmith', async () => {
  const dir = await out();
  const { run, calls } = fakeRun();
  const result = await init({ root: ROOT, outDir: dir, run });

  for (const file of await everyFile(dir)) {
    assert.doesNotMatch(await readFile(file, 'utf8'), /framesmith/i, file);
  }
  assert.doesNotMatch(calls.join('\n'), /framesmith/);
  assert.doesNotMatch(JSON.stringify(result), /framesmith/i);
  assert.ok(!existsSync(join(dir, '.framesmith')));
});

test('design adds its rules once, runs the framesmith doctor and binds the repo', async () => {
  const dir = await out();
  const { run, calls } = fakeRun();
  await init({ root: ROOT, outDir: dir, design: true, run });
  const again = await init({ root: ROOT, outDir: dir, design: true, run });

  const rules = await read(dir, 'CLAUDE.md');
  assert.equal(rules.match(/^## Design$/gm).length, 1);
  assert.match(rules, /canvases in `\.framesmith\/` are the source of truth/);
  assert.deepEqual(statuses(again, 'design'), ['kept']);
  assert.deepEqual(statuses(again, 'doctor'), ['ran']);
  assert.deepEqual(statuses(again, 'bind'), ['ran']);
  assert.deepEqual(calls.slice(0, 4), [
    `npx -y verderer scan ${dir}`,
    'npx -y framesmith doctor',
    'npx -y framesmith help',
    `npx -y framesmith bind ${dir}`,
  ]);
  assert.doesNotMatch(again.next.join('\n'), /canvas_bind/);
});

test('a framesmith with no bind command is not asked to bind', async () => {
  const dir = await out();
  const { run, calls } = fakeRun({ bind: false });
  const result = await init({ root: ROOT, outDir: dir, design: true, run });

  assert.deepEqual(statuses(result, 'bind'), ['skipped']);
  assert.ok(!calls.some((c) => c.startsWith('npx -y framesmith bind')));
  assert.match(result.next.join('\n'), /ask the agent to bind this repo to framesmith \(canvas_bind\)/);
});

test('a second run changes no file', async () => {
  const dir = await out();
  await setUp(dir, { design: true });
  const snapshot = async () => Object.fromEntries(await Promise.all((await everyFile(dir)).map(async (f) => [f, await readFile(f, 'utf8')])));
  const before = await snapshot();
  const again = await setUp(dir, { design: true });

  assert.deepEqual(await snapshot(), before);
  assert.deepEqual(statuses(again, 'rules'), ['kept']);
  assert.deepEqual(statuses(again, 'settings'), ['kept']);
  assert.deepEqual(statuses(again, 'gitignore'), ['kept']);
});

test('what the repo already has is kept', async () => {
  const dir = await out();
  await mkdir(join(dir, '.claude'));
  await writeFile(join(dir, 'CLAUDE.md'), '# Mine\n\n- Never rename the public API.\n');
  await writeFile(join(dir, '.claude', 'settings.json'), JSON.stringify({ hooks: { Stop: [] }, permissions: { allow: ['Bash(npm test)'], deny: ['Read(./keys/**)'] } }));
  await writeFile(join(dir, '.gitignore'), 'node_modules/');
  const result = await setUp(dir, { rules: join(ROOT, 'README.md') });

  assert.equal(await read(dir, 'CLAUDE.md'), '# Mine\n\n- Never rename the public API.\n');
  assert.deepEqual(JSON.parse(await read(dir, '.claude', 'settings.json')), {
    hooks: { Stop: [] },
    permissions: { allow: ['Bash(npm test)'], deny: ['Read(./keys/**)', ...DENY] },
  });
  assert.match(await read(dir, '.gitignore'), /^node_modules\/\n\n\.claude\/settings\.local\.json\n/);
  assert.doesNotMatch(result.next.join('\n'), /Fill/);
});

test('a starter rules file becomes the rules', async () => {
  const dir = await out();
  const starter = join(await out(), 'starter.md');
  await writeFile(starter, '# Starter\n\n- Never commit to master.\n');
  await setUp(dir, { rules: starter });

  assert.equal(await read(dir, 'CLAUDE.md'), '# Starter\n\n- Never commit to master.\n');
});

test('rules that live in AGENTS.md are linked, not copied', async () => {
  const dir = await out();
  await writeFile(join(dir, 'AGENTS.md'), '# Shared\n');
  await setUp(dir, { design: true });

  assert.equal(await readlink(join(dir, 'CLAUDE.md')), 'AGENTS.md');
  assert.match(await read(dir, 'AGENTS.md'), /^# Shared\n\n## Design$/m);
});

test('codex gets its rules in AGENTS.md, and a repo keeps its tools on the next run', async () => {
  const dir = await out();
  await setUp(dir, { targets: ['codex'] });
  await setUp(dir);

  const rules = await read(dir, 'AGENTS.md');
  assert.match(rules, /^## Workflow$/m);
  assert.equal(rules.match(/banneret:pipeline/g).length, 2);
  assert.ok(existsSync(join(dir, '.codex', 'agents', 'scout.toml')));
  for (const absent of ['CLAUDE.md', '.claude']) assert.ok(!existsSync(join(dir, absent)), absent);
});

test('with both tools the playbook stays out of CLAUDE.md', async () => {
  const dir = await out();
  await setUp(dir, { targets: ['claude', 'codex'] });

  assert.doesNotMatch(await read(dir, 'CLAUDE.md'), /banneret:pipeline/);
  assert.ok((await lstat(join(dir, 'AGENTS.md'))).isFile());
  assert.match(await read(dir, 'AGENTS.md'), /banneret:pipeline/);
});

test('a harness ignored whole and a broken settings file are left alone', async () => {
  const dir = await out();
  await mkdir(join(dir, '.claude'));
  await writeFile(join(dir, '.gitignore'), '.claude/\n');
  await writeFile(join(dir, '.claude', 'settings.json'), '{ not json');
  const result = await setUp(dir);

  assert.equal(await read(dir, '.gitignore'), '.claude/\n');
  assert.equal(await read(dir, '.claude', 'settings.json'), '{ not json');
  assert.deepEqual(statuses(result, 'settings'), ['failed']);
});

test('an unknown target writes nothing', async () => {
  const dir = await out();
  await assert.rejects(setUp(dir, { targets: ['cursor'] }), /unknown target "cursor"/);
  assert.deepEqual(await readdir(dir), []);
});

test('the command prints each step and exits 1 when the scan cannot run', { skip: process.platform === 'win32' }, async () => {
  const dir = await out();
  const bin = await out();
  await writeFile(join(bin, 'npx'), '#!/bin/sh\necho "no network" >&2\nexit 1\n');
  await chmod(join(bin, 'npx'), 0o755);
  const res = spawnSync('node', [join(ROOT, 'bin', 'banneret.js'), 'init', '--out', dir], {
    encoding: 'utf8',
    env: { ...process.env, PATH: `${bin}${delimiter}${process.env.PATH}` },
  });

  assert.equal(res.status, 1);
  assert.match(res.stdout, /^rules +wrote +CLAUDE\.md, a skeleton to fill$/m);
  assert.match(res.stdout, /^ledger +failed +verderer scan did not run; later: npx verderer scan$/m);
  assert.match(res.stdout, /^- Once the first feature works, run \/verify-recipe\.$/m);
  assert.ok(existsSync(join(dir, '.claude', 'agents', 'scout.md')));
});
