import type { RepoState } from '../types';
import {
  cloneState,
  findMergeBase,
  formatSimpleDiff,
  generateCommitId,
  getCommitsToReplay,
  getCurrentBranchName,
  getHeadCommitId,
  getHeadTree,
  isAncestor,
  nextTimestamp,
  resolveRef,
} from './helpers';
import { threeWayMerge } from '../vfs/mergeFiles';

export interface EngineResult {
  state: RepoState;
  stdout: string;
  stderr: string;
  isError: boolean;
  actionTag?: string;
}

function ok(
  state: RepoState,
  stdout = '',
  actionTag?: string
): EngineResult {
  return { state, stdout, stderr: '', isError: false, actionTag };
}

function err(
  state: RepoState,
  stderr: string,
  actionTag?: string
): EngineResult {
  return { state, stdout: '', stderr, isError: true, actionTag };
}

export function updateWorkingFile(
  state: RepoState,
  filePath: string,
  content: string
): RepoState {
  const next = cloneState(state);
  next.workingTree[filePath] = content;
  return next;
}

export function gitInit(state: RepoState): EngineResult {
  return ok(
    cloneState(state),
    'Reinitialized existing Git repository in ~/repo/.git/',
    'init'
  );
}

export function gitStatus(state: RepoState): EngineResult {
  const lines: string[] = [];
  if (state.head.type === 'branch') {
    lines.push(`On branch ${state.head.ref}`);
  } else {
    lines.push(`HEAD detached at ${state.head.commitId.slice(0, 7)}`);
  }

  if (state.pendingOperation) {
    if (state.pendingOperation.type === 'merge') {
      lines.push('You have unmerged paths.');
      lines.push(
        '  (fix conflicts and run "git commit" or "git merge --continue")'
      );
      lines.push('  (use "git merge --abort" to abort the merge)');
    } else {
      lines.push(
        `interactive rebase in progress; onto ${state.pendingOperation.sourceRef}`
      );
      lines.push(
        '  (fix conflicts and then run "git rebase --continue")'
      );
      lines.push('  (use "git rebase --abort" to check out the original branch)');
    }
  }

  const headTree = getHeadTree(state);
  const conflictFiles = Object.keys(state.conflicts).sort();

  const stagedModified: string[] = [];
  const stagedNew: string[] = [];
  for (const [path, content] of Object.entries(state.staged).sort()) {
    if (conflictFiles.includes(path)) continue;
    if (headTree[path] === undefined) {
      stagedNew.push(path);
    } else if (headTree[path] !== content) {
      stagedModified.push(path);
    }
  }

  const unstagedModified: string[] = [];
  const untracked: string[] = [];
  for (const [path, content] of Object.entries(state.workingTree).sort()) {
    if (conflictFiles.includes(path)) continue;
    const baseContent =
      state.staged[path] !== undefined ? state.staged[path] : headTree[path];
    if (baseContent === undefined) {
      untracked.push(path);
    } else if (baseContent !== content) {
      unstagedModified.push(path);
    }
  }

  if (conflictFiles.length > 0) {
    lines.push('\nUnmerged paths:');
    for (const f of conflictFiles) {
      lines.push(`\tboth modified:   ${f}`);
    }
  }

  if (stagedNew.length > 0 || stagedModified.length > 0) {
    lines.push('\nChanges to be committed:');
    for (const f of stagedNew) {
      lines.push(`\tnew file:   ${f}`);
    }
    for (const f of stagedModified) {
      lines.push(`\tmodified:   ${f}`);
    }
  }

  if (unstagedModified.length > 0) {
    lines.push('\nChanges not staged for commit:');
    for (const f of unstagedModified) {
      lines.push(`\tmodified:   ${f}`);
    }
  }

  if (untracked.length > 0) {
    lines.push('\nUntracked files:');
    for (const f of untracked) {
      lines.push(`\t${f}`);
    }
  }

  if (
    conflictFiles.length === 0 &&
    stagedNew.length === 0 &&
    stagedModified.length === 0 &&
    unstagedModified.length === 0 &&
    untracked.length === 0
  ) {
    lines.push('nothing to commit, working tree clean');
  }

  return ok(state, lines.join('\n'), 'status');
}

