import { create } from 'zustand';
import type { AlternativeTip, LevelDefinition, RepoState } from '../core/types';
import {
  cloneState,
  evaluateGoal,
  executeCommand,
  resolveConflictFile,
  updateWorkingFile,
} from '../core';
import { LEVELS, getLevelById } from '../data/levels';
import { progressStore } from '../storage/progressStore';
import i18n from '../i18n';

export interface TerminalEntry {
  id: string;
  kind: 'command' | 'stdout' | 'stderr' | 'info';
  text: string;
  branch?: string;
}

interface GameStore {
  view: 'map' | 'workspace';
  activeLevel: LevelDefinition | null;
  repoState: RepoState | null;
  undoStack: RepoState[];
  commandHistory: string[];
  actionsUsed: string[];
  terminalLog: TerminalEntry[];
  revealedHintsCount: number;
  lastErrorTick: number;
  victory: {
    passed: boolean;
    triggeredTips: AlternativeTip[];
  } | null;

  completedLevelIds: string[];
  unlockedLevelIds: string[];
  language: 'pt-BR' | 'en';

  setLanguage: (lang: 'pt-BR' | 'en') => void;
  openLevel: (levelId: string) => void;
  backToMap: () => void;
  runCommand: (raw: string) => void;
  saveFile: (filePath: string, content: string) => void;
  resolveConflict: (filePath: string, resolvedContent: string) => void;
  undo: () => void;
  resetLevel: () => void;
  revealNextHint: () => void;
  resetAllProgress: () => void;
}

let entrySeq = 1;
const nextEntryId = () => `log-${entrySeq++}`;

const rawInitialProgress = progressStore.load();

// Ensure any newly added level immediately following a completed level is unlocked
function reconcileUnlocked(completed: string[], unlocked: string[]): string[] {
  const set = new Set<string>(unlocked);
  if (LEVELS[0]) set.add(LEVELS[0].id);
  for (const id of completed) {
    set.add(id);
    const lvl = getLevelById(id);
    if (lvl) {
      const next = LEVELS.find((l) => l.order === lvl.order + 1);
      if (next) set.add(next.id);
    }
  }
  return Array.from(set);
}

const initialProgress = {
  ...rawInitialProgress,
  unlockedLevelIds: reconcileUnlocked(
    rawInitialProgress.completedLevelIds,
    rawInitialProgress.unlockedLevelIds
  ),
};

function getPromptBranch(state: RepoState): string {
  return state.head.type === 'branch'
    ? state.head.ref
    : state.head.commitId.slice(0, 7);
}

