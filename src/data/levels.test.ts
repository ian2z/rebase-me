import { describe, it, expect } from 'vitest';
import {
  cloneState,
  evaluateGoal,
  executeCommand,
  resolveConflictFile,
} from '../core';
import { LEVELS, getLevelById } from './levels';

function runAll(levelId: string, commands: string[]) {
  const level = getLevelById(levelId);
  if (!level) throw new Error(`Level not found: ${levelId}`);
  let state = cloneState(level.initialState);
  const actions: string[] = [];

  for (const cmd of commands) {
    const res = executeCommand(state, cmd);
    state = res.state;
    if (res.actionTag) actions.push(res.actionTag);
  }

  return evaluateGoal(state, level.goal, actions, level.alternativeTips);
}

describe('level definitions solvability', () => {
  it('loads 10 ordered levels', () => {
    expect(LEVELS).toHaveLength(10);
    expect(LEVELS.map((l) => l.order)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it('solves 01-first-commit', () => {
    const res = runAll('01-first-commit', [
      'git add index.html',
      'git commit -m "feat: add index page"',
    ]);
    expect(res.passed).toBe(true);
  });

  it('solves 02-branch-and-merge', () => {
    const res = runAll('02-branch-and-merge', [
      'git switch -c feat/header',
      'echo "<header>Nav</header>" > header.html',
      'git add header.html',
      'git commit -m "feat: add header"',
      'git switch main',
      'git merge feat/header',
    ]);
    expect(res.passed).toBe(true);
  });

  it('solves 03-merge-conflict and triggers rebase alternative tip', () => {
    const level = getLevelById('03-merge-conflict')!;
    let state = cloneState(level.initialState);
    const conflictRes = executeCommand(state, 'git merge feat/api-port');
    expect(Object.keys(conflictRes.state.conflicts)).toContain('config.js');
    state = resolveConflictFile(
      conflictRes.state,
      'config.js',
      'export const ENV = "production";\nexport const PORT = 4000;\n'
    );
    state = executeCommand(state, 'git add config.js').state;
    const done = executeCommand(state, 'git merge --continue');
    const evalRes = evaluateGoal(
      done.state,
      level.goal,
      ['merge'],
      level.alternativeTips
    );
    expect(evalRes.passed).toBe(true);
    expect(evalRes.triggeredTips).toHaveLength(1);
  });

  it('solves 04-rebase-linear', () => {
    const res = runAll('04-rebase-linear', ['git rebase main']);
    expect(res.passed).toBe(true);
  });

  it('solves 05-stash-and-switch', () => {
    const res = runAll('05-stash-and-switch', [
      'git stash',
      'git switch main',
      'echo "ok" > hotfix.txt',
      'git add hotfix.txt',
      'git commit -m "fix: urgent hotfix"',
      'git switch feat/search',
      'git stash pop',
      'git add search.js',
      'git commit -m "feat: add search query"',
    ]);
    expect(res.passed).toBe(true);
  });

  it('solves 06-cherry-pick', () => {
    const res = runAll('06-cherry-pick', ['git cherry-pick c600004']);
    expect(res.passed).toBe(true);
  });

  it('solves 07-revert-mistake', () => {
    const res = runAll('07-revert-mistake', ['git revert c700002']);
    expect(res.passed).toBe(true);
  });

  it('solves 08-reset-hard', () => {
    const res = runAll('08-reset-hard', ['git reset --hard c800001']);
    expect(res.passed).toBe(true);
  });

  it('solves 09-delete-branch', () => {
    const res = runAll('09-delete-branch', [
      'git switch main',
      'git branch -d feat/logo',
    ]);
    expect(res.passed).toBe(true);
  });

  it('solves 10-release-flow', () => {
    const res = runAll('10-release-flow', [
      'git rebase main',
      'git switch main',
      'git merge feat/profile',
      'git branch -d feat/profile',
    ]);
    expect(res.passed).toBe(true);
  });
});