export function gitAdd(state: RepoState, target: string): EngineResult {
  const next = cloneState(state);
  const headTree = getHeadTree(next);

  if (target === '.' || target === '-A' || target === '--all') {
    for (const [path, content] of Object.entries(next.workingTree)) {
      if (next.conflicts[path]) {
        return err(
          state,
          `error: '${path}' has unresolved conflicts. Resolve it before staging.`
        );
      }
      if (headTree[path] !== content || next.pendingOperation) {
        next.staged[path] = content;
      }
    }
    return ok(next, '', 'add');
  }

  if (next.conflicts[target]) {
    return err(
      state,
      `error: '${target}' has unresolved conflicts. Resolve it before staging.`
    );
  }

  if (next.workingTree[target] === undefined) {
    return err(state, `fatal: pathspec '${target}' did not match any files`);
  }

  next.staged[target] = next.workingTree[target];
  return ok(next, '', 'add');
}

export function gitCommit(state: RepoState, message: string): EngineResult {
  if (!message || !message.trim()) {
    return err(state, 'error: commit message cannot be empty');
  }

  if (Object.keys(state.conflicts).length > 0) {
    return err(
      state,
      'error: Committing is not possible because you have unmerged files.'
    );
  }

  const headId = getHeadCommitId(state);
  const headTree = getHeadTree(state);
  const hasPendingMerge = state.pendingOperation?.type === 'merge';

  // Compute staged delta relative to HEAD
  const newTree: Record<string, string> = { ...headTree, ...state.staged };
  const changedFiles: string[] = [];
  for (const [path, content] of Object.entries(state.staged)) {
    if (headTree[path] !== content) {
      changedFiles.push(path);
    }
  }

  if (changedFiles.length === 0 && !hasPendingMerge) {
    return err(
      state,
      'nothing to commit (create/copy files and use "git add" to track)'
    );
  }

  const next = cloneState(state);
  const parents: string[] = headId ? [headId] : [];
  if (hasPendingMerge && next.pendingOperation?.sourceCommitId) {
    const mergeParent = next.pendingOperation.sourceCommitId;
    if (!parents.includes(mergeParent)) {
      parents.push(mergeParent);
    }
  }

  const ts = nextTimestamp(next);
  const id = generateCommitId(parents, message.trim(), newTree, ts, next.commits);

  next.commits[id] = {
    id,
    parents,
    message: message.trim(),
    tree: newTree,
    timestamp: ts,
  };

  if (next.head.type === 'branch') {
    next.branches[next.head.ref] = id;
  } else {
    next.head = { type: 'detached', commitId: id };
  }

  next.staged = {};
  if (hasPendingMerge) {
    delete next.pendingOperation;
  }

  const branchLabel =
    next.head.type === 'branch' ? next.head.ref : 'detached HEAD';
  const fileCount = changedFiles.length;
  const output = `[${branchLabel} ${id}] ${message.trim()}\n ${fileCount} file(s) changed`;
  return ok(next, output, hasPendingMerge ? 'merge-commit' : 'commit');
}

export function gitLog(state: RepoState, oneline = true): EngineResult {
  const headId = getHeadCommitId(state);
  if (!headId) {
    return err(state, 'fatal: your current branch does not have any commits yet');
  }

  const visited = new Set<string>();
  const ordered: string[] = [];
  const queue: string[] = [headId];

  while (queue.length > 0) {
    // Pick commit with highest timestamp for clean log ordering
    queue.sort(
      (a, b) =>
        (state.commits[b]?.timestamp ?? 0) -
        (state.commits[a]?.timestamp ?? 0)
    );
    const id = queue.shift()!;
    if (visited.has(id)) continue;
    visited.add(id);
    ordered.push(id);
    const node = state.commits[id];
    if (node) {
      for (const p of node.parents) {
        if (!visited.has(p)) queue.push(p);
      }
    }
  }

  const lines = ordered.map((id) => {
    const c = state.commits[id];
    const refs: string[] = [];
    if (state.head.type === 'branch' && state.branches[state.head.ref] === id) {
      refs.push(`HEAD -> ${state.head.ref}`);
    } else if (state.head.type === 'detached' && state.head.commitId === id) {
      refs.push('HEAD');
    }
    for (const [br, cid] of Object.entries(state.branches).sort()) {
      if (cid === id && !(state.head.type === 'branch' && state.head.ref === br)) {
        refs.push(br);
      }
    }
    const refBadge = refs.length > 0 ? ` (${refs.join(', ')})` : '';
    if (oneline) {
      return `${id.slice(0, 7)}${refBadge} ${c.message}`;
    }
    return `commit ${id}${refBadge}\n\n    ${c.message}\n`;
  });

  return ok(state, lines.join('\n'), 'log');
}

