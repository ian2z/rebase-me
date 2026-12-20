import { describe, it, expect } from 'vitest';
import type { RepoState } from './types';
import {
  computeGraphLayout,
  evaluateGoal,
  executeCommand,
  formatConflictMarkers,
  hasConflictMarkers,
  resolveConflictFile,
  threeWayMerge,
} from './index';

function createBaseRepo(): RepoState {
  return {
    commits: {
      a1b2c3d: {
        id: 'a1b2c3d',
        parents: [],
        message: 'chore: initial commit',
        tree: { 'README.md': '# Rebase Me\n', 'app.js': 'const port = 3000;\n' },
        timestamp: 1700000001,
      },
    },
    branches: {
      main: 'a1b2c3d',
    },
    head: { type: 'branch', ref: 'main' },
    workingTree: { 'README.md': '# Rebase Me\n', 'app.js': 'const port = 3000;\n' },
    staged: {},
    conflicts: {},
    stashes: [],
  };
}

describe('threeWayMerge & conflict helpers', () => {
  it('auto-merges disjoint changes cleanly', () => {
    const base = { a: '1', b: '2' };
    const ours = { a: '10', b: '2' };
    const theirs = { a: '1', b: '20' };
    const result = threeWayMerge(base, ours, theirs);
    expect(result.conflicts).toEqual({});
    expect(result.mergedTree).toEqual({ a: '10', b: '20' });
  });

  it('detects conflict when both sides change the same file differently', () => {
    const base = { 'app.js': 'const port = 3000;' };
    const ours = { 'app.js': 'const port = 8080;' };
    const theirs = { 'app.js': 'const port = 4000;' };
    const result = threeWayMerge(base, ours, theirs);
    expect(result.conflicts['app.js']).toEqual({
      base: 'const port = 3000;',
      ours: 'const port = 8080;',
      theirs: 'const port = 4000;',
    });
  });

  it('formats and detects git conflict markers', () => {
    const marked = formatConflictMarkers('ours line', 'theirs line', 'feat/x');
    expect(marked).toContain('<<<<<<< HEAD');
    expect(marked).toContain('=======');
    expect(marked).toContain('>>>>>>> feat/x');
    expect(hasConflictMarkers(marked)).toBe(true);
    expect(hasConflictMarkers('clean resolved text')).toBe(false);
  });
});