export const useGameStore = create<GameStore>((set, get) => ({
  view: 'map',
  activeLevel: null,
  repoState: null,
  undoStack: [],
  commandHistory: [],
  actionsUsed: [],
  terminalLog: [],
  revealedHintsCount: 0,
  lastErrorTick: 0,
  victory: null,

  completedLevelIds: initialProgress.completedLevelIds,
  unlockedLevelIds: initialProgress.unlockedLevelIds,
  language: initialProgress.language,

  setLanguage: (lang) => {
    i18n.changeLanguage(lang);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
    const { completedLevelIds, unlockedLevelIds } = get();
    progressStore.save({ completedLevelIds, unlockedLevelIds, language: lang });
    set({ language: lang });
  },

  openLevel: (levelId) => {
    const level = getLevelById(levelId);
    if (!level) return;
    set({
      view: 'workspace',
      activeLevel: level,
      repoState: cloneState(level.initialState),
      undoStack: [],
      commandHistory: [],
      actionsUsed: [],
      terminalLog: [
        {
          id: nextEntryId(),
          kind: 'info',
          text: i18n.t('workspace.terminalWelcome'),
        },
      ],
      revealedHintsCount: 0,
      victory: null,
    });
  },

  backToMap: () => {
    set({ view: 'map' });
  },

  runCommand: (raw) => {
    const {
      repoState,
      activeLevel,
      undoStack,
      commandHistory,
      actionsUsed,
      terminalLog,
      completedLevelIds,
      unlockedLevelIds,
      language,
    } = get();
    if (!repoState || !activeLevel) return;

    const trimmed = raw.trim();
    const branch = getPromptBranch(repoState);
    const cmdEntry: TerminalEntry = {
      id: nextEntryId(),
      kind: 'command',
      text: trimmed,
      branch,
    };

    if (!trimmed) {
      set({ terminalLog: [...terminalLog, cmdEntry] });
      return;
    }

    const result = executeCommand(repoState, trimmed);

    if (result.clearScreen) {
      set({
        terminalLog: [],
        commandHistory: [...commandHistory, trimmed],
      });
      return;
    }

    const nextLog: TerminalEntry[] = [...terminalLog, cmdEntry];
    if (result.stdout) {
      nextLog.push({ id: nextEntryId(), kind: 'stdout', text: result.stdout });
    }
    if (result.stderr) {
      nextLog.push({ id: nextEntryId(), kind: 'stderr', text: result.stderr });
    }

    const nextUndo = result.mutated
      ? [...undoStack, cloneState(repoState)]
      : undoStack;
    const nextActions = result.actionTag
      ? [...actionsUsed, result.actionTag]
      : actionsUsed;

    const evalRes = evaluateGoal(
      result.state,
      activeLevel.goal,
      nextActions,
      activeLevel.alternativeTips
    );

    let nextCompleted = completedLevelIds;
    let nextUnlocked = unlockedLevelIds;
    let nextVictory = get().victory;

    if (evalRes.passed) {
      nextVictory = {
        passed: true,
        triggeredTips: evalRes.triggeredTips,
      };
      if (!completedLevelIds.includes(activeLevel.id)) {
        nextCompleted = [...completedLevelIds, activeLevel.id];
      }
      const nextLevel = LEVELS.find((l) => l.order === activeLevel.order + 1);
      if (nextLevel && !unlockedLevelIds.includes(nextLevel.id)) {
        nextUnlocked = [...unlockedLevelIds, nextLevel.id];
      }
      progressStore.save({
        completedLevelIds: nextCompleted,
        unlockedLevelIds: nextUnlocked,
        language,
      });
    }

    set({
      repoState: result.state,
      undoStack: nextUndo,
      commandHistory: [...commandHistory, trimmed],
      actionsUsed: nextActions,
      terminalLog: nextLog,
      lastErrorTick: result.isError ? get().lastErrorTick + 1 : get().lastErrorTick,
      completedLevelIds: nextCompleted,
      unlockedLevelIds: nextUnlocked,
      victory: nextVictory,
    });
  },

  saveFile: (filePath, content) => {
    const { repoState, undoStack, terminalLog } = get();
    if (!repoState) return;
    const next = updateWorkingFile(repoState, filePath, content);
    set({
      repoState: next,
      undoStack: [...undoStack, cloneState(repoState)],
      terminalLog: [
        ...terminalLog,
        {
          id: nextEntryId(),
          kind: 'info',
          text: `[files] ${i18n.t('workspace.fileSaved')} (${filePath})`,
        },
      ],
    });
  },

  resolveConflict: (filePath, resolvedContent) => {
    const { repoState, undoStack, terminalLog } = get();
    if (!repoState) return;
    const next = resolveConflictFile(repoState, filePath, resolvedContent);
    const isRebase = repoState.pendingOperation?.type === 'rebase';
    const guide = i18n.t(
      isRebase ? 'conflict.nextStepRebase' : 'conflict.nextStepMerge',
      { file: filePath }
    );
    set({
      repoState: next,
      undoStack: [...undoStack, cloneState(repoState)],
      terminalLog: [
        ...terminalLog,
        {
          id: nextEntryId(),
          kind: 'info',
          text: guide,
        },
      ],
    });
  },

  undo: () => {
    const { undoStack, terminalLog } = get();
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    set({
      repoState: previous,
      undoStack: undoStack.slice(0, -1),
      victory: null,
      terminalLog: [
        ...terminalLog,
        {
          id: nextEntryId(),
          kind: 'info',
          text: '[undo] Reverted last repository change.',
        },
      ],
    });
  },

  resetLevel: () => {
    const { activeLevel } = get();
    if (!activeLevel) return;
    set({
      repoState: cloneState(activeLevel.initialState),
      undoStack: [],
      commandHistory: [],
      actionsUsed: [],
      terminalLog: [
        {
          id: nextEntryId(),
          kind: 'info',
          text: i18n.t('workspace.terminalWelcome'),
        },
      ],
      revealedHintsCount: 0,
      victory: null,
    });
  },

  revealNextHint: () => {
    const { activeLevel, revealedHintsCount } = get();
    if (!activeLevel?.hintsKeys) return;
    if (revealedHintsCount < activeLevel.hintsKeys.length) {
      set({ revealedHintsCount: revealedHintsCount + 1 });
    }
  },

  resetAllProgress: () => {
    const { language } = get();
    progressStore.reset();
    const fresh = {
      completedLevelIds: [],
      unlockedLevelIds: [LEVELS[0].id],
      language,
    };
    progressStore.save(fresh);
    set(fresh);
  },
}));
