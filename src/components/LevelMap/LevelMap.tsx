import React from 'react';
import { motion } from 'framer-motion';
import { Check, Lock, Play, RotateCcw, Terminal } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { LEVELS } from '../../data/levels';
import { useGameStore } from '../../store/useGameStore';

export const LevelMap: React.FC = () => {
  const { t } = useTranslation();
  const completedLevelIds = useGameStore((s) => s.completedLevelIds);
  const unlockedLevelIds = useGameStore((s) => s.unlockedLevelIds);
  const language = useGameStore((s) => s.language);
  const setLanguage = useGameStore((s) => s.setLanguage);
  const openLevel = useGameStore((s) => s.openLevel);
  const resetAllProgress = useGameStore((s) => s.resetAllProgress);

  const completedCount = String(completedLevelIds.length).padStart(2, '0');
  const totalCount = String(LEVELS.length).padStart(2, '0');

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-text-primary">
      {/* Fixed Swiss header */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border bg-surface px-6">
        <div className="flex items-center gap-2.5">
          <Terminal className="h-4 w-4 text-gh-green" strokeWidth={1.5} />
          <span className="font-mono text-sm font-bold tracking-wider">
            {t('brand')}
          </span>
        </div>

        <div className="flex items-center gap-4">
          <span className="rounded-md border border-border bg-canvas px-2.5 py-1 font-mono text-xs text-text-secondary">
            {completedCount} / {totalCount}
          </span>

          <div className="flex items-center rounded-md border border-border bg-canvas p-0.5 font-mono text-xs">
            <button
              type="button"
              onClick={() => setLanguage('pt-BR')}
              className={`rounded px-2 py-0.5 transition-colors ${
                language === 'pt-BR'
                  ? 'bg-elevated text-text-primary'
                  : 'text-text-muted hover:text-text-secondary'
              }`}
            >
              PT
            </button>
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`rounded px-2 py-0.5 transition-colors ${
                language === 'en'
                  ? 'bg-elevated text-text-primary'
                  : 'text-text-muted hover:text-text-secondary'
              }`}
            >
              EN
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-6 py-14">
        <div className="mb-10 border-b border-border pb-6">
          <p className="font-mono text-xs uppercase tracking-wider text-gh-blue">
            {t('tagline')}
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-text-primary">
            {t('levelMap.title')}
          </h1>
          <p className="mt-1.5 text-sm text-text-secondary">
            {t('levelMap.subtitle')}
          </p>
        </div>

        {/* Connected Swiss grid of levels */}
        <div className="relative flex flex-col gap-0">
          {LEVELS.map((level, idx) => {
            const isCompleted = completedLevelIds.includes(level.id);
            const isUnlocked =
              unlockedLevelIds.includes(level.id) || isCompleted;
            const title = level.titleKey ? t(level.titleKey) : level.title ?? level.id;
            const description = level.descriptionKey
              ? t(level.descriptionKey)
              : level.description ?? '';
            const num = String(level.order).padStart(2, '0');

            return (
              <div key={level.id} className="relative flex items-stretch gap-5">
                {/* Vertical connector rail */}
                <div className="flex w-10 shrink-0 flex-col items-center">
                  <div
                    className={`w-px flex-1 ${
                      idx === 0 ? 'bg-transparent' : 'bg-border'
                    }`}
                  />
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md border font-mono text-xs font-semibold ${
                      isCompleted
                        ? 'border-gh-green/60 bg-gh-green/15 text-gh-green'
                        : isUnlocked
                        ? 'border-gh-blue/60 bg-gh-blue/15 text-gh-blue'
                        : 'border-border bg-surface text-text-muted'
                    }`}
                  >
                    {isCompleted ? (
                      <Check className="h-4 w-4" strokeWidth={2} />
                    ) : isUnlocked ? (
                      num
                    ) : (
                      <Lock className="h-3.5 w-3.5" strokeWidth={1.5} />
                    )}
                  </div>
                  <div
                    className={`w-px flex-1 ${
                      idx === LEVELS.length - 1 ? 'bg-transparent' : 'bg-border'
                    }`}
                  />
                </div>

                {/* Level Card */}
                <motion.div
                  whileHover={isUnlocked ? { x: 3 } : undefined}
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                  className={`my-2.5 flex flex-1 flex-col justify-between gap-4 rounded-md border p-5 sm:flex-row sm:items-center ${
                    isCompleted
                      ? 'border-gh-green/40 bg-surface'
                      : isUnlocked
                      ? 'border-border bg-surface hover:border-gh-blue/60'
                      : 'border-border-muted bg-canvas opacity-60'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider">
                      <span className="text-text-muted">
                        {t('levelMap.levelLabel')} {num}
                      </span>
                      {isCompleted && (
                        <span className="text-gh-green">
                          · {t('levelMap.completed')}
                        </span>
                      )}
                      {!isUnlocked && (
                        <span className="text-text-muted">
                          · {t('levelMap.locked')}
                        </span>
                      )}
                    </div>
                    <h2 className="mt-1 text-base font-semibold tracking-tight text-text-primary">
                      {title}
                    </h2>
                    <p className="mt-1 text-sm leading-relaxed text-text-secondary">
                      {description}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={!isUnlocked}
                    onClick={() => openLevel(level.id)}
                    className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed ${
                      isCompleted
                        ? 'border border-border bg-elevated text-text-primary hover:border-text-muted'
                        : isUnlocked
                        ? 'bg-gh-green-btn text-white hover:opacity-90'
                        : 'border border-border bg-surface text-text-muted'
                    }`}
                  >
                    <Play className="h-3.5 w-3.5" strokeWidth={1.5} />
                    {isCompleted ? t('levelMap.replay') : t('levelMap.start')}
                  </button>
                </motion.div>
              </div>
            );
          })}
        </div>

        {completedLevelIds.length > 0 && (
          <div className="mt-10 flex justify-end border-t border-border pt-6">
            <button
              type="button"
              onClick={resetAllProgress}
              className="inline-flex items-center gap-1.5 font-mono text-xs text-text-muted hover:text-gh-red transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
              {t('levelMap.resetProgress')}
            </button>
          </div>
        )}
      </main>
    </div>
  );
};
