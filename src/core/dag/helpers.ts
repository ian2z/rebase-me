import type { CommitNode, RepoState } from '../types';

export function cloneState(state: RepoState): RepoState {
  const commits: Record<string, CommitNode> = {};
  for (const [id, node] of Object.entries(state.commits)) {
    commits[id] = {
      ...node,
      parents: [...node.parents],
      tree: { ...node.tree },
    };
  }

  const conflicts: RepoState['conflicts'] = {};
  for (const [path, entry] of Object.entries(state.conflicts)) {
    conflicts[path] = { ...entry };
  }

  const stashes = state.stashes.map((s) => ({
    ...s,
    workingTree: { ...s.workingTree },
    staged: { ...s.staged },
  }));

  const next: RepoState = {
    commits,
    branches: { ...state.branches },
    head:
      state.head.type === 'branch'
        ? { type: 'branch', ref: state.head.ref }
        : { type: 'detached', commitId: state.head.commitId },
    workingTree: { ...state.workingTree },
    staged: { ...state.staged },
    conflicts,
    stashes,
  };

  if (state.pendingOperation) {
    next.pendingOperation = {
      ...state.pendingOperation,
      remainingCommits: state.pendingOperation.remainingCommits
        ? [...state.pendingOperation.remainingCommits]
        : undefined,
    };
  }

  return next;
}

/**
 * Deterministic 7-char hex hash suitable for both browser and Node/Vitest.
 */
export function generateCommitId(
  parents: string[],
  message: string,
  tree: Record<string, string>,
  timestamp: number,
  existingIds: Record<string, CommitNode> = {}
): string {
  const sortedEntries = Object.keys(tree)
    .sort()
    .map((k) => `${k}:${tree[k]}`)
    .join('\n');
  const seed = `${parents.join(',')}|${message}|${timestamp}|${sortedEntries}`;

  let h1 = 0xdeadbeef ^ seed.length;
  let h2 = 0x41c6ce57 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    const ch = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 =
    Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^
    Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 =
    Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^
    Math.imul(h1 ^ (h1 >>> 13), 3266489909);

  const hex =
    (h1 >>> 0).toString(16).padStart(8, '0') +
    (h2 >>> 0).toString(16).padStart(8, '0');
  let id = hex.slice(0, 7);

  let attempt = 1;
  while (existingIds[id]) {
    id = hex.slice(attempt % 9, (attempt % 9) + 7);
    if (existingIds[id]) {
      id = ((parseInt(hex.slice(0, 7), 16) + attempt) >>> 0)
        .toString(16)
        .padStart(7, '0')
        .slice(0, 7);
    }
    attempt += 1;
  }

  return id;
}

export function nextTimestamp(state: RepoState): number {
  let max = 1700000000;
  for (const commit of Object.values(state.commits)) {
    if (commit.timestamp > max) max = commit.timestamp;
  }
  return max + 1;
}

export function getCurrentBranchName(state: RepoState): string | null {
  return state.head.type === 'branch' ? state.head.ref : null;
}

export function getHeadCommitId(state: RepoState): string | null {
  if (state.head.type === 'detached') {
    return state.commits[state.head.commitId] ? state.head.commitId : null;
  }
  return state.branches[state.head.ref] ?? null;
}

export function getHeadTree(state: RepoState): Record<string, string> {
  const headId = getHeadCommitId(state);
  if (!headId || !state.commits[headId]) return {};
  return { ...state.commits[headId].tree };
}

export function resolveRef(state: RepoState, ref: string): string | null {
  if (ref === 'HEAD') {
    return getHeadCommitId(state);
  }
  if (state.branches[ref]) {
    return state.branches[ref];
  }
  if (state.commits[ref]) {
    return ref;
  }
  // Prefix match for short commit hashes
  const matches = Object.keys(state.commits).filter((id) =>
    id.startsWith(ref)
  );
  if (matches.length === 1) {
    return matches[0];
  }
  return null;
}