describe('git core commands via shell parser', () => {
  it('handles git init without resetting state', () => {
    const repo = createBaseRepo();
    const res = executeCommand(repo, 'git init');
    expect(res.isError).toBe(false);
    expect(res.stdout).toContain('Reinitialized existing Git repository in ~/repo/.git/');
    expect(res.state.branches.main).toBe('a1b2c3d');
  });

  it('supports staging and committing changes immutably', () => {
    const repo = createBaseRepo();
    const r1 = executeCommand(repo, 'echo "console.log(1);" > index.js');
    expect(r1.mutated).toBe(true);
    expect(repo.workingTree['index.js']).toBeUndefined(); // immutability check

    const r2 = executeCommand(r1.state, 'git add index.js');
    expect(r2.isError).toBe(false);

    const r3 = executeCommand(r2.state, 'git commit -m "feat: add index"');
    expect(r3.isError).toBe(false);
    expect(Object.keys(r3.state.commits)).toHaveLength(2);
    expect(r3.state.branches.main).not.toBe('a1b2c3d');
  });

  it('creates branches and performs fast-forward merge', () => {
    const repo = createBaseRepo();
    let s = executeCommand(repo, 'git switch -c feat/header').state;
    s = executeCommand(s, 'echo "<header>Hi</header>" > header.html').state;
    s = executeCommand(s, 'git add header.html').state;
    s = executeCommand(s, 'git commit -m "feat: add header"').state;

    const featTip = s.branches['feat/header'];
    expect(featTip).toBeDefined();

    s = executeCommand(s, 'git checkout main').state;
    const merged = executeCommand(s, 'git merge feat/header');
    expect(merged.isError).toBe(false);
    expect(merged.stdout).toContain('Fast-forward');
    expect(merged.state.branches.main).toBe(featTip);
  });

  it('handles 3-way merge conflict, resolution, and git merge --continue', () => {
    const repo = createBaseRepo();
    let s = executeCommand(repo, 'git checkout -b feat/port').state;
    s = executeCommand(s, 'echo "const port = 4000;" > app.js').state;
    s = executeCommand(s, 'git add app.js').state;
    s = executeCommand(s, 'git commit -m "feat: use port 4000"').state;

    s = executeCommand(s, 'git checkout main').state;
    s = executeCommand(s, 'echo "const port = 8080;" > app.js').state;
    s = executeCommand(s, 'git add app.js').state;
    s = executeCommand(s, 'git commit -m "fix: use port 8080"').state;

    const conflictRes = executeCommand(s, 'git merge feat/port');
    expect(conflictRes.isError).toBe(true);
    expect(conflictRes.state.conflicts['app.js']).toBeDefined();
    expect(conflictRes.state.pendingOperation?.type).toBe('merge');

    // Cannot commit while conflicts remain
    const blocked = executeCommand(conflictRes.state, 'git commit -m "merge"');
    expect(blocked.isError).toBe(true);

    // Resolve conflict, stage, and continue
    s = resolveConflictFile(
      conflictRes.state,
      'app.js',
      'const port = 8080;\n'
    );
    s = executeCommand(s, 'git add app.js').state;
    const done = executeCommand(s, 'git merge --continue');
    expect(done.isError).toBe(false);
    expect(done.state.pendingOperation).toBeUndefined();
    expect(done.state.conflicts).toEqual({});

    const headCommit = done.state.commits[done.state.branches.main];
    expect(headCommit.parents).toHaveLength(2);
  });

  it('supports git merge --abort', () => {
    const repo = createBaseRepo();
    let s = executeCommand(repo, 'git checkout -b feat/port').state;
    s = executeCommand(s, 'echo "const port = 4000;" > app.js').state;
    s = executeCommand(s, 'git add app.js').state;
    s = executeCommand(s, 'git commit -m "feat: port 4000"').state;

    s = executeCommand(s, 'git checkout main').state;
    s = executeCommand(s, 'echo "const port = 8080;" > app.js').state;
    s = executeCommand(s, 'git add app.js').state;
    s = executeCommand(s, 'git commit -m "fix: port 8080"').state;

    const conflictRes = executeCommand(s, 'git merge feat/port');
    const aborted = executeCommand(conflictRes.state, 'git merge --abort');
    expect(aborted.isError).toBe(false);
    expect(aborted.state.conflicts).toEqual({});
    expect(aborted.state.pendingOperation).toBeUndefined();
    expect(aborted.state.workingTree['app.js']).toBe('const port = 8080;');
  });

  it('supports git rebase cleanly and with conflict + --continue', () => {
    const repo = createBaseRepo();
    let s = executeCommand(repo, 'git checkout -b feat/readme').state;
    s = executeCommand(s, 'echo "# Rebase Me v2" > README.md').state;
    s = executeCommand(s, 'git add README.md').state;
    s = executeCommand(s, 'git commit -m "docs: update readme"').state;

    s = executeCommand(s, 'git checkout main').state;
    s = executeCommand(s, 'echo "const port = 9000;" > app.js').state;
    s = executeCommand(s, 'git add app.js').state;
    s = executeCommand(s, 'git commit -m "chore: bump port"').state;
    const mainTip = s.branches.main;

    s = executeCommand(s, 'git checkout feat/readme').state;
    const rebased = executeCommand(s, 'git rebase main');
    expect(rebased.isError).toBe(false);
    expect(rebased.state.head).toEqual({ type: 'branch', ref: 'feat/readme' });
    const rebasedTip = rebased.state.commits[rebased.state.branches['feat/readme']];
    expect(rebasedTip.parents).toEqual([mainTip]);
  });

  it('handles git rebase conflict, --continue, and --abort', () => {
    const repo = createBaseRepo();
    let s = executeCommand(repo, 'git checkout -b feat/port').state;
    s = executeCommand(s, 'echo "const port = 4000;" > app.js').state;
    s = executeCommand(s, 'git add app.js').state;
    s = executeCommand(s, 'git commit -m "feat: port 4000"').state;

    s = executeCommand(s, 'git checkout main').state;
    s = executeCommand(s, 'echo "const port = 8080;" > app.js').state;
    s = executeCommand(s, 'git add app.js').state;
    s = executeCommand(s, 'git commit -m "fix: port 8080"').state;

    s = executeCommand(s, 'git checkout feat/port').state;
    const rebaseConflict = executeCommand(s, 'git rebase main');
    expect(rebaseConflict.isError).toBe(true);
    expect(rebaseConflict.state.pendingOperation?.type).toBe('rebase');
    expect(rebaseConflict.state.conflicts['app.js']).toBeDefined();

    // Abort path
    const aborted = executeCommand(rebaseConflict.state, 'git rebase --abort');
    expect(aborted.isError).toBe(false);
    expect(aborted.state.head).toEqual({ type: 'branch', ref: 'feat/port' });
    expect(aborted.state.conflicts).toEqual({});

    // Continue path
    let r = resolveConflictFile(
      rebaseConflict.state,
      'app.js',
      'const port = 4000;\n'
    );
    r = executeCommand(r, 'git add app.js').state;
    const cont = executeCommand(r, 'git rebase --continue');
    expect(cont.isError).toBe(false);
    expect(cont.state.head).toEqual({ type: 'branch', ref: 'feat/port' });
    expect(cont.state.pendingOperation).toBeUndefined();
    expect(cont.state.workingTree['app.js']).toBe('const port = 4000;\n');
  });

  it('supports stash push, list, and pop', () => {
    const repo = createBaseRepo();
    let s = executeCommand(repo, 'echo "wip" > app.js').state;
    const pushed = executeCommand(s, 'git stash');
    expect(pushed.isError).toBe(false);
    expect(pushed.state.workingTree['app.js']).toBe('const port = 3000;\n');

    const listed = executeCommand(pushed.state, 'git stash list');
    expect(listed.stdout).toContain('stash@{0}');

    const popped = executeCommand(pushed.state, 'git stash pop');
    expect(popped.state.workingTree['app.js']).toBe('wip');
  });
});

