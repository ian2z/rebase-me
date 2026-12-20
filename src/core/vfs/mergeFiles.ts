import type { ConflictEntry, RepoState } from '../types';
import { cloneState } from '../dag/helpers';

export interface ThreeWayMergeResult {
  mergedTree: Record<string, string>;
  conflicts: Record<string, ConflictEntry>;
}

const CONFLICT_START = '<<<<<<< ';
const CONFLICT_MID = '=======';
const CONFLICT_END = '>>>>>>> ';

/**
 * Pure three-way merge comparing base, ours (HEAD), and theirs (incoming ref).
 */
export function threeWayMerge(
  base: Record<string, string>,
  ours: Record<string, string>,
  theirs: Record<string, string>
): ThreeWayMergeResult {
  const allPaths = Array.from(
    new Set([
      ...Object.keys(base),
      ...Object.keys(ours),
      ...Object.keys(theirs),
    ])
  ).sort();

  const mergedTree: Record<string, string> = {};
  const conflicts: Record<string, ConflictEntry> = {};

  for (const path of allPaths) {
    const b = base[path];
    const o = ours[path];
    const t = theirs[path];

    const oursChanged = o !== b;
    const theirsChanged = t !== b;

    if (!oursChanged && !theirsChanged) {
      if (o !== undefined) mergedTree[path] = o;
      continue;
    }

    if (oursChanged && !theirsChanged) {
      if (o !== undefined) mergedTree[path] = o;
      continue;
    }

    if (!oursChanged && theirsChanged) {
      if (t !== undefined) mergedTree[path] = t;
      continue;
    }

    // Both changed
    if (o === t) {
      if (o !== undefined) mergedTree[path] = o;
      continue;
    }

    // Conflict: both sides modified the same file differently
    conflicts[path] = {
      base: b ?? '',
      ours: o ?? '',
      theirs: t ?? '',
    };
    // Keep ours in mergedTree as placeholder until user resolves
    if (o !== undefined) {
      mergedTree[path] = o;
    } else if (t !== undefined) {
      mergedTree[path] = t;
    }
  }

  return { mergedTree, conflicts };
}

export function formatConflictMarkers(
  ours: string,
  theirs: string,
  incomingRef: string
): string {
  const oursText = ours.replace(/\n$/, '');
  const theirsText = theirs.replace(/\n$/, '');
  return `${CONFLICT_START}HEAD\n${oursText}\n${CONFLICT_MID}\n${theirsText}\n${CONFLICT_END}${incomingRef}`;
}

export function hasConflictMarkers(content: string): boolean {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  return lines.some(
    (line) =>
      line.startsWith(CONFLICT_START) ||
      line.trim() === CONFLICT_MID ||
      line.startsWith(CONFLICT_END)
  );
}

export function resolveConflictFile(
  state: RepoState,
  filePath: string,
  resolvedContent: string
): RepoState {
  const next = cloneState(state);
  next.workingTree[filePath] = resolvedContent;
  delete next.conflicts[filePath];
  return next;
}
