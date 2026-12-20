export interface ProgressData {
  completedLevelIds: string[];
  unlockedLevelIds: string[];
  language: 'pt-BR' | 'en';
}

export interface ProgressStore {
  load(): ProgressData;
  save(data: ProgressData): void;
  reset(): void;
}

const STORAGE_KEY = 'rebase-me:progress:v1';

const DEFAULT_PROGRESS: ProgressData = {
  completedLevelIds: [],
  unlockedLevelIds: ['01-first-commit'],
  language: 'pt-BR',
};

export class LocalStorageProgressStore implements ProgressStore {
  load(): ProgressData {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_PROGRESS };
      const parsed = JSON.parse(raw) as Partial<ProgressData>;
      return {
        completedLevelIds: Array.isArray(parsed.completedLevelIds)
          ? parsed.completedLevelIds
          : [...DEFAULT_PROGRESS.completedLevelIds],
        unlockedLevelIds:
          Array.isArray(parsed.unlockedLevelIds) &&
          parsed.unlockedLevelIds.length > 0
            ? parsed.unlockedLevelIds
            : [...DEFAULT_PROGRESS.unlockedLevelIds],
        language:
          parsed.language === 'en' || parsed.language === 'pt-BR'
            ? parsed.language
            : 'pt-BR',
      };
    } catch {
      return { ...DEFAULT_PROGRESS };
    }
  }

  save(data: ProgressData): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore quota / privacy mode errors
    }
  }

  reset(): void {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
}

export const progressStore: ProgressStore = new LocalStorageProgressStore();