export function getAncestors(
  commits: Record<string, CommitNode>,
  startId: string
): Map<string, number> {
  const visited = new Map<string, number>();
  const queue: Array<{ id: string; dist: number }> = [{ id: startId, dist: 0 }];

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (visited.has(current.id)) continue;
    visited.set(current.id, current.dist);
    const node = commits[current.id];
    if (!node) continue;
    for (const parentId of node.parents) {
      if (!visited.has(parentId)) {
        queue.push({ id: parentId, dist: current.dist + 1 });
      }
    }
  }

  return visited;
}

export function isAncestor(
  commits: Record<string, CommitNode>,
  ancestorId: string,
  descendantId: string
): boolean {
  const ancestors = getAncestors(commits, descendantId);
  return ancestors.has(ancestorId);
}

export function findMergeBase(
  commits: Record<string, CommitNode>,
  aId: string,
  bId: string
): string | null {
  const ancA = getAncestors(commits, aId);
  const ancB = getAncestors(commits, bId);

  let bestId: string | null = null;
  let bestScore = Infinity;

  for (const [id, distA] of ancA.entries()) {
    const distB = ancB.get(id);
    if (distB !== undefined) {
      const score = distA + distB;
      if (score < bestScore) {
        bestScore = score;
        bestId = id;
      }
    }
  }

  return bestId;
}

/**
 * Returns commits reachable from `headId` but not from `baseId`, ordered oldest -> newest.
 */
export function getCommitsToReplay(
  commits: Record<string, CommitNode>,
  baseId: string,
  headId: string
): string[] {
  const baseAncestors = getAncestors(commits, baseId);
  const result: string[] = [];
  const visited = new Set<string>();

  function dfs(id: string) {
    if (visited.has(id) || baseAncestors.has(id)) return;
    visited.add(id);
    const node = commits[id];
    if (!node) return;
    // Follow first parent to stay linear for rebase replay
    if (node.parents.length > 0) {
      dfs(node.parents[0]);
    }
    result.push(id);
  }

  dfs(headId);
  return result;
}

/**
 * Returns all commit IDs reachable from a given commit (inclusive).
 */
export function getReachableCommitIds(
  commits: Record<string, CommitNode>,
  startId: string
): string[] {
  return Array.from(getAncestors(commits, startId).keys());
}

/**
 * Normalizes line endings (\r\n -> \n) and trims trailing whitespace/newlines.
 */
export function normalizeContent(content: string): string {
  return content.replace(/\r\n/g, '\n').replace(/\s+$/, '');
}

export function treesEqual(
  a: Record<string, string>,
  b: Record<string, string>
): boolean {
  const keysA = Object.keys(a).sort();
  const keysB = Object.keys(b).sort();
  if (keysA.length !== keysB.length) return false;
  for (let i = 0; i < keysA.length; i++) {
    if (keysA[i] !== keysB[i]) return false;
    if (normalizeContent(a[keysA[i]]) !== normalizeContent(b[keysB[i]])) {
      return false;
    }
  }
  return true;
}

export function formatSimpleDiff(
  oldTree: Record<string, string>,
  newTree: Record<string, string>,
  headerPrefix = 'a/',
  newPrefix = 'b/'
): string {
  const files = Array.from(
    new Set([...Object.keys(oldTree), ...Object.keys(newTree)])
  ).sort();
  const chunks: string[] = [];

  for (const file of files) {
    const oldVal = oldTree[file];
    const newVal = newTree[file];
    if (oldVal === newVal) continue;

    chunks.push(`diff --git ${headerPrefix}${file} ${newPrefix}${file}`);
    chunks.push(`--- ${oldVal === undefined ? '/dev/null' : headerPrefix + file}`);
    chunks.push(`+++ ${newVal === undefined ? '/dev/null' : newPrefix + file}`);

    const oldLines = oldVal === undefined ? [] : oldVal.split('\n');
    const newLines = newVal === undefined ? [] : newVal.split('\n');
    const maxLen = Math.max(oldLines.length, newLines.length);

    for (let i = 0; i < maxLen; i++) {
      const o = oldLines[i];
      const n = newLines[i];
      if (o === n) {
        if (o !== undefined) chunks.push(` ${o}`);
      } else {
        if (o !== undefined) chunks.push(`-${o}`);
        if (n !== undefined) chunks.push(`+${n}`);
      }
    }
  }

  return chunks.join('\n');
}