describe('computeGraphLayout', () => {
  it('places main on lane 0 and generates valid Bézier paths for branches', () => {
    let s = createBaseRepo();
    s = executeCommand(s, 'git checkout -b feat/ui').state;
    s = executeCommand(s, 'echo "ui" > ui.css').state;
    s = executeCommand(s, 'git add ui.css').state;
    s = executeCommand(s, 'git commit -m "feat: add ui"').state;

    const layout = computeGraphLayout(s);
    expect(layout.nodes).toHaveLength(2);
    expect(layout.edges).toHaveLength(1);
    const mainNode = layout.nodes.find((n) => n.id === 'a1b2c3d')!;
    expect(mainNode.lane).toBe(0);
    expect(layout.edges[0].path).toContain('C ');
  });
});

describe('evaluateGoal', () => {
  it('normalizes CRLF and trailing whitespace for matchesTree and matches commit messages case-insensitively', () => {
    let s = createBaseRepo();
    s = executeCommand(s, 'echo "hello\r\nworld\r\n" > note.txt').state;
    s = executeCommand(s, 'git add note.txt').state;
    s = executeCommand(s, 'git commit -m "Feat: Add Note"').state;

    const res = evaluateGoal(
      s,
      {
        headOnBranch: 'main',
        branches: {
          main: {
            mustExist: true,
            matchesTree: { 'note.txt': 'hello\nworld' },
            mustContainCommitMessages: ['add note'],
          },
        },
        noConflicts: true,
      },
      ['merge'],
      [{ triggerAction: 'merge', messageKey: 'levels.03.tip_rebase' }]
    );

    expect(res.passed).toBe(true);
    expect(res.triggeredTips).toHaveLength(1);
    expect(res.triggeredTips[0].messageKey).toBe('levels.03.tip_rebase');
    expect(res.checks.length).toBeGreaterThan(0);
    expect(res.checks.every((c) => c.passed)).toBe(true);
  });
});
