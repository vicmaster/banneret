import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCanonical } from '../src/compile.js';

const ROOT = join(fileURLToPath(import.meta.url), '..', '..');
// A rule that adds words merges or cuts something (playbook/evidence.md).
const WORD_CAPS = { 'pipeline.md': 1950, 'verify-recipe.md': 600 };

const read = (path) => readFile(join(ROOT, path), 'utf8');

for (const [name, cap] of Object.entries(WORD_CAPS)) {
  test(`${name} stays under its word cap`, async () => {
    const { body } = parseCanonical(await read(`playbook/${name}`), name);
    const words = body.split(/\s+/).filter(Boolean).length;
    assert.ok(words <= cap, `${name} has ${words} words, cap is ${cap}`);
  });
}

test('every evidence entry is a rule anchored in its file, or marked watching', async () => {
  const evidence = await read('playbook/evidence.md');
  const entries = evidence.split(/^### /m).slice(1);
  assert.ok(entries.length > 0);

  for (const entry of entries) {
    const title = entry.split('\n')[0];
    if (/^Status: watching$/m.test(entry)) continue;

    const rule = entry.match(/^Rule: `(.+?)` · "(.+)"$/m);
    assert.ok(rule, `"${title}" needs a Rule line or Status: watching`);

    const [, file, anchor] = rule;
    assert.ok((await read(file)).includes(anchor), `"${title}": anchor not found in ${file}: ${anchor}`);
  }
});
