import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile, appendFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { appendRow, auditLog } from '../src/log.js';

const BIN = join(fileURLToPath(import.meta.url), '..', '..', 'bin', 'banneret.js');
const NOW = new Date('2026-12-05T10:00:00Z');

async function repo() {
  const dir = await mkdtemp(join(tmpdir(), 'banneret-log-'));
  const git = (...args) => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8' }).trim();
  git('init', '-q');
  await writeFile(join(dir, 'a.js'), 'one\ntwo\nthree\n');
  git('add', '.');
  git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'init');
  return { dir, sha: git('rev-parse', 'HEAD'), blob: git('rev-parse', 'HEAD:a.js') };
}

const logIn = (dir) => join(dir, '.banneret', 'runs', '2026-12-05-test.tsv');

test('log writes the header once, stamps ts, and flattens tabs and newlines', async () => {
  const { dir } = await repo();
  const file = logIn(dir);
  await appendRow(file, ['spec', 'froze it', 'why\tnot', 'a.js', 'ok'], NOW);
  await appendRow(file, ['build', 'line\nbreak', 'because', 'a.js:2', 'green'], NOW);

  const lines = (await readFile(file, 'utf8')).trimEnd().split('\n');
  assert.equal(lines.length, 3);
  assert.equal(lines[0], 'ts\tphase\tdecision\twhy\tevidence\tresult');
  assert.equal(lines[1], '2026-12-05T10:00:00.000Z\tspec\tfroze it\twhy not\ta.js\tok');
  assert.equal(lines[2].split('\t')[2], 'line break');
});

test('log git-ignores .banneret/runs whenever the file is missing, and never overwrites it', async () => {
  const { dir } = await repo();
  await appendRow(logIn(dir), ['spec', 'd', 'w', 'a.js', 'r'], NOW);
  const ignore = join(dir, '.banneret', 'runs', '.gitignore');
  assert.equal(await readFile(ignore, 'utf8'), '*\n');

  await writeFile(ignore, 'kept by the user\n');
  await appendRow(join(dir, '.banneret', 'runs', 'other.tsv'), ['spec', 'd', 'w', 'a.js', 'r'], NOW);
  assert.equal(await readFile(ignore, 'utf8'), 'kept by the user\n');

  await rm(ignore);
  await appendRow(logIn(dir), ['spec', 'd', 'w', 'a.js', 'r'], NOW);
  assert.equal(await readFile(ignore, 'utf8'), '*\n'); // deleting it brings it back

  const made = await repo(); // runs/ already exists before the first log row
  await mkdir(join(made.dir, '.banneret', 'runs', 'briefs'), { recursive: true });
  await appendRow(logIn(made.dir), ['spec', 'd', 'w', 'a.js', 'r'], NOW);
  assert.equal(await readFile(join(made.dir, '.banneret', 'runs', '.gitignore'), 'utf8'), '*\n');

  const elsewhere = await mkdtemp(join(tmpdir(), 'banneret-log-'));
  await appendRow(join(elsewhere, 'notes.tsv'), ['spec', 'd', 'w', 'x', 'r'], NOW);
  assert.ok(!existsSync(join(elsewhere, '.gitignore')));
});

test('log rejects the wrong number of cells', async () => {
  await assert.rejects(appendRow('x.tsv', ['only', 'four', 'cells', 'here']), /needs 5 cells/);
});

test('audit passes when every pointer resolves, with or without a space after the comma', async () => {
  const { dir, sha } = await repo();
  const file = logIn(dir);
  await appendRow(file, ['spec', 'd', 'w', `commit ${sha.slice(0, 7)}`, 'r'], NOW);
  await appendRow(file, ['build', 'd', 'w', 'a.js, a.js:3', 'r'], NOW);
  await appendRow(file, ['fix', 'd', 'w', `a.js,a.js:1,commit ${sha}`, 'r'], NOW);

  const result = await auditLog(file);
  assert.deepEqual(result.problems, []);
  assert.equal(result.rows, 3);
  assert.equal(result.checked, 6);
});