export function gitDiff(state: RepoState): EngineResult {
  const headTree = getHeadTree(state);
  const baseTree: Record<string, string> = { ...headTree, ...state.staged };
  const diff = formatSimpleDiff(baseTree, state.workingTree);
  return ok(state, diff, 'diff');
}

export function gitBranch(
  state: RepoState,
  name?: string,
  deleteFlag = false
): EngineResult {
  if (!name) {
    const lines = Object.keys(state.branches)
      .sort()
      .map((br) => {
        const isCurrent = state.head.type === 'branch' && state.head.ref === br;
        return `${isCurrent ? '* ' : '  '}${br}`;
      });
    return ok(state, lines.join('\n'), 'branch');
  }

  if (deleteFlag) {
    if (!state.branches[name]) {
      return err(state, `error: branch '${name}' not found.`);
    }
    if (state.head.type === 'branch' && state.head.ref === name) {
      return err(
        state,
        `error: Cannot delete branch '${name}' checked out at '~/repo'`
      );
    }
    const next = cloneState(state);
    delete next.branches[name];
    return ok(next, `Deleted branch ${name}.`, 'branch-delete');
  }

  if (state.branches[name]) {
    return err(state, `fatal: A branch named '${name}' already exists.`);
  }

  const headId = getHeadCommitId(state);
  if (!headId) {
    return err(state, 'fatal: Not a valid object name: HEAD');
  }

  const next = cloneState(state);
  next.branches[name] = headId;
  return ok(next, '', 'branch-create');
}

export function gitCheckout(
  state: RepoState,
  ref: string,
  createBranch = false
): EngineResult {
  if (state.pendingOperation) {
    return err(
      state,
      `error: you have a ${state.pendingOperation.type} in progress. Finish or abort it first.`
    );
  }

  if (createBranch) {
    if (state.branches[ref]) {
      return err(state, `fatal: A branch named '${ref}' already exists.`);
    }
    const headId = getHeadCommitId(state);
    if (!headId) {
      return err(state, 'fatal: Not a valid object name: HEAD');
    }
    const next = cloneState(state);
    next.branches[ref] = headId;
    next.head = { type: 'branch', ref };
    return ok(next, `Switched to a new branch '${ref}'`, 'checkout-new');
  }

  if (state.branches[ref]) {
    const next = cloneState(state);
    next.head = { type: 'branch', ref };
    const commit = next.commits[next.branches[ref]];
    next.workingTree = commit ? { ...commit.tree } : {};
    next.staged = {};
    return ok(next, `Switched to branch '${ref}'`, 'checkout');
  }

  const resolved = resolveRef(state, ref);
  if (resolved) {
    const next = cloneState(state);
    next.head = { type: 'detached', commitId: resolved };
    next.workingTree = { ...next.commits[resolved].tree };
    next.staged = {};
    return ok(
      next,
      `Note: switching to '${ref}'.\n\nYou are in 'detached HEAD' state.\nHEAD is now at ${resolved.slice(0, 7)} ${next.commits[resolved].message}`,
      'checkout-detached'
    );
  }

  return err(state, `error: pathspec '${ref}' did not match any file(s) known to git`);
}

export function gitSwitch(
  state: RepoState,
  ref: string,
  createBranch = false
): EngineResult {
  if (!createBranch && !state.branches[ref]) {
    return err(state, `fatal: invalid reference: ${ref}`);
  }
  const result = gitCheckout(state, ref, createBranch);
  return { ...result, actionTag: createBranch ? 'switch-new' : 'switch' };
}

