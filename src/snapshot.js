// Snapshot: a commit object of HEAD plus every tracked change plus the untracked
// paths named, built in a temp index. It never touches a branch, the real index,
// the stash or the working tree, and keeps the commit reachable under a ref so a
// SHA cited in a decision log survives gc.
import { copyFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

export const SNAPSHOT_REFS = 'refs/banneret/snapshots';

export function snapshot({ cwd = process.cwd(), paths = [] } = {}) {
  const git = (args, env = {}) =>
    execFileSync('git', args, { cwd, encoding: 'utf8', env: { ...process.env, ...env } }).trim();

  const head = git(['rev-parse', '--verify', 'HEAD^{commit}']);
  const realIndex = resolve(cwd, git(['rev-parse', '--git-path', 'index']));
  const scratch = mkdtempSync(join(tmpdir(), 'banneret-snapshot-'));
  const index = { GIT_INDEX_FILE: join(scratch, 'index') };

  try {
    if (existsSync(realIndex)) copyFileSync(realIndex, index.GIT_INDEX_FILE);
    else git(['read-tree', 'HEAD'], index);

    git(['add', '--update'], index);
    if (paths.length) git(['add', '--', ...paths], index);

    const tree = git(['write-tree'], index);
    const named = paths.length ? `, plus ${paths.join(', ')}` : '';
    const sha = git(['commit-tree', tree, '-p', head, '-m', `banneret snapshot of ${head.slice(0, 12)} with tracked changes${named}`]);
    git(['update-ref', `${SNAPSHOT_REFS}/${sha.slice(0, 12)}`, sha]);
    return sha;
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}
