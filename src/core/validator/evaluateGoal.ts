import type { AlternativeTip, LevelGoal, RepoState } from '../types';
import { getReachableCommitIds, normalizeContent } from '../dag/helpers';

export interface GoalCheckItem {
  id: string;
  key:
    | 'noConflicts'
    | 'headOnBranch'
    | 'noMergeCommits'
    | 'branchExists'
    | 'branchAbsent'
    | 'fileMatches'
    | 'commitMessage';
  params: Record<string, string>;
  passed: boolean;
}

export interface EvaluationResult {
  passed: boolean;
  reasons: string[];
  triggeredTips: AlternativeTip[];
  checks: GoalCheckItem[];
}

/**
 * Produces granular live objective checks from a LevelGoal without leaking UI copy into core.
 */
export function evaluateGoalChecks(
  state: RepoState,
  goal: LevelGoal
): GoalCheckItem[] {
  const checks: GoalCheckItem[] = [];

  if (goal.branches) {
    for (const [branchName, rule] of Object.entries(goal.branches)) {
      const tipId = state.branches[branchName];
      const exists = Boolean(tipId && state.commits[tipId]);

      if (rule.mustExist) {
        checks.push({
          id: `branch-exists:${branchName}`,
          key: 'branchExists',
          params: { branch: branchName },
          passed: exists,
        });
      } else {
        checks.push({
          id: `branch-absent:${branchName}`,
          key: 'branchAbsent',
          params: { branch: branchName },
          passed: !exists,
        });
      }

      if (rule.matchesTree) {
        const tree = exists ? state.commits[tipId].tree : {};
        for (const [filePath, expectedContent] of Object.entries(
          rule.matchesTree
        )) {
          const actual = tree[filePath];
          const ok =
            exists &&
            actual !== undefined &&
            normalizeContent(actual) === normalizeContent(expectedContent);
          checks.push({
            id: `file:${branchName}:${filePath}`,
            key: 'fileMatches',
            params: { branch: branchName, file: filePath },
            passed: ok,
          });
        }
      }

      if (rule.mustContainCommitMessages) {
        const messages = exists
          ? getReachableCommitIds(state.commits, tipId).map((id) =>
              state.commits[id].message.toLowerCase()
            )
          : [];
        for (const expectedMsg of rule.mustContainCommitMessages) {
          const needle = expectedMsg.toLowerCase();
          checks.push({
            id: `msg:${branchName}:${expectedMsg}`,
            key: 'commitMessage',
            params: { branch: branchName, message: expectedMsg },
            passed: exists && messages.some((m) => m.includes(needle)),
          });
        }
      }
    }
  }

  if (goal.headOnBranch) {
    checks.push({
      id: `head:${goal.headOnBranch}`,
      key: 'headOnBranch',
      params: { branch: goal.headOnBranch },
      passed:
        state.head.type === 'branch' && state.head.ref === goal.headOnBranch,
    });
  }

  if (goal.noMergeCommits) {
    const hasMerge = Object.values(state.commits).some(
      (c) => c.parents.length > 1
    );
    checks.push({
      id: 'no-merge-commits',
      key: 'noMergeCommits',
      params: {},
      passed: !hasMerge,
    });
  }

  if (goal.noConflicts !== false) {
    const clean =
      Object.keys(state.conflicts).length === 0 && !state.pendingOperation;
    checks.push({
      id: 'no-conflicts',
      key: 'noConflicts',
      params: {},
      passed: clean,
    });
  }

  return checks;
}

/**
 * Evaluates a RepoState against a LevelGoal and tracks which alternative tips
 * matched the actions the player used.
 */
export function evaluateGoal(
  state: RepoState,
  goal: LevelGoal,
  actionsUsed: string[] = [],
  alternativeTips: AlternativeTip[] = []
): EvaluationResult {
  const reasons: string[] = [];
  const checks = evaluateGoalChecks(state, goal);

  if (goal.noConflicts !== false && Object.keys(state.conflicts).length > 0) {
    reasons.push('Repository still has unresolved conflicts.');
  }

  if (state.pendingOperation) {
    reasons.push(`Pending ${state.pendingOperation.type} operation in progress.`);
  }

  if (goal.headOnBranch) {
    if (
      state.head.type !== 'branch' ||
      state.head.ref !== goal.headOnBranch
    ) {
      reasons.push(`HEAD must be on branch '${goal.headOnBranch}'.`);
    }
  }

  if (goal.noMergeCommits) {
    const hasMerge = Object.values(state.commits).some(
      (c) => c.parents.length > 1
    );
    if (hasMerge) {
      reasons.push('History must not contain merge commits.');
    }
  }

  if (goal.branches) {
    for (const [branchName, rule] of Object.entries(goal.branches)) {
      const tipId = state.branches[branchName];
      const exists = Boolean(tipId && state.commits[tipId]);

      if (rule.mustExist && !exists) {
        reasons.push(`Branch '${branchName}' must exist.`);
        continue;
      }
      if (!rule.mustExist && exists) {
        reasons.push(`Branch '${branchName}' must not exist.`);
        continue;
      }
      if (!exists) continue;

      if (rule.matchesTree) {
        const tree = state.commits[tipId].tree;
        for (const [filePath, expectedContent] of Object.entries(
          rule.matchesTree
        )) {
          const actual = tree[filePath];
          if (actual === undefined) {
            reasons.push(
              `Branch '${branchName}' is missing file '${filePath}'.`
            );
          } else if (
            normalizeContent(actual) !== normalizeContent(expectedContent)
          ) {
            reasons.push(
              `File '${filePath}' on branch '${branchName}' does not match expected content.`
            );
          }
        }
      }

      if (rule.mustContainCommitMessages) {
        const reachableIds = getReachableCommitIds(state.commits, tipId);
        const messages = reachableIds.map((id) =>
          state.commits[id].message.toLowerCase()
        );
        for (const expectedMsg of rule.mustContainCommitMessages) {
          const needle = expectedMsg.toLowerCase();
          if (!messages.some((m) => m.includes(needle))) {
            reasons.push(
              `Branch '${branchName}' must contain a commit matching "${expectedMsg}".`
            );
          }
        }
      }
    }
  }

  const passed = reasons.length === 0;
  const triggeredTips = passed
    ? alternativeTips.filter((tip) => actionsUsed.includes(tip.triggerAction))
    : [];

  return { passed, reasons, triggeredTips, checks };
}