export function gitMerge(state: RepoState, sourceRef: string): EngineResult {
  if (state.pendingOperation) {
    return err(
      state,
      `error: you have a ${state.pendingOperation.type} in progress.`
    );
  }

  const currentBranch = getCurrentBranchName(state);
  const headId = getHeadCommitId(state);
  const targetId = resolveRef(state, sourceRef);

  if (!headId) {
    return err(state, 'fatal: HEAD does not point to a valid commit.');
  }
  if (!targetId) {
    return err(state, `merge: ${sourceRef} - not something we can merge`);
  }

  if (headId === targetId || isAncestor(state.commits, targetId, headId)) {
    return ok(state, 'Already up to date.', 'merge');
  }

  // Fast-forward merge
  if (isAncestor(state.commits, headId, targetId)) {
    const next = cloneState(state);
    if (currentBranch) {
      next.branches[currentBranch] = targetId;
    } else {
      next.head = { type: 'detached', commitId: targetId };
    }
    next.workingTree = { ...next.commits[targetId].tree };
    next.staged = {};
    return ok(
      next,
      `Updating ${headId.slice(0, 7)}..${targetId.slice(0, 7)}\nFast-forward`,
      'merge'
    );
  }

  // Three-way merge
  const baseId = findMergeBase(state.commits, headId, targetId);
  const baseTree = baseId ? state.commits[baseId].tree : {};
  const oursTree = state.commits[headId].tree;
  const theirsTree = state.commits[targetId].tree;

  const { mergedTree, conflicts } = threeWayMerge(baseTree, oursTree, theirsTree);
  const next = cloneState(state);

  if (Object.keys(conflicts).length > 0) {
    next.workingTree = { ...mergedTree };
    next.staged = {};
    next.conflicts = conflicts;
    next.pendingOperation = {
      type: 'merge',
      sourceRef,
      targetRef: currentBranch ?? 'HEAD',
      sourceCommitId: targetId,
      originalHeadCommit: headId,
    };
    const conflictList = Object.keys(conflicts)
      .sort()
      .map((f) => `CONFLICT (content): Merge conflict in ${f}`)
      .join('\n');
    return err(
      next,
      `Auto-merging...\n${conflictList}\nAutomatic merge failed; fix conflicts and then commit the result.`,
      'merge'
    );
  }

  const ts = nextTimestamp(next);
  const targetLabel = currentBranch ?? 'HEAD';
  const message = `Merge branch '${sourceRef}' into ${targetLabel}`;
  const id = generateCommitId(
    [headId, targetId],
    message,
    mergedTree,
    ts,
    next.commits
  );
  next.commits[id] = {
    id,
    parents: [headId, targetId],
    message,
    tree: mergedTree,
    timestamp: ts,
  };
  if (currentBranch) {
    next.branches[currentBranch] = id;
  } else {
    next.head = { type: 'detached', commitId: id };
  }
  next.workingTree = { ...mergedTree };
  next.staged = {};

  return ok(next, `Merge made by the 'ort' strategy.\n[${id}] ${message}`, 'merge');
}

export function gitMergeContinue(state: RepoState): EngineResult {
  if (state.pendingOperation?.type !== 'merge') {
    return err(state, 'fatal: There is no merge in progress (MERGE_HEAD missing).');
  }
  if (Object.keys(state.conflicts).length > 0) {
    return err(
      state,
      'error: Committing is not possible because you have unmerged files.\nPlease resolve all conflicts before running "git merge --continue".'
    );
  }
  const message = `Merge branch '${state.pendingOperation.sourceRef}' into ${state.pendingOperation.targetRef ?? 'HEAD'}`;
  const res = gitCommit(state, message);
  return { ...res, actionTag: 'merge' };
}

export function gitMergeAbort(state: RepoState): EngineResult {
  if (state.pendingOperation?.type !== 'merge') {
    return err(state, 'fatal: There is no merge to abort (MERGE_HEAD missing).');
  }
  const next = cloneState(state);
  const origCommit = next.pendingOperation?.originalHeadCommit ?? getHeadCommitId(next);
  if (origCommit && next.commits[origCommit]) {
    next.workingTree = { ...next.commits[origCommit].tree };
  }
  next.staged = {};
  next.conflicts = {};
  delete next.pendingOperation;
  return ok(next, 'Merge aborted.', 'merge-abort');
}

