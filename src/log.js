// Decision log: one append-only TSV per run, and an audit that checks every
// row's evidence pointers against the repo the log lives in.
import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';

export const COLUMNS = ['ts', 'phase', 'decision', 'why', 'evidence', 'result'];
const HEADER = COLUMNS.join('\t');
const RUNS_DIR = join('.banneret', 'runs');

const ignoreExists = (err) => {
  if (err.code !== 'EEXIST') throw err;
};

const clean = (cell) => String(cell).replace(/[\t\r\n]+/g, ' ').trim();

// The `.banneret/runs` directory a log path sits under, if any.
function runsDirOf(file) {
  const at = file.lastIndexOf(sep + RUNS_DIR + sep);
  return at === -1 ? null : file.slice(0, at + 1 + RUNS_DIR.length);
}

export async function appendRow(file, cells, now = new Date()) {
  if (cells.length !== COLUMNS.length - 1) {
    throw new Error(`log needs ${COLUMNS.length - 1} cells (${COLUMNS.slice(1).join(', ')}), got ${cells.length}`);
  }

  const path = resolve(file);
  const runsDir = runsDirOf(path);
  await mkdir(dirname(path), { recursive: true });
  // Whenever it is missing, never over a user's own: deleting it brings it back.
  if (runsDir) await writeFile(join(runsDir, '.gitignore'), '*\n', { flag: 'wx' }).catch(ignoreExists);

  const row = [now.toISOString(), ...cells].map(clean).join('\t');
  const header = existsSync(path) ? '' : `${HEADER}\n`;
  await appendFile(path, `${header}${row}\n`);
  return row;
}

function git(root, args) {
  try {
    execFileSync('git', ['-C', root, ...args], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function repoRoot(dir) {
  try {
    return execFileSync('git', ['-C', dir, 'rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
  } catch {
    throw new Error(`${dir} is not inside a git repository`);
  }
}

// Returns a problem string, null when the pointer resolves, or 'unchecked'.
async function checkPointer(root, pointer) {
  const commit = pointer.match(/^commit ([0-9a-f]{4,40})$/);
  if (commit) return git(root, ['cat-file', '-e', `${commit[1]}^{commit}`]) ? null : 'commit not found';

  if (/^#\d+$/.test(pointer) || /^[a-z][a-z0-9+.-]*:\/\/\S+$/i.test(pointer)) return 'unchecked';
  if (/\s/.test(pointer)) return 'not a pointer';

  const [, path, line] = pointer.match(/^(.+?)(?::(\d+))?$/);
  const full = resolve(root, path);
  const rel = relative(root, full);
  if (isAbsolute(path) || rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) return 'outside the repo';
  if (!existsSync(full)) return 'file not found';
  if (!line) return null;

  const lines = (await readFile(full, 'utf8')).split('\n');
  if (lines.at(-1) === '') lines.pop();
  const n = Number(line);
  return n >= 1 && n <= lines.length ? null : `file has ${lines.length} lines`;
}

export async function auditLog(file) {
  const path = resolve(file);
  const root = repoRoot(dirname(path));
  const lines = (await readFile(path, 'utf8')).split('\n');
  if (lines.at(-1) === '') lines.pop();

  const problems = [];
  const unchecked = [];
  let checked = 0;

  if (lines[0] !== HEADER) problems.push({ line: 1, message: `header is not "${COLUMNS.join(' ')}"` });

  for (let i = 1; i < lines.length; i++) {
    const line = i + 1;
    const cells = lines[i].split('\t');
    if (cells.length !== COLUMNS.length) {
      problems.push({ line, message: `${cells.length} cells, expected ${COLUMNS.length}` });
      continue;
    }

    const evidence = cells[COLUMNS.indexOf('evidence')].trim();
    if (!evidence) {
      problems.push({ line, message: 'empty evidence' });
      continue;
    }

    for (const pointer of evidence.split(/,\s*/).map((p) => p.trim()).filter(Boolean)) {
      const result = await checkPointer(root, pointer);
      if (result === 'unchecked') unchecked.push({ line, pointer });
      else if (result) problems.push({ line, message: `"${pointer}": ${result}` });
      else checked++;
    }
  }

  return { rows: lines.length - 1, checked, unchecked, problems };
}
