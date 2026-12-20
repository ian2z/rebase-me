import type { RepoState } from './repo';

export interface LevelGoal {
  headOnBranch?: string;
  branches?: Record<
    string,
    {
      mustExist: boolean;
      matchesTree?: Record<string, string>;
      mustContainCommitMessages?: string[];
    }
  >;
  noMergeCommits?: boolean;
  noConflicts?: boolean;
}

export interface AlternativeTip {
  triggerAction: string;          // ex: "merge" quando rebase também resolveria
  messageKey: string;
}

export interface LevelDefinition {
  id: string;
  order: number;
  // Fases oficiais usam chaves i18n; futuro Sandbox da comunidade pode usar texto direto
  titleKey?: string;
  title?: string;
  descriptionKey?: string;
  description?: string;
  hintsKeys?: string[];
  alternativeTips?: AlternativeTip[];
  features: {
    allowFileEditing: boolean;      // false nos tutoriais, true nas fases de conflito
    allowedCommands?: string[];
  };
  initialState: RepoState;
  goal: LevelGoal;
}
