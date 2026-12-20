export interface CommitNode {
  id: string;
  parents: string[];                // 1 pai comum; 2+ em merge commit
  message: string;                  // sempre em inglês (Conventional Commits)
  tree: Record<string, string>;     // Virtual FS: caminho -> conteúdo
  timestamp: number;
}

export interface ConflictEntry {
  base: string;
  ours: string;
  theirs: string;
}

export interface StashEntry {
  id: string;
  message: string;
  workingTree: Record<string, string>;
  staged: Record<string, string>;
}

export interface PendingOperation {
  type: 'merge' | 'rebase';
  sourceRef: string;
  targetRef?: string;
  remainingCommits?: string[];
  originalBranch?: string;
  originalHeadCommit?: string;
  sourceCommitId?: string;
}

export interface RepoState {
  commits: Record<string, CommitNode>;
  branches: Record<string, string>; // branchName -> commitId
  head: { type: 'branch'; ref: string } | { type: 'detached'; commitId: string };
  workingTree: Record<string, string>;
  staged: Record<string, string>;
  conflicts: Record<string, ConflictEntry>;
  stashes: StashEntry[];
  pendingOperation?: PendingOperation;
}
