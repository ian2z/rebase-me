import type { AlternativeTip, LevelGoal, RepoState } from '../types';
import { getReachableCommitIds, normalizeContent } from '../dag/helpers';

export interface EvaluationResult {
  passed: boolean;
  reasons: string[];
  triggeredTips: AlternativeTip[];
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

  return { passed, reasons, triggeredTips };
}