function replayNextRebaseCommit(
  state: RepoState,
  remaining: string[],
  sourceRef: string,
  originalBranch: string,
  originalHeadCommit: string
): EngineResult {
  const next = cloneState(state);
  let currentHeadId = getHeadCommitId(next)!;
  let queue = [...remaining];

  while (queue.length > 0) {
    const commitId = queue.shift()!;
    const commit = next.commits[commitId];
    if (!commit) continue;

    const baseId = commit.parents[0];
    const baseTree = baseId ? next.commits[baseId].tree : {};
    const oursTree = next.commits[currentHeadId].tree;
    const theirsTree = commit.tree;

    const { mergedTree, conflicts } = threeWayMerge(baseTree, oursTree, theirsTree);

    if (Object.keys(conflicts).length > 0) {
      next.workingTree = { ...mergedTree };
      next.staged = {};
      next.conflicts = conflicts;
      next.head = { type: 'detached', commitId: currentHeadId };
      next.pendingOperation = {
        type: 'rebase',
        sourceRef,
        targetRef: originalBranch,
        remainingCommits: [commitId, ...queue],
        originalBranch,
        originalHeadCommit,
      };
      const conflictList = Object.keys(conflicts)
        .sort()
        .map((f) => `CONFLICT (content): Merge conflict in ${f}`)
        .join('\n');
      return err(
        next,
        `${conflictList}\nerror: could not apply ${commitId.slice(0, 7)}... ${commit.message}\nhint: Resolve all conflicts manually, mark them as resolved with "git add", then run "git rebase --continue".`,
        'rebase'
      );
    }

    const ts = nextTimestamp(next);
    const newId = generateCommitId(
      [currentHeadId],
      commit.message,
      mergedTree,
      ts,
      next.commits
    );
    next.commits[newId] = {
      id: newId,
      parents: [currentHeadId],
      message: commit.message,
      tree: mergedTree,
      timestamp: ts,
    };
    currentHeadId = newId;
    next.head = { type: 'detached', commitId: newId };
    next.workingTree = { ...mergedTree };
    next.staged = {};
  }

  // Rebase finished: move original branch to new tip and reattach HEAD
  next.branches[originalBranch] = currentHeadId;
  next.head = { type: 'branch', ref: originalBranch };
  delete next.pendingOperation;

  return ok(
    next,
    `Successfully rebased and updated refs/heads/${originalBranch}.`,
    'rebase'
  );
}

export function gitRebase(state: RepoState, ontoRef: string): EngineResult {
  if (state.pendingOperation) {
    return err(
      state,
      `error: you have a ${state.pendingOperation.type} in progress.`
    );
  }

  const currentBranch = getCurrentBranchName(state);
  if (!currentBranch) {
    return err(state, 'fatal: cannot rebase from detached HEAD state.');
  }

  const headId = getHeadCommitId(state);
  const ontoId = resolveRef(state, ontoRef);

  if (!headId) {
    return err(state, 'fatal: HEAD does not point to a valid commit.');
  }
  if (!ontoId) {
    return err(state, `fatal: invalid upstream '${ontoRef}'`);
  }

  if (headId === ontoId || isAncestor(state.commits, ontoId, headId)) {
    return ok(state, `Current branch ${currentBranch} is up to date.`, 'rebase');
  }

  // Fast-forward rebase
  if (isAncestor(state.commits, headId, ontoId)) {
    const next = cloneState(state);
    next.branches[currentBranch] = ontoId;
    next.workingTree = { ...next.commits[ontoId].tree };
    next.staged = {};
    return ok(
      next,
      `Successfully rebased and updated refs/heads/${currentBranch}.`,
      'rebase'
    );
  }

  const baseId = findMergeBase(state.commits, headId, ontoId);
  if (!baseId) {
    return err(state, 'fatal: refusing to rebase unrelated histories.');
  }

  const toReplay = getCommitsToReplay(state.commits, baseId, headId);
  const startState = cloneState(state);
  startState.head = { type: 'detached', commitId: ontoId };
  startState.workingTree = { ...startState.commits[ontoId].tree };
  startState.staged = {};

  return replayNextRebaseCommit(
    startState,
    toReplay,
    ontoRef,
    currentBranch,
    headId
  );
}

