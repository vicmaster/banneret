import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { snapshot } from '../src/snapshot.js';

const BIN = join(fileURLToPath(import.meta.url), '..', '..', 'bin', 'banneret.js');

async function repo() {
  const dir = await mkdtemp(join(tmpdir(), 'banneret-snap-'));
  const git = (...args) => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8' }).trim();
  git('init', '-q');
  git('config', 'user.name', 't');
  git('config', 'user.email', 't@t');
  await writeFile(join(dir, 'a.js'), 'one\n');
  await writeFile(join(dir, 'gone.js'), 'old\n');
  git('add', '.');
  git('commit', '-qm', 'init');
  return { dir, git };
}

// The state snapshot must leave alone: HEAD, branch, real index, stash, working tree.
async function state({ dir, git }) {
  return {
    head: git('rev-parse', 'HEAD'),
    branch: git('symbolic-ref', 'HEAD'),
    index: (await readFile(join(dir, '.git', 'index'))).toString('hex'),
    status: git('status', '--porcelain'),
    stash: git('stash', 'list'),
  };
}

test('snapshot holds tracked changes and named untracked paths, nothing else, and touches nothing', async () => {
  const r = await repo();
  await writeFile(join(r.dir, 'a.js'), 'changed\n'); // tracked, unstaged
  await writeFile(join(r.dir, 'staged.js'), 'new and staged\n');
  r.git('add', 'staged.js');
  r.git('rm', '-q', '--cached', 'gone.js'); // tracked deletion, staged
  await mkdir(join(r.dir, '.banneret', 'verify'), { recursive: true });
  await writeFile(join(r.dir, '.banneret', 'verify.md'), 'recipe\n');
  await writeFile(join(r.dir, '.banneret', 'verify', 'j1.sh'), 'journey\n');
  await mkdir(join(r.dir, 'reports'));
  await writeFile(join(r.dir, 'reports', 'unrelated.md'), 'not named\n');
  const before = await state(r);

  const sha = snapshot({ cwd: r.dir, paths: ['.banneret/verify.md', '.banneret/verify'] });

  assert.match(sha, /^[0-9a-f]{40}$/);
  assert.deepEqual(await state(r), before);
  assert.equal(r.git('rev-parse', `${sha}^`), before.head);
  assert.deepEqual(r.git('ls-tree', '-r', '--name-only', sha).split('\n'), [
    '.banneret/verify.md', '.banneret/verify/j1.sh', 'a.js', 'staged.js',
  ]);
  assert.equal(r.git('show', `${sha}:a.js`), 'changed');
  assert.equal(r.git('rev-parse', `refs/banneret/snapshots/${sha.slice(0, 12)}`), sha);
});

test('snapshot with no changes and no paths is a commit of HEAD\'s tree, and can run twice', async () => {
  const r = await repo();
  const first = snapshot({ cwd: r.dir });
  const second = snapshot({ cwd: r.dir });
  for (const sha of [first, second]) {
    assert.equal(r.git('rev-parse', `${sha}^{tree}`), r.git('rev-parse', 'HEAD^{tree}'));
    assert.equal(r.git('rev-parse', `refs/banneret/snapshots/${sha.slice(0, 12)}`), sha);
  }
});

test('snapshot works from a subdirectory, with paths relative to it', async () => {
  const r = await repo();
  await mkdir(join(r.dir, 'sub'));
  await writeFile(join(r.dir, 'sub', 'new.js'), 'x\n');
  await writeFile(join(r.dir, 'a.js'), 'changed\n');
  const sha = snapshot({ cwd: join(r.dir, 'sub'), paths: ['new.js'] });
  assert.deepEqual(r.git('ls-tree', '-r', '--name-only', sha).split('\n'), ['a.js', 'gone.js', 'sub/new.js']);
});

test('cli: snapshot prints the full SHA and fails outside a repo', async () => {
  const r = await repo();
  const out = execFileSync('node', [BIN, 'snapshot'], { cwd: r.dir, encoding: 'utf8' }).trim();
  assert.match(out, /^[0-9a-f]{40}$/);
  const empty = await mkdtemp(join(tmpdir(), 'banneret-snap-'));
  assert.throws(() => execFileSync('node', [BIN, 'snapshot'], { cwd: empty, stdio: 'pipe' }), (err) => err.status === 1);
});
