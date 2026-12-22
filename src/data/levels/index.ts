import type { LevelDefinition } from '../../core/types';
import level01 from './01-first-commit.json';
import level02 from './02-branch-and-merge.json';
import level03 from './03-merge-conflict.json';
import level04 from './04-rebase-linear.json';
import level05 from './05-stash-and-switch.json';
import level06 from './06-cherry-pick.json';
import level07 from './07-revert-mistake.json';
import level08 from './08-reset-hard.json';
import level09 from './09-delete-branch.json';
import level10 from './10-release-flow.json';

export const LEVELS: LevelDefinition[] = [
  level01 as LevelDefinition,
  level02 as LevelDefinition,
  level03 as LevelDefinition,
  level04 as LevelDefinition,
  level05 as LevelDefinition,
  level06 as LevelDefinition,
  level07 as LevelDefinition,
  level08 as LevelDefinition,
  level09 as LevelDefinition,
  level10 as LevelDefinition,
].sort((a, b) => a.order - b.order);

export function getLevelById(id: string): LevelDefinition | undefined {
  return LEVELS.find((lvl) => lvl.id === id);
}