export function gitRebaseContinue(state: RepoState): EngineResult {
  const op = state.pendingOperation;
  if (!op || op.type !== 'rebase') {
    return err(state, 'fatal: No rebase in progress?');
  }
  if (Object.keys(state.conflicts).length > 0) {
    return err(
      state,
      'error: you must edit all merge conflicts and then mark them as resolved using git add'
    );
  }

  const remaining = op.remainingCommits ? [...op.remainingCommits] : [];
  const currentCommitId = remaining.shift();
  const next = cloneState(state);
  const currentHeadId = getHeadCommitId(next)!;

  if (currentCommitId && next.commits[currentCommitId]) {
    const origCommit = next.commits[currentCommitId];
    const headTree = getHeadTree(next);
    const resolvedTree: Record<string, string> = {
      ...headTree,
      ...next.staged,
    };
    const ts = nextTimestamp(next);
    const newId = generateCommitId(
      [currentHeadId],
      origCommit.message,
      resolvedTree,
      ts,
      next.commits
    );
    next.commits[newId] = {
      id: newId,
      parents: [currentHeadId],
      message: origCommit.message,
      tree: resolvedTree,
      timestamp: ts,
    };
    next.head = { type: 'detached', commitId: newId };
    next.workingTree = { ...resolvedTree };
    next.staged = {};
  }

  return replayNextRebaseCommit(
    next,
    remaining,
    op.sourceRef,
    op.originalBranch ?? 'main',
    op.originalHeadCommit ?? currentHeadId
  );
}

export function gitRebaseAbort(state: RepoState): EngineResult {
  const op = state.pendingOperation;
  if (!op || op.type !== 'rebase') {
    return err(state, 'fatal: No rebase in progress?');
  }
  const next = cloneState(state);
  const branch = op.originalBranch ?? 'main';
  const origCommit = op.originalHeadCommit ?? next.branches[branch];
  next.head = { type: 'branch', ref: branch };
  if (origCommit && next.commits[origCommit]) {
    next.branches[branch] = origCommit;
    next.workingTree = { ...next.commits[origCommit].tree };
  }
  next.staged = {};
  next.conflicts = {};
  delete next.pendingOperation;
  return ok(next, `Rebase aborted. Restored branch '${branch}'.`, 'rebase-abort');
}

export function gitReset(
  state: RepoState,
  ref: string,
  mode: 'soft' | 'mixed' | 'hard' = 'mixed'
): EngineResult {
  const targetId = resolveRef(state, ref);
  if (!targetId) {
    return err(state, `fatal: ambiguous argument '${ref}': unknown revision`);
  }

  const next = cloneState(state);
  if (next.head.type === 'branch') {
    next.branches[next.head.ref] = targetId;
  } else {
    next.head = { type: 'detached', commitId: targetId };
  }

  if (mode === 'mixed') {
    next.staged = {};
  } else if (mode === 'hard') {
    next.staged = {};
    next.workingTree = { ...next.commits[targetId].tree };
    next.conflicts = {};
    delete next.pendingOperation;
  }

  return ok(
    next,
    `HEAD is now at ${targetId.slice(0, 7)} ${next.commits[targetId].message}`,
    `reset-${mode}`
  );
}

