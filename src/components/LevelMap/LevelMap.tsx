import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Archive,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  FileCode,
  Flag,
  GitBranch,
  GitCommitHorizontal,
  GitCompareArrows,
  GitMerge,
  Lock,
  Rocket,
  RotateCcw,
  Scissors,
  Terminal,
  Trash2,
  Undo2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { LEVELS } from '../../data/levels';
import { useGameStore } from '../../store/useGameStore';

const MAP_WIDTH = 420;
const CENTER_X = MAP_WIDTH / 2;
const STEP_Y = 128;
const TOP_Y = 74;

// Winding Duolingo / Candy Crush sinusoidal offsets from center
const X_OFFSETS = [0, -96, 86, -78, 92, -64];

function getLevelIcon(order: number) {
  switch (order) {
    case 1:
      return GitCommitHorizontal;
    case 2:
      return GitBranch;
    case 3:
      return GitMerge;
    case 4:
      return GitCompareArrows;
    case 5:
      return Archive;
    case 6:
      return Scissors;
    case 7:
      return Undo2;
    case 8:
      return RotateCcw;
    case 9:
      return Trash2;
    case 10:
      return Rocket;
    default:
      return GitCommitHorizontal;
  }
}

export const LevelMap: React.FC = () => {
  const { t } = useTranslation();
  const completedLevelIds = useGameStore((s) => s.completedLevelIds);
  const unlockedLevelIds = useGameStore((s) => s.unlockedLevelIds);
  const language = useGameStore((s) => s.language);
  const setLanguage = useGameStore((s) => s.setLanguage);
  const openLevel = useGameStore((s) => s.openLevel);
  const resetAllProgress = useGameStore((s) => s.resetAllProgress);

  const activeLevelId = useMemo(() => {
    const nextUncompleted = LEVELS.find(
      (lvl) =>
        (unlockedLevelIds.includes(lvl.id) ||
          completedLevelIds.includes(lvl.id)) &&
        !completedLevelIds.includes(lvl.id)
    );
    return nextUncompleted?.id ?? LEVELS[LEVELS.length - 1]?.id ?? '';
  }, [completedLevelIds, unlockedLevelIds]);

  const [selectedId, setSelectedId] = useState<string>(activeLevelId);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  const selectedLevel =
    LEVELS.find((l) => l.id === selectedId) ??
    LEVELS.find((l) => l.id === activeLevelId) ??
    LEVELS[0];

  const completedCount = String(completedLevelIds.length).padStart(2, '0');
  const totalCount = String(LEVELS.length).padStart(2, '0');
  const progressPct =
    LEVELS.length > 0
      ? Math.round((completedLevelIds.length / LEVELS.length) * 100)
      : 0;

  const nodePositions = useMemo(() => {
    return LEVELS.map((level, i) => {
      const offset = X_OFFSETS[i % X_OFFSETS.length];
      return {
        level,
        x: CENTER_X + offset,
        y: TOP_Y + i * STEP_Y,
      };
    });
  }, []);

  const soonPos = useMemo(() => {
    const i = LEVELS.length;
    const offset = X_OFFSETS[i % X_OFFSETS.length] * 0.55;
    return {
      x: CENTER_X + offset,
      y: TOP_Y + i * STEP_Y - 12,
    };
  }, []);

  const mapHeight = soonPos.y + 84;

  const segments = useMemo(() => {
    const segs: Array<{
      id: string;
      path: string;
      completed: boolean;
      dashed?: boolean;
    }> = [];

    for (let i = 0; i < nodePositions.length - 1; i++) {
      const a = nodePositions[i];
      const b = nodePositions[i + 1];
      const midY = (a.y + b.y) / 2;
      const completed = completedLevelIds.includes(a.level.id);
      segs.push({
        id: `${a.level.id}->${b.level.id}`,
        path: `M ${a.x} ${a.y} C ${a.x} ${midY}, ${b.x} ${midY}, ${b.x} ${b.y}`,
        completed,
      });
    }

    if (nodePositions.length > 0) {
      const last = nodePositions[nodePositions.length - 1];
      const midY = (last.y + soonPos.y) / 2;
      segs.push({
        id: `${last.level.id}->soon`,
        path: `M ${last.x} ${last.y} C ${last.x} ${midY}, ${soonPos.x} ${midY}, ${soonPos.x} ${soonPos.y}`,
        completed: false,
        dashed: true,
      });
    }

    return segs;
  }, [nodePositions, soonPos, completedLevelIds]);

  const selCompleted = completedLevelIds.includes(selectedLevel.id);
  const selUnlocked =
    unlockedLevelIds.includes(selectedLevel.id) || selCompleted;
  const selTitle = selectedLevel.titleKey
    ? t(selectedLevel.titleKey)
    : selectedLevel.title ?? selectedLevel.id;
  const selDesc = selectedLevel.descriptionKey
    ? t(selectedLevel.descriptionKey)
    : selectedLevel.description ?? '';
  const selNum = String(selectedLevel.order).padStart(2, '0');
  const SelectedIcon = getLevelIcon(selectedLevel.order);

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-text-primary">
      {/* Swiss Architectural Header — hairline cells, zero floating chrome */}
      <header className="sticky top-0 z-30 flex h-12 items-stretch justify-between border-b border-border bg-surface">
        <div className="flex items-center px-3 sm:px-6">
          <img
            src="/logo-rebase-me.png"
            alt={t('brand')}
            className="h-9 sm:h-10 w-auto shrink-0 object-contain"
          />
        </div>

        <div className="flex items-stretch">
          <div className="flex items-center gap-2 sm:gap-3 border-l border-border px-3 sm:px-5">
            <div className="hidden sm:block h-1 w-24 bg-elevated">
              <motion.div
                className="h-full bg-gh-green"
                initial={false}
                animate={{ width: `${progressPct}%` }}
                transition={{ duration: 0.35, ease: 'easeOut' }}
              />
            </div>
            <span className="font-mono text-xs tabular-nums text-text-secondary">
              {completedCount}/{totalCount}
            </span>
          </div>

          <div className="flex items-stretch border-l border-border font-mono text-xs">
            <button
              type="button"
              onClick={() => setLanguage('pt-BR')}
              className={`px-3.5 transition-colors ${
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
              className={`border-l border-border px-3.5 transition-colors ${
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

      {/* 12-Column Swiss Grid Split */}
      <main className="grid flex-1 grid-cols-1 lg:grid-cols-12">
        {/* Left 7 Columns: Winding Path Stage */}
        <section
          className="flex flex-col border-b border-border lg:col-span-7 lg:border-b-0 lg:border-r"
          style={{
            backgroundImage:
              'radial-gradient(rgba(48, 54, 61, 0.45) 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        >
          {/* Flush-left Swiss heading band with interactive level strip */}
          <div className="sticky top-12 z-20 flex flex-wrap items-center justify-between gap-4 border-b border-border bg-canvas/95 backdrop-blur px-6 py-4 lg:px-10">
            <div className="flex items-baseline gap-3">
              <h1 className="text-2xl font-semibold tracking-[-0.03em] leading-none text-text-primary">
                {t('levelMap.title')}
              </h1>
              <span className="font-mono text-[11px] tabular-nums text-gh-blue">
                {completedCount === totalCount
                  ? `${completedCount}/${totalCount}`
                  : `→ LVL ${String(
                      LEVELS.find((l) => l.id === activeLevelId)?.order ?? 1
                    ).padStart(2, '0')}`}
              </span>
            </div>

            {/* Contribution-grid style level jump bar */}
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-1" aria-label={t('levelMap.title')}>
              {LEVELS.map((lvl) => {
                const done = completedLevelIds.includes(lvl.id);
                const cur = lvl.id === activeLevelId && !done;
                const sel = lvl.id === selectedLevel.id;
                const unlocked = unlockedLevelIds.includes(lvl.id) || done;
                const tone = done
                  ? 'bg-gh-green border-gh-green/60'
                  : cur
                  ? 'bg-gh-blue border-gh-blue/70'
                  : unlocked
                  ? 'bg-text-muted/40 border-text-muted'
                  : 'bg-elevated border-border';

                return (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => setSelectedId(lvl.id)}
                    title={`LVL ${String(lvl.order).padStart(2, '0')}`}
                    className={`h-5 w-5 sm:h-3.5 sm:w-3.5 rounded-[2px] border transition-transform hover:scale-110 ${tone} ${
                      sel ? 'ring-1 ring-text-primary ring-offset-1 ring-offset-canvas' : ''
                    }`}
                  />
                );
              })}
            </div>
          </div>

          {/* Centered winding trail */}
          <div className="flex flex-1 items-center justify-center px-6 pt-10 pb-36 lg:py-10">
            <div
              className="relative w-full max-w-[420px] select-none"
              style={{ aspectRatio: `${MAP_WIDTH} / ${mapHeight}` }}
            >
              {/* SVG curved road connecting nodes */}
              <svg
                viewBox={`0 0 ${MAP_WIDTH} ${mapHeight}`}
                preserveAspectRatio="xMidYMid meet"
                className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
              >
                {segments.map((seg) => (
                  <path
                    key={`base-${seg.id}`}
                    d={seg.path}
                    fill="none"
                    stroke="#21262d"
                    strokeWidth={8}
                    strokeLinecap="round"
                  />
                ))}

                {segments.map((seg) => (
                  <path
                    key={`track-${seg.id}`}
                    d={seg.path}
                    fill="none"
                    stroke={seg.dashed ? '#30363d' : '#3d444d'}
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeDasharray="5 8"
                  />
                ))}

                {segments
                  .filter((seg) => seg.completed)
                  .map((seg) => (
                    <motion.path
                      key={`fill-${seg.id}`}
                      d={seg.path}
                      fill="none"
                      stroke="#3fb950"
                      strokeWidth={3.5}
                      strokeLinecap="round"
                      pathLength={1}
                      strokeDasharray={1}
                      initial={{ strokeDashoffset: 1 }}
                      animate={{ strokeDashoffset: 0 }}
                      transition={{ duration: 0.65, ease: 'easeOut' }}
                    />
                  ))}
              </svg>

              {/* Level nodes */}
              {nodePositions.map(({ level, x, y }, idx) => {
                const isCompleted = completedLevelIds.includes(level.id);
                const isUnlocked =
                  unlockedLevelIds.includes(level.id) || isCompleted;
                const isCurrent = level.id === activeLevelId && !isCompleted;
                const isSelected = level.id === selectedLevel.id;
                const num = String(level.order).padStart(2, '0');
                const Icon = getLevelIcon(level.order);

                const nodeStyle = isCompleted
                  ? 'bg-[#12261e] border-gh-green text-gh-green border-b-[4px] border-b-[#1f6f31]'
                  : isCurrent
                  ? 'bg-[#121d2f] border-gh-blue text-gh-blue border-b-[4px] border-b-[#1f569c]'
                  : isUnlocked
                  ? 'bg-elevated border-text-muted text-text-primary border-b-[4px] border-b-[#0d1117]'
                  : 'bg-surface border-border text-text-muted border-b-[4px] border-b-[#0d1117]';

                return (
                  <div
                    key={level.id}
                    className="absolute -translate-x-1/2 -translate-y-1/2"
                    style={{
                      left: `${(x / MAP_WIDTH) * 100}%`,
                      top: `${(y / mapHeight) * 100}%`,
                    }}
                  >
                    <motion.div
                      initial={{ opacity: 0, scale: 0.75, y: 10 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      transition={{
                        delay: idx * 0.07,
                        type: 'spring',
                        stiffness: 380,
                        damping: 28,
                      }}
                      className="relative"
                    >
                      {isCurrent && (
                        <div className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2">
                          <motion.div
                            animate={{ y: [0, -3, 0] }}
                            transition={{
                              duration: 2.2,
                              repeat: Infinity,
                              ease: 'easeInOut',
                            }}
                            className="whitespace-nowrap rounded-sm border border-gh-blue/70 bg-canvas px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-gh-blue"
                          >
                            {t('levelMap.start')}
                          </motion.div>
                        </div>
                      )}

                      {isCurrent && (
                        <motion.div
                          animate={{ scale: [1, 1.36], opacity: [0.45, 0] }}
                          transition={{
                            duration: 2,
                            repeat: Infinity,
                            ease: 'easeOut',
                          }}
                          className="pointer-events-none absolute inset-0 rounded-full border border-gh-blue"
                        />
                      )}

                      {isSelected && (
                        <motion.div
                          layoutId="selected-level-ring"
                          transition={{
                            type: 'spring',
                            stiffness: 400,
                            damping: 32,
                          }}
                          className="pointer-events-none absolute -inset-2.5 rounded-full border border-dashed border-text-secondary/75"
                        />
                      )}

                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.06 }}
                        whileTap={{ scale: 0.95, y: 2 }}
                        onClick={() => setSelectedId(level.id)}
                        onDoubleClick={() => isUnlocked && openLevel(level.id)}
                        className={`relative flex h-[70px] w-[70px] flex-col items-center justify-center rounded-full border-2 transition-colors ${nodeStyle}`}
                      >
                        <Icon className="h-5 w-5" strokeWidth={1.7} />
                        <span className="mt-0.5 font-mono text-[10px] font-semibold tabular-nums tracking-wider">
                          {num}
                        </span>

                        {isCompleted && (
                          <span className="absolute -right-0.5 -top-0.5 flex h-5 w-5 items-center justify-center rounded-full border border-canvas bg-gh-green text-canvas">
                            <Check className="h-3 w-3" strokeWidth={3} />
                          </span>
                        )}
                        {!isUnlocked && (
                          <span className="absolute -right-0.5 -top-0.5 flex h-5 w-5 items-center justify-center rounded-full border border-border bg-surface text-text-muted">
                            <Lock className="h-2.5 w-2.5" strokeWidth={2} />
                          </span>
                        )}
                      </motion.button>
                    </motion.div>
                  </div>
                );
              })}

              {/* Upcoming milestone node */}
              <div
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
                style={{
                  left: `${(soonPos.x / MAP_WIDTH) * 100}%`,
                  top: `${(soonPos.y / mapHeight) * 100}%`,
                }}
              >
                <div className="relative flex h-11 w-11 items-center justify-center rounded-full border border-dashed border-border bg-surface text-text-muted">
                  <Flag className="h-4 w-4" strokeWidth={1.5} />
                </div>
                <span className="absolute left-1/2 top-full mt-2 -translate-x-1/2 whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.14em] text-text-muted">
                  {t('levelMap.soon')}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Right 5 Columns: Sticky Full-Height Swiss Inspector Pane (desktop only) */}
        <aside className="hidden lg:flex flex-col justify-between bg-surface lg:sticky lg:top-12 lg:col-span-5 lg:h-[calc(100vh-3rem)] lg:overflow-y-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={selectedLevel.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
              className="flex flex-1 flex-col"
            >
              {/* Swiss Poster Number Header */}
              <div className="flex items-end justify-between border-b border-border px-6 py-6 lg:px-10">
                <div>
                  <span className="swiss-kicker text-text-muted">
                    {t('levelMap.levelLabel')}
                  </span>
                  <div className="mt-2 font-mono text-6xl font-semibold leading-none tracking-tighter tabular-nums text-text-primary">
                    {selNum}
                  </div>
                </div>

                <div className="flex flex-col items-end gap-2">
                  <SelectedIcon
                    className={`h-6 w-6 ${
                      selCompleted
                        ? 'text-gh-green'
                        : selUnlocked
                        ? 'text-gh-blue'
                        : 'text-text-muted'
                    }`}
                    strokeWidth={1.5}
                  />
                  <span
                    className={`font-mono text-[11px] font-semibold uppercase tracking-[0.1em] ${
                      selCompleted
                        ? 'text-gh-green'
                        : selUnlocked
                        ? 'text-gh-blue'
                        : 'text-text-muted'
                    }`}
                  >
                    {selCompleted
                      ? t('levelMap.completed')
                      : selUnlocked
                      ? t('levelMap.current')
                      : t('levelMap.locked')}
                  </span>
                </div>
              </div>

              {/* Title + Description — Strictly flush-left */}
              <div className="border-b border-border px-6 py-7 lg:px-10">
                <h2 className="text-2xl font-semibold tracking-[-0.025em] leading-tight text-text-primary">
                  {selTitle}
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-text-secondary">
                  {selDesc}
                </p>
              </div>

              {/* Hairline Key-Value Spec Rows */}
              <div className="divide-y divide-border border-b border-border font-mono text-xs">
                <div className="flex items-center justify-between px-6 py-3.5 lg:px-10">
                  <span className="uppercase tracking-[0.1em] text-text-muted">
                    WORKSPACE
                  </span>
                  <span className="inline-flex items-center gap-2 text-text-primary">
                    {selectedLevel.features.allowFileEditing ? (
                      <>
                        <FileCode
                          className="h-3.5 w-3.5 text-gh-amber"
                          strokeWidth={1.5}
                        />
                        {t('levelMap.fileEditingEnabled')}
                      </>
                    ) : (
                      <>
                        <Terminal
                          className="h-3.5 w-3.5 text-gh-green"
                          strokeWidth={1.5}
                        />
                        {t('levelMap.terminalOnly')}
                      </>
                    )}
                  </span>
                </div>

                <div className="flex items-center justify-between px-6 py-3.5 lg:px-10">
                  <span className="uppercase tracking-[0.1em] text-text-muted">
                    BRANCHES
                  </span>
                  <span className="tabular-nums text-text-secondary">
                    {Object.keys(selectedLevel.initialState.branches).join(', ')}
                  </span>
                </div>
              </div>

              {/* Primary CTA */}
              <div className="px-6 py-7 lg:px-10">
                <button
                  type="button"
                  disabled={!selUnlocked}
                  onClick={() => openLevel(selectedLevel.id)}
                  className={`flex w-full items-center justify-between rounded-sm px-5 py-3.5 text-sm font-semibold transition-all active:translate-y-[1px] disabled:cursor-not-allowed disabled:opacity-40 ${
                    selCompleted
                      ? 'border border-border bg-elevated text-text-primary hover:border-text-muted'
                      : selUnlocked
                      ? 'bg-gh-green-btn text-white hover:brightness-110'
                      : 'border border-border bg-canvas text-text-muted'
                  }`}
                >
                  <span>
                    {selCompleted ? t('levelMap.replay') : t('levelMap.start')}
                  </span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
                </button>
              </div>
            </motion.div>
          </AnimatePresence>

          {/* Bottom Utility Rail */}
          {completedLevelIds.length > 0 && (
            <div className="flex items-center justify-end border-t border-border px-6 py-3.5 lg:px-10">
              <button
                type="button"
                onClick={() => {
                  resetAllProgress();
                  setSelectedId(LEVELS[0].id);
                }}
                className="inline-flex items-center gap-1.5 font-mono text-xs text-text-muted transition-colors hover:text-gh-red"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
                {t('levelMap.resetProgress')}
              </button>
            </div>
          )}
        </aside>
      </main>

      {/* Mobile-only Sticky Bottom Action Sheet (< lg) */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 backdrop-blur px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:hidden">
        <AnimatePresence initial={false}>
          {mobileSheetOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="overflow-hidden"
            >
              <div className="mb-3 border-b border-border pb-3 space-y-2.5">
                <p className="text-xs leading-relaxed text-text-secondary">
                  {selDesc}
                </p>
                <div className="flex items-center justify-between font-mono text-[11px] text-text-muted">
                  <span>
                    {selectedLevel.features.allowFileEditing
                      ? t('levelMap.fileEditingEnabled')
                      : t('levelMap.terminalOnly')}
                  </span>
                  {completedLevelIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        resetAllProgress();
                        setSelectedId(LEVELS[0].id);
                        setMobileSheetOpen(false);
                      }}
                      className="inline-flex items-center gap-1 text-gh-red"
                    >
                      <RotateCcw className="h-3 w-3" strokeWidth={1.6} />
                      {t('levelMap.resetProgress')}
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setMobileSheetOpen((v) => !v)}
            className="flex min-w-0 flex-1 items-center gap-2 text-left"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.1em]">
                <span className="text-text-muted">
                  {t('levelMap.levelLabel')} {selNum}
                </span>
                <span
                  className={
                    selCompleted
                      ? 'text-gh-green'
                      : selUnlocked
                      ? 'text-gh-blue'
                      : 'text-text-muted'
                  }
                >
                  ·{' '}
                  {selCompleted
                    ? t('levelMap.completed')
                    : selUnlocked
                    ? t('levelMap.current')
                    : t('levelMap.locked')}
                </span>
              </div>
              <div className="truncate text-sm font-semibold text-text-primary">
                {selTitle}
              </div>
            </div>
            {mobileSheetOpen ? (
              <ChevronDown className="h-4 w-4 shrink-0 text-text-muted" strokeWidth={1.6} />
            ) : (
              <ChevronUp className="h-4 w-4 shrink-0 text-text-muted" strokeWidth={1.6} />
            )}
          </button>

          <button
            type="button"
            disabled={!selUnlocked}
            onClick={() => openLevel(selectedLevel.id)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-sm px-4 py-2.5 text-xs font-semibold transition-all active:translate-y-[1px] disabled:cursor-not-allowed disabled:opacity-40 ${
              selCompleted
                ? 'border border-border bg-elevated text-text-primary'
                : selUnlocked
                ? 'bg-gh-green-btn text-white'
                : 'border border-border bg-canvas text-text-muted'
            }`}
          >
            <span>
              {selCompleted ? t('levelMap.replay') : t('levelMap.start')}
            </span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
          </button>
        </div>
      </div>
    </div>
  );
};