test('audit fails on each kind of unresolved pointer and malformed row', async () => {
  const { dir, blob } = await repo();
  const file = logIn(dir);
  await appendRow(file, ['a', 'd', 'w', `commit ${blob}`, 'r'], NOW);
  await appendRow(file, ['b', 'd', 'w', 'missing.js', 'r'], NOW);
  await appendRow(file, ['c', 'd', 'w', 'a.js:4', 'r'], NOW);
  await appendRow(file, ['d', 'd', 'w', '', 'r'], NOW);
  await appendFile(file, 'too\tfew\tcells\n');
  await appendFile(file, '1\t2\t3\t4\ta.js\t6\t7\n');

  const { problems } = await auditLog(file);
  assert.deepEqual(problems.map((p) => p.line), [2, 3, 4, 5, 6, 7]);
  assert.match(problems[0].message, /commit not found/);
  assert.match(problems[1].message, /file not found/);
  assert.match(problems[2].message, /file has 3 lines/);
  assert.match(problems[3].message, /empty evidence/);
  assert.match(problems[4].message, /3 cells/);
  assert.match(problems[5].message, /7 cells/);
});

test('audit lists URLs and issue numbers as not checked, not as failures', async () => {
  const { dir } = await repo();
  const file = logIn(dir);
  await appendRow(file, ['a', 'd', 'w', 'https://example.com/x, #123', 'r'], NOW);

  const { problems, unchecked } = await auditLog(file);
  assert.deepEqual(problems, []);
  assert.deepEqual(unchecked.map((u) => u.pointer), ['https://example.com/x', '#123']);
});

test('audit fails prose that is not a pointer', async () => {
  const { dir } = await repo();
  const file = logIn(dir);
  await appendRow(file, ['a', 'd', 'w', 'tests green, a.js', 'r'], NOW);

  const { problems, checked } = await auditLog(file);
  assert.deepEqual(problems.map((p) => p.message), ['"tests green": not a pointer']);
  assert.equal(checked, 1);
});

test('audit fails absolute paths and paths outside the repo, even when the file exists', async () => {
  const { dir } = await repo();
  const outside = join(dir, '..', 'outside.txt');
  await writeFile(outside, 'x\n');
  const top = execFileSync('git', ['-C', dir, 'rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
  const file = logIn(dir);
  await appendRow(file, ['a', 'd', 'w', `/etc/hosts, ../outside.txt, ${outside}, src/../../outside.txt, ${join(top, 'a.js')}, ..`, 'r'], NOW);
  await appendRow(file, ['b', 'd', 'w', './a.js, sub/../a.js:1', 'r'], NOW);

  const { problems, checked } = await auditLog(file);
  assert.deepEqual(problems.map((p) => [p.line, p.message.split(': ')[1]]), [
    [2, 'outside the repo'], [2, 'outside the repo'], [2, 'outside the repo'], [2, 'outside the repo'], [2, 'outside the repo'],
    [2, 'outside the repo'],
  ]);
  assert.equal(checked, 2);
});

test('cli: log appends a row and audit exits 1 on a problem, 0 when clean', async () => {
  const { dir } = await repo();
  const file = logIn(dir);
  const run = (...args) => execFileSync('node', [BIN, ...args], { encoding: 'utf8', stdio: 'pipe' });

  run('log', file, 'spec', 'froze it', 'w', 'a.js:1', 'ok');
  assert.match(run('audit', file), /1 rows, 1 pointers resolved, 0 not checked, 0 problems/);

  run('log', file, 'build', 'd', 'w', 'nope.js', 'r');
  assert.throws(() => run('audit', file), (err) => err.status === 1 && /line 3: "nope.js": file not found/.test(err.stdout));
  assert.throws(() => run('log', file, 'too', 'few'), (err) => err.status === 2);
});