export function gitRevert(state: RepoState, ref: string): EngineResult {
  const targetId = resolveRef(state, ref);
  if (!targetId) {
    return err(state, `fatal: bad revision '${ref}'`);
  }
  const headId = getHeadCommitId(state);
  if (!headId) {
    return err(state, 'fatal: HEAD does not point to a valid commit.');
  }
  const target = state.commits[targetId];
  const parentId = target.parents[0];
  const parentTree = parentId ? state.commits[parentId].tree : {};
  const headTree = state.commits[headId].tree;

  const { mergedTree, conflicts } = threeWayMerge(
    target.tree,
    headTree,
    parentTree
  );
  if (Object.keys(conflicts).length > 0) {
    return err(
      state,
      `error: could not revert ${targetId.slice(0, 7)}... ${target.message}`
    );
  }

  const next = cloneState(state);
  const message = `Revert "${target.message}"`;
  const ts = nextTimestamp(next);
  const newId = generateCommitId(
    [headId],
    message,
    mergedTree,
    ts,
    next.commits
  );
  next.commits[newId] = {
    id: newId,
    parents: [headId],
    message,
    tree: mergedTree,
    timestamp: ts,
  };
  if (next.head.type === 'branch') {
    next.branches[next.head.ref] = newId;
  } else {
    next.head = { type: 'detached', commitId: newId };
  }
  next.workingTree = { ...mergedTree };
  next.staged = {};
  return ok(next, `[${newId}] ${message}`, 'revert');
}

export function gitCherryPick(state: RepoState, ref: string): EngineResult {
  const targetId = resolveRef(state, ref);
  if (!targetId) {
    return err(state, `fatal: bad revision '${ref}'`);
  }
  const headId = getHeadCommitId(state);
  if (!headId) {
    return err(state, 'fatal: HEAD does not point to a valid commit.');
  }

  const target = state.commits[targetId];
  const baseId = target.parents[0];
  const baseTree = baseId ? state.commits[baseId].tree : {};
  const headTree = state.commits[headId].tree;

  const { mergedTree, conflicts } = threeWayMerge(
    baseTree,
    headTree,
    target.tree
  );
  if (Object.keys(conflicts).length > 0) {
    const next = cloneState(state);
    next.workingTree = { ...mergedTree };
    next.conflicts = conflicts;
    return err(
      next,
      `error: could not apply ${targetId.slice(0, 7)}... ${target.message}`
    );
  }

  const next = cloneState(state);
  const ts = nextTimestamp(next);
  const newId = generateCommitId(
    [headId],
    target.message,
    mergedTree,
    ts,
    next.commits
  );
  next.commits[newId] = {
    id: newId,
    parents: [headId],
    message: target.message,
    tree: mergedTree,
    timestamp: ts,
  };
  if (next.head.type === 'branch') {
    next.branches[next.head.ref] = newId;
  } else {
    next.head = { type: 'detached', commitId: newId };
  }
  next.workingTree = { ...mergedTree };
  next.staged = {};
  return ok(next, `[${newId}] ${target.message}`, 'cherry-pick');
}

export function gitStashPush(state: RepoState, message?: string): EngineResult {
  const headTree = getHeadTree(state);
  const wtDirty = JSON.stringify(state.workingTree) !== JSON.stringify(headTree);
  const stagedDirty = Object.keys(state.staged).length > 0;
  if (!wtDirty && !stagedDirty) {
    return ok(state, 'No local changes to save', 'stash');
  }

  const next = cloneState(state);
  const branch = getCurrentBranchName(next) ?? 'HEAD';
  const entry = {
    id: `stash@{${next.stashes.length}}`,
    message: message?.trim() || `WIP on ${branch}`,
    workingTree: { ...next.workingTree },
    staged: { ...next.staged },
  };
  next.stashes.unshift(entry);
  next.workingTree = { ...headTree };
  next.staged = {};
  return ok(next, `Saved working directory and index state ${entry.message}`, 'stash');
}

export function gitStashPop(state: RepoState): EngineResult {
  if (state.stashes.length === 0) {
    return err(state, 'No stash entries found.');
  }
  const next = cloneState(state);
  const entry = next.stashes.shift()!;
  next.workingTree = { ...entry.workingTree };
  next.staged = { ...entry.staged };
  return ok(next, `Dropped refs/stash@{0} (${entry.message})`, 'stash-pop');
}

export function gitStashList(state: RepoState): EngineResult {
  if (state.stashes.length === 0) {
    return ok(state, '', 'stash-list');
  }
  const lines = state.stashes.map((s, i) => `stash@{${i}}: ${s.message}`);
  return ok(state, lines.join('\n'), 'stash-list');
}
