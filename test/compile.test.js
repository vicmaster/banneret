import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compile, parseCanonical } from '../src/compile.js';

const ROOT = join(fileURLToPath(import.meta.url), '..', '..');
const out = () => mkdtemp(join(tmpdir(), 'banneret-'));

test('claude target emits agents with mapped model and the pipeline command', async () => {
  const dir = await out();
  await compile({ root: ROOT, outDir: dir, targets: ['claude'] });
  const scout = await readFile(join(dir, '.claude', 'agents', 'scout.md'), 'utf8');
  assert.match(scout, /^name: scout$/m);
  assert.match(scout, /^model: haiku$/m); // tier: cheap
  assert.match(scout, /Conclusions, not dumps/);
  const verifier = await readFile(join(dir, '.claude', 'agents', 'verifier.md'), 'utf8');
  assert.match(verifier, /^model: sonnet$/m); // tier: standard
  const cmd = await readFile(join(dir, '.claude', 'commands', 'pipeline.md'), 'utf8');
  assert.match(cmd, /\$ARGUMENTS/);
  assert.match(cmd, /3b · Second round on the fixes/);
  const recipe = await readFile(join(dir, '.claude', 'commands', 'verify-recipe.md'), 'utf8');
  assert.match(recipe, /^description: Write and prove this repo's verify recipe/m);
  assert.match(recipe, /\$ARGUMENTS/);
  assert.match(recipe, /broken twin/);
});

test('codex target emits required TOML fields and enforces read-only scouts', async () => {
  const dir = await out();
  await compile({ root: ROOT, outDir: dir, targets: ['codex'] });
  const scout = await readFile(join(dir, '.codex', 'agents', 'scout.toml'), 'utf8');
  assert.match(scout, /^name = "scout"$/m);
  assert.match(scout, /^description = ".+"$/m);
  assert.match(scout, /^sandbox_mode = "read-only"$/m); // access: read → enforced
  assert.match(scout, /^developer_instructions = '''$/m);
  const verifier = await readFile(join(dir, '.codex', 'agents', 'verifier.toml'), 'utf8');
  assert.doesNotMatch(verifier, /sandbox_mode/); // access: read+exec inherits
});

test('codex AGENTS.md block is idempotent and preserves existing content', async () => {
  const dir = await out();
  await writeFile(join(dir, 'AGENTS.md'), '# My project\n\nExisting instructions.\n');
  await compile({ root: ROOT, outDir: dir, targets: ['codex'] });
  await compile({ root: ROOT, outDir: dir, targets: ['codex'] }); // run twice
  const content = await readFile(join(dir, 'AGENTS.md'), 'utf8');
  assert.match(content, /Existing instructions\./);
  assert.equal(content.match(/banneret:pipeline/g).length, 2); // one open + one close marker
  assert.match(content, /explicitly spawn/);
});

test('codex target writes the verify recipe beside AGENTS.md and points to it from the block', async () => {
  const dir = await out();
  await compile({ root: ROOT, outDir: dir, targets: ['codex'] });
  await compile({ root: ROOT, outDir: dir, targets: ['codex'] }); // run twice
  const recipe = await readFile(join(dir, '.codex', 'banneret', 'verify-recipe.md'), 'utf8');
  assert.match(recipe, /broken twin/);
  const agentsMd = await readFile(join(dir, 'AGENTS.md'), 'utf8');
  assert.equal(agentsMd.match(/follow \.codex\/banneret\/verify-recipe\.md/g).length, 1);
  assert.doesNotMatch(agentsMd, /broken twin/); // the procedure stays out of AGENTS.md
});

test('list shows the agents, the pipeline and the verify recipe', () => {
  const list = execFileSync('node', [join(ROOT, 'bin', 'banneret.js'), 'list'], { encoding: 'utf8' });
  assert.match(list, /^scout \(cheap, read\) — Read-only reconnaissance\.$/m);
  assert.match(list, /^pipeline — /m);
  assert.match(list, /^verify-recipe — Write and prove this repo's verify recipe \(\.banneret\/verify\.md\), .+\.$/m);
});

test('parseCanonical rejects missing frontmatter and missing keys', () => {
  assert.throws(() => parseCanonical('no frontmatter', 'x.md'), /missing frontmatter/);
  assert.throws(() => parseCanonical('---\nname: a\n---\nbody', 'x.md'), /needs "summary"/);
});
