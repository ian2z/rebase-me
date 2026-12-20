import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  FileCode,
  Lightbulb,
  RotateCcw,
  Terminal as TerminalIcon,
  Undo2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useGameStore } from '../../store/useGameStore';
import { LEVELS } from '../../data/levels';
import { GitGraph } from '../GitGraph/GitGraph';
import { Terminal } from '../Terminal/Terminal';
import { FileEditor } from '../FileEditor/FileEditor';
import { ConflictResolver } from '../ConflictResolver/ConflictResolver';

export const GameWorkspace: React.FC = () => {
  const { t } = useTranslation();
  const activeLevel = useGameStore((s) => s.activeLevel);
  const repoState = useGameStore((s) => s.repoState);
  const undoStack = useGameStore((s) => s.undoStack);
  const revealedHintsCount = useGameStore((s) => s.revealedHintsCount);
  const victory = useGameStore((s) => s.victory);

  const backToMap = useGameStore((s) => s.backToMap);
  const openLevel = useGameStore((s) => s.openLevel);
  const undo = useGameStore((s) => s.undo);
  const resetLevel = useGameStore((s) => s.resetLevel);
  const revealNextHint = useGameStore((s) => s.revealNextHint);

  const [activeTab, setActiveTab] = useState<'terminal' | 'files'>('terminal');
  const [missionOpen, setMissionOpen] = useState(true);

  if (!activeLevel || !repoState) return null;

  const title = activeLevel.titleKey
    ? t(activeLevel.titleKey)
    : activeLevel.title ?? activeLevel.id;
  const description = activeLevel.descriptionKey
    ? t(activeLevel.descriptionKey)
    : activeLevel.description ?? '';
  const num = String(activeLevel.order).padStart(2, '0');
  const hints = activeLevel.hintsKeys ?? [];
  const nextLevel = LEVELS.find((l) => l.order === activeLevel.order + 1);

  return (
    <div className="flex h-screen flex-col bg-canvas text-text-primary overflow-hidden">
      {/* Topbar (48px) */}
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-border bg-surface px-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={backToMap}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-canvas px-2.5 py-1 text-xs font-medium text-text-secondary hover:text-text-primary transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span className="hidden sm:inline">{t('workspace.backToMap')}</span>
          </button>

          <div className="h-4 w-px bg-border" />

          <span className="shrink-0 font-mono text-xs font-semibold uppercase tracking-wider text-gh-blue">
            LVL {num}
          </span>
          <h1 className="truncate text-sm font-semibold tracking-tight text-text-primary">
            {title}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {hints.length > 0 && (
            <button
              type="button"
              onClick={revealNextHint}
              disabled={revealedHintsCount >= hints.length}
              className="inline-flex items-center gap-1.5 rounded-md border border-gh-amber/40 bg-gh-amber/10 px-2.5 py-1 text-xs font-medium text-gh-amber hover:bg-gh-amber/20 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Lightbulb className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span className="hidden sm:inline">
                {t('workspace.hints')} ({revealedHintsCount}/{hints.length})
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={undo}
            disabled={undoStack.length === 0}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-canvas px-2.5 py-1 text-xs font-medium text-text-secondary hover:text-text-primary transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Undo2 className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span className="hidden sm:inline">{t('workspace.undo')}</span>
          </button>
          <button
            type="button"
            onClick={resetLevel}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-canvas px-2.5 py-1 text-xs font-medium text-text-secondary hover:text-gh-red hover:border-gh-red/40 transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span className="hidden sm:inline">{t('workspace.reset')}</span>
          </button>
        </div>
      </header>

      {/* Split-screen workspace */}
      <div className="flex flex-1 flex-col lg:flex-row min-h-0">
        {/* Left Panel (~45%) */}
        <section className="flex flex-1 flex-col border-b border-border lg:w-[45%] lg:flex-none lg:border-b-0 lg:border-r min-h-0">
          {/* Collapsible Mission Card */}
          <div className="shrink-0 border-b border-border bg-surface">
            <button
              type="button"
              onClick={() => setMissionOpen((v) => !v)}
              className="flex w-full items-center justify-between px-4 py-2.5 text-left"
            >
              <span className="font-mono text-xs uppercase tracking-wider text-gh-green">
                {t('workspace.missionLabel')}
              </span>
              {missionOpen ? (
                <ChevronUp className="h-4 w-4 text-text-muted" strokeWidth={1.5} />
              ) : (
                <ChevronDown className="h-4 w-4 text-text-muted" strokeWidth={1.5} />
              )}
            </button>

            <AnimatePresence initial={false}>
              {missionOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <div className="border-t border-border-muted px-4 pb-3.5 pt-2.5 space-y-2.5">
                    <p className="text-sm leading-relaxed text-text-secondary">
                      {description}
                    </p>

                    {revealedHintsCount > 0 && (
                      <div className="space-y-1.5 rounded-md border border-gh-amber/30 bg-gh-amber/5 p-3">
                        {hints.slice(0, revealedHintsCount).map((key, idx) => (
                          <div
                            key={key}
                            className="flex items-start gap-2 text-xs text-gh-amber"
                          >
                            <span className="font-mono text-gh-amber/70">
                              #{idx + 1}
                            </span>
                            <span className="leading-relaxed">{t(key)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Optional Tabs when allowFileEditing is true */}
          {activeLevel.features.allowFileEditing && (
            <div className="flex h-10 shrink-0 items-center border-b border-border bg-canvas px-2 gap-1">
              <button
                type="button"
                onClick={() => setActiveTab('terminal')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 font-mono text-xs transition-colors ${
                  activeTab === 'terminal'
                    ? 'bg-elevated text-text-primary'
                    : 'text-text-muted hover:text-text-secondary'
                }`}
              >
                <TerminalIcon className="h-3.5 w-3.5" strokeWidth={1.5} />
                {t('workspace.tabTerminal')}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('files')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 font-mono text-xs transition-colors ${
                  activeTab === 'files'
                    ? 'bg-elevated text-text-primary'
                    : 'text-text-muted hover:text-text-secondary'
                }`}
              >
                <FileCode className="h-3.5 w-3.5" strokeWidth={1.5} />
                {t('workspace.tabFiles')}
              </button>
            </div>
          )}

          {/* Terminal / FileEditor content */}
          <div className="flex-1 min-h-0">
            {activeLevel.features.allowFileEditing && activeTab === 'files' ? (
              <FileEditor />
            ) : (
              <Terminal />
            )}
          </div>
        </section>

        {/* Right Panel (~55%): GitGraph */}
        <section className="flex-1 min-h-[260px] lg:w-[55%] lg:flex-none min-w-0">
          <GitGraph repoState={repoState} />
        </section>
      </div>

      {/* Conflict Resolver Modal */}
      <ConflictResolver />

      {/* Minimal Victory Overlay */}
      <AnimatePresence>
        {victory?.passed && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4"
          >
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 380, damping: 30 }}
              className="w-full max-w-md rounded-md border border-gh-green/50 bg-surface p-6"
            >
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05 }}
                className="flex items-center gap-2.5 text-gh-green"
              >
                <CheckCircle2 className="h-5 w-5" strokeWidth={1.8} />
                <span className="font-mono text-xs uppercase tracking-wider font-semibold">
                  LVL {num}
                </span>
              </motion.div>

              <motion.h2
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="mt-2 text-2xl font-bold tracking-tight text-text-primary"
              >
                {t('victory.title')}
              </motion.h2>

              <motion.p
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 }}
                className="mt-1.5 text-sm text-text-secondary"
              >
                {nextLevel ? t('victory.subtitle') : t('victory.allDone')}
              </motion.p>

              {victory.triggeredTips.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.22 }}
                  className="mt-4 rounded-md border border-gh-amber/40 bg-gh-amber/10 p-3.5"
                >
                  <div className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-gh-amber font-semibold">
                    <Lightbulb className="h-3.5 w-3.5" strokeWidth={1.5} />
                    {t('victory.alternativeTitle')}
                  </div>
                  {victory.triggeredTips.map((tip) => (
                    <p
                      key={tip.messageKey}
                      className="mt-1.5 text-xs leading-relaxed text-text-primary/90"
                    >
                      {t(tip.messageKey)}
                    </p>
                  ))}
                </motion.div>
              )}

              <div className="mt-6 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={backToMap}
                  className="rounded-md border border-border bg-elevated px-3.5 py-2 text-xs font-medium text-text-primary hover:border-text-muted transition-colors"
                >
                  {t('victory.backToMap')}
                </button>
                {nextLevel && (
                  <button
                    type="button"
                    onClick={() => openLevel(nextLevel.id)}
                    className="inline-flex items-center gap-1 rounded-md bg-gh-green-btn px-4 py-2 text-xs font-semibold text-white hover:opacity-90 transition-opacity"
                  >
                    {t('victory.nextLevel')}
                    <ChevronRight className="h-3.5 w-3.5" strokeWidth={2} />
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
