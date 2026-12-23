import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Circle,
  FileCode,
  Lightbulb,
  RotateCcw,
  Terminal as TerminalIcon,
  Undo2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { evaluateGoalChecks } from '../../core';
import { useGameStore } from '../../store/useGameStore';
import { LEVELS } from '../../data/levels';
import { GitGraph } from '../GitGraph/GitGraph';
import { Terminal } from '../Terminal/Terminal';
import { FileEditor } from '../FileEditor/FileEditor';
import { ConflictResolver } from '../ConflictResolver/ConflictResolver';

const BURST_PARTICLES = Array.from({ length: 12 }, (_, i) => {
  const angle = (i / 12) * Math.PI * 2;
  const dist = i % 2 === 0 ? 74 : 52;
  return {
    id: i,
    x: Math.cos(angle) * dist,
    y: Math.sin(angle) * dist,
    color: i % 3 === 0 ? '#3fb950' : i % 3 === 1 ? '#58a6ff' : '#a371f7',
  };
});

export const GameWorkspace: React.FC = () => {
  const { t } = useTranslation();
  const activeLevel = useGameStore((s) => s.activeLevel);
  const repoState = useGameStore((s) => s.repoState);
  const undoStack = useGameStore((s) => s.undoStack);
  const commandHistory = useGameStore((s) => s.commandHistory);
  const revealedHintsCount = useGameStore((s) => s.revealedHintsCount);
  const victory = useGameStore((s) => s.victory);

  const backToMap = useGameStore((s) => s.backToMap);
  const openLevel = useGameStore((s) => s.openLevel);
  const undo = useGameStore((s) => s.undo);
  const resetLevel = useGameStore((s) => s.resetLevel);
  const revealNextHint = useGameStore((s) => s.revealNextHint);

  const [activeTab, setActiveTab] = useState<'terminal' | 'files'>('terminal');
  const [mobilePane, setMobilePane] = useState<'terminal' | 'graph' | 'files'>('terminal');
  const [missionOpen, setMissionOpen] = useState(true);

  useEffect(() => {
    setActiveTab('terminal');
    setMobilePane('terminal');
  }, [activeLevel?.id]);

  const liveChecks = useMemo(() => {
    if (!activeLevel || !repoState) return [];
    return evaluateGoalChecks(repoState, activeLevel.goal);
  }, [activeLevel, repoState]);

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
  const passedChecksCount = liveChecks.filter((c) => c.passed).length;

  return (
    <div className="flex h-[100dvh] lg:h-screen flex-col bg-canvas text-text-primary overflow-hidden">
      {/* Swiss Architectural Topbar (48px) — hairline cell divisions */}
      <header className="flex h-12 shrink-0 items-stretch justify-between border-b border-border bg-surface">
        <div className="flex items-stretch min-w-0">
          <button
            type="button"
            onClick={backToMap}
            aria-label={t('workspace.backToMap')}
            className="inline-flex items-center gap-2 border-r border-border px-3 sm:px-4 text-xs font-medium text-text-secondary transition-colors hover:bg-elevated hover:text-text-primary"
          >
            <ArrowLeft className="h-4 w-4 sm:h-3.5 sm:w-3.5" strokeWidth={1.5} />
            <span className="hidden sm:inline">{t('workspace.backToMap')}</span>
          </button>

          <div className="flex items-center gap-2 sm:gap-3 px-3 sm:px-4 min-w-0">
            <span className="shrink-0 font-mono text-xs font-semibold tabular-nums tracking-[0.1em] text-gh-blue">
              LVL {num}
            </span>
            <h1 className="truncate text-xs sm:text-sm font-semibold tracking-[-0.015em] text-text-primary">
              {title}
            </h1>
          </div>
        </div>

        <div className="flex items-stretch shrink-0">
          {hints.length > 0 && (
            <button
              type="button"
              onClick={() => {
                revealNextHint();
                setMissionOpen(true);
                if (mobilePane === 'graph') setMobilePane('terminal');
              }}
              disabled={revealedHintsCount >= hints.length}
              aria-label={t('workspace.hints')}
              className="inline-flex items-center gap-1.5 border-l border-border px-3 sm:px-3.5 font-mono text-xs text-gh-amber transition-colors hover:bg-gh-amber/10 disabled:cursor-not-allowed disabled:opacity-35"
            >
              <Lightbulb className="h-4 w-4 sm:h-3.5 sm:w-3.5" strokeWidth={1.5} />
              <span className="hidden sm:inline tabular-nums">
                {t('workspace.hints')} {revealedHintsCount}/{hints.length}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={undo}
            disabled={undoStack.length === 0}
            aria-label={t('workspace.undo')}
            className="inline-flex items-center gap-1.5 border-l border-border px-3 sm:px-3.5 font-mono text-xs text-text-secondary transition-colors hover:bg-elevated hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-35"
          >
            <Undo2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" strokeWidth={1.5} />
            <span className="hidden sm:inline tabular-nums">
              {t('workspace.undo')}
              {undoStack.length > 0 ? ` (${undoStack.length})` : ''}
            </span>
          </button>
          <button
            type="button"
            onClick={resetLevel}
            aria-label={t('workspace.reset')}
            className="inline-flex items-center gap-1.5 border-l border-border px-3 sm:px-3.5 font-mono text-xs text-text-secondary transition-colors hover:bg-gh-red/10 hover:text-gh-red"
          >
            <RotateCcw className="h-4 w-4 sm:h-3.5 sm:w-3.5" strokeWidth={1.5} />
            <span className="hidden sm:inline">{t('workspace.reset')}</span>
          </button>
        </div>
      </header>

      {/* Mobile-only pane switcher (< lg) */}
      <nav className="flex h-11 shrink-0 items-stretch border-b border-border bg-surface lg:hidden">
        <button
          type="button"
          onClick={() => setMobilePane('terminal')}
          className={`flex flex-1 items-center justify-center gap-2 font-mono text-xs font-medium transition-colors ${
            mobilePane === 'terminal'
              ? 'border-b-2 border-b-gh-blue bg-canvas text-text-primary'
              : 'text-text-muted'
          }`}
        >
          <TerminalIcon className="h-3.5 w-3.5" strokeWidth={1.6} />
          {t('workspace.tabTerminal')}
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('graph')}
          className={`flex flex-1 items-center justify-center gap-1.5 border-l border-border px-2 font-mono text-xs font-medium transition-colors ${
            mobilePane === 'graph'
              ? 'border-b-2 border-b-gh-blue bg-canvas text-text-primary'
              : 'text-text-muted'
          }`}
        >
          <span>{t('workspace.tabGraph')}</span>
          <span className="tabular-nums text-[10px] text-text-muted">
            ({Object.keys(repoState.commits).length})
          </span>
        </button>
        {activeLevel.features.allowFileEditing && (
          <button
            type="button"
            onClick={() => setMobilePane('files')}
            className={`flex flex-1 items-center justify-center gap-2 border-l border-border font-mono text-xs font-medium transition-colors ${
              mobilePane === 'files'
                ? 'border-b-2 border-b-gh-blue bg-canvas text-text-primary'
                : 'text-text-muted'
            }`}
          >
            <FileCode className="h-3.5 w-3.5" strokeWidth={1.6} />
            {t('workspace.tabFiles')}
          </button>
        )}
      </nav>

      {/* Split-screen architectural workspace */}
      <div className="flex flex-1 flex-col lg:flex-row min-h-0">
        {/* Left Panel (44% desktop; full height on mobile when terminal/files active) */}
        <section
          className={`${
            mobilePane === 'graph' ? 'hidden lg:flex' : 'flex'
          } flex-1 flex-col lg:w-[44%] lg:flex-none lg:border-b-0 lg:border-r border-border min-h-0`}
        >
          {/* Collapsible Mission & Live Goal Checklist */}
          <div className="shrink-0 border-b border-border bg-surface">
            <button
              type="button"
              onClick={() => setMissionOpen((v) => !v)}
              className="flex h-10 w-full items-center justify-between px-4 lg:px-5 text-left transition-colors hover:bg-elevated/40"
            >
              <div className="flex items-center gap-3">
                <span className="swiss-kicker text-gh-green">
                  {t('workspace.missionLabel')}
                </span>
                <span className="font-mono text-[11px] tabular-nums text-text-muted">
                  {passedChecksCount}/{liveChecks.length}
                </span>
              </div>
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
                  transition={{ duration: 0.18 }}
                  className="overflow-hidden"
                >
                  <div className="max-h-[34vh] overflow-y-auto lg:max-h-none border-t border-border-muted px-4 py-3 lg:px-5 lg:py-4 space-y-3 lg:space-y-3.5">
                    <p className="text-[13px] leading-relaxed text-text-secondary">
                      {description}
                    </p>

                    {/* Live Diagnostic Goal Checklist (Goal-Gradient Heuristic) */}
                    {liveChecks.length > 0 && (
                      <div className="border-t border-border-muted pt-3">
                        <div className="mb-2 flex items-center justify-between">
                          <span className="swiss-kicker text-text-muted">
                            {t('workspace.objectivesLabel')}
                          </span>
                          <span className="font-mono text-[11px] tabular-nums text-text-muted">
                            {passedChecksCount}/{liveChecks.length}
                          </span>
                        </div>
                        <ul className="space-y-1.5">
                          {liveChecks.map((check) => (
                            <li
                              key={check.id}
                              className={`flex items-center gap-2 font-mono text-xs transition-colors ${
                                check.passed
                                  ? 'text-gh-green'
                                  : 'text-text-secondary'
                              }`}
                            >
                              {check.passed ? (
                                <Check
                                  className="h-3.5 w-3.5 shrink-0 text-gh-green"
                                  strokeWidth={2.5}
                                />
                              ) : (
                                <Circle
                                  className="h-3.5 w-3.5 shrink-0 text-border"
                                  strokeWidth={1.8}
                                />
                              )}
                              <span
                                className={
                                  check.passed ? 'line-through opacity-80' : ''
                                }
                              >
                                {t(`checks.${check.key}`, check.params)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Progressive Hints Rail */}
                    {revealedHintsCount > 0 && (
                      <div className="border-l-2 border-gh-amber bg-gh-amber/5 pl-3.5 pr-3 py-2.5 space-y-1.5">
                        {hints.slice(0, revealedHintsCount).map((key, idx) => (
                          <div
                            key={key}
                            className="flex items-start gap-2 text-xs text-gh-amber"
                          >
                            <span className="font-mono tabular-nums text-gh-amber/70">
                              0{idx + 1}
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

          {/* Flush Architectural Tabs on desktop when allowFileEditing is true */}
          {activeLevel.features.allowFileEditing && (
            <div className="hidden lg:flex h-10 shrink-0 items-stretch border-b border-border bg-surface">
              <button
                type="button"
                onClick={() => setActiveTab('terminal')}
                className={`inline-flex items-center gap-2 border-r border-border px-4 font-mono text-xs transition-colors ${
                  activeTab === 'terminal'
                    ? 'border-b-2 border-b-gh-blue bg-canvas text-text-primary'
                    : 'text-text-muted hover:text-text-secondary'
                }`}
              >
                <TerminalIcon className="h-3.5 w-3.5" strokeWidth={1.5} />
                {t('workspace.tabTerminal')}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('files')}
                className={`inline-flex items-center gap-2 border-r border-border px-4 font-mono text-xs transition-colors ${
                  activeTab === 'files'
                    ? 'border-b-2 border-b-gh-blue bg-canvas text-text-primary'
                    : 'text-text-muted hover:text-text-secondary'
                }`}
              >
                <FileCode className="h-3.5 w-3.5" strokeWidth={1.5} />
                {t('workspace.tabFiles')}
              </button>
            </div>
          )}

          {/* Terminal / FileEditor */}
          <div className="flex-1 min-h-0">
            {activeLevel.features.allowFileEditing &&
            (activeTab === 'files' || mobilePane === 'files') ? (
              <div className="h-full">
                <div className="hidden lg:block h-full">
                  {activeTab === 'files' ? <FileEditor /> : <Terminal />}
                </div>
                <div className="lg:hidden h-full">
                  {mobilePane === 'files' ? <FileEditor /> : <Terminal />}
                </div>
              </div>
            ) : (
              <Terminal />
            )}
          </div>
        </section>

        {/* Right Panel (56% desktop; full height on mobile when graph active) */}
        <section
          className={`${
            mobilePane === 'graph' ? 'flex' : 'hidden lg:flex'
          } flex-1 flex-col lg:w-[56%] lg:flex-none min-h-0 min-w-0`}
        >
          <GitGraph repoState={repoState} celebrate={Boolean(victory?.passed)} />
        </section>
      </div>

      {/* Conflict Resolver Modal */}
      <ConflictResolver />

      {/* Swiss Victory Overlay with Commit-Dot Burst */}
      <AnimatePresence>
        {victory?.passed && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 backdrop-blur-[2px] p-4"
          >
            <motion.div
              initial={{ opacity: 0, y: 14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 380, damping: 28 }}
              className="relative w-full max-w-md overflow-hidden rounded-sm border border-gh-green/70 bg-surface"
            >
              <div className="flex items-center justify-between border-b border-border px-6 py-4">
                <div className="relative flex items-center gap-3">
                  <div className="relative flex h-9 w-9 items-center justify-center">
                    {BURST_PARTICLES.map((p) => (
                      <motion.span
                        key={p.id}
                        initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
                        animate={{
                          x: p.x,
                          y: p.y,
                          scale: [0, 1.1, 0],
                          opacity: [1, 1, 0],
                        }}
                        transition={{
                          duration: 0.85,
                          delay: 0.08,
                          ease: 'easeOut',
                        }}
                        className="pointer-events-none absolute h-2 w-2 rounded-full"
                        style={{ backgroundColor: p.color }}
                      />
                    ))}
                    <motion.div
                      initial={{ scale: 0, rotate: -20 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{
                        type: 'spring',
                        stiffness: 420,
                        damping: 20,
                      }}
                      className="flex h-9 w-9 items-center justify-center rounded-full border border-gh-green bg-gh-green/15 text-gh-green"
                    >
                      <CheckCircle2 className="h-5 w-5" strokeWidth={2} />
                    </motion.div>
                  </div>
                  <span className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-gh-green">
                    LVL {num} · PASSED
                  </span>
                </div>

                <span className="font-mono text-xs tabular-nums text-text-muted">
                  {commandHistory.length} {t('workspace.stepsLabel').toLowerCase()}
                </span>
              </div>

              <div className="p-6">
                <motion.h2
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 }}
                  className="text-2xl font-semibold tracking-[-0.025em] text-text-primary"
                >
                  {t('victory.title')}
                </motion.h2>

                <motion.p
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.16 }}
                  className="mt-1.5 text-sm text-text-secondary"
                >
                  {nextLevel ? t('victory.subtitle') : t('victory.allDone')}
                </motion.p>

                {victory.triggeredTips.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.22 }}
                    className="mt-5 border-l-2 border-gh-amber bg-gh-amber/5 pl-4 pr-3 py-3"
                  >
                    <div className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-gh-amber">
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
                    className="rounded-sm border border-border bg-elevated px-4 py-2 text-xs font-medium text-text-primary transition-colors hover:border-text-muted"
                  >
                    {t('victory.backToMap')}
                  </button>
                  {nextLevel && (
                    <button
                      type="button"
                      onClick={() => openLevel(nextLevel.id)}
                      className="inline-flex items-center gap-1.5 rounded-sm bg-gh-green-btn px-4 py-2 text-xs font-semibold text-white transition-all hover:brightness-110 active:translate-y-[1px]"
                    >
                      {t('victory.nextLevel')}
                      <ChevronRight className="h-3.5 w-3.5" strokeWidth={2} />
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
