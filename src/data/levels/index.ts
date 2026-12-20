import type { LevelDefinition } from '../../core/types';
import level01 from './01-first-commit.json';
import level02 from './02-branch-and-merge.json';
import level03 from './03-merge-conflict.json';

export const LEVELS: LevelDefinition[] = [
  level01 as LevelDefinition,
  level02 as LevelDefinition,
  level03 as LevelDefinition,
].sort((a, b) => a.order - b.order);

export function getLevelById(id: string): LevelDefinition | undefined {
  return LEVELS.find((lvl) => lvl.id === id);
}
