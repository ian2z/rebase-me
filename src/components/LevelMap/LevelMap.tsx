import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Check,
  FileCode,
  Flag,
  GitBranch,
  GitCommitHorizontal,
  GitMerge,
  Lock,
  Play,
  RotateCcw,
  Terminal,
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

  // Build path nodes including a trailing "soon" milestone node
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
      {/* Fixed Swiss header */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-surface/95 backdrop-blur px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-md border border-gh-green/40 bg-gh-green/10">
            <Terminal className="h-3.5 w-3.5 text-gh-green" strokeWidth={1.8} />
          </div>
          <span className="font-mono text-sm font-bold tracking-wider">
            {t('brand')}
          </span>
        </div>

        <div className="flex items-center gap-3">
          {/* Compact progress pill with bar */}
          <div className="hidden sm:flex items-center gap-2.5 rounded-md border border-border bg-canvas px-3 py-1">
            <div className="h-1.5 w-20 overflow-hidden rounded-full bg-elevated">
              <motion.div
                className="h-full bg-gh-green"
                initial={false}
                animate={{ width: `${progressPct}%` }}
                transition={{ duration: 0.4, ease: 'easeOut' }}
              />
            </div>
            <span className="font-mono text-xs text-text-secondary">
              {completedCount}/{totalCount}
            </span>
          </div>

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

      {/* Main content with subtle engineering dot-grid background */}
      <main
        className="flex-1 px-4 py-10 sm:px-6"
        style={{
          backgroundImage:
            'radial-gradient(rgba(48, 54, 61, 0.55) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      >
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-10 lg:flex-row lg:items-start lg:gap-12">
          {/* Left: Winding game path */}
          <div className="flex flex-1 flex-col items-center">
            <div className="mb-6 text-center">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-text-primary">
                {t('levelMap.title')}
              </h1>
            </div>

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
                {/* Base thick track shadow */}
                {segments.map((seg) => (
                  <path
                    key={`base-${seg.id}`}
                    d={seg.path}
                    fill="none"
                    stroke="#21262d"
                    strokeWidth={10}
                    strokeLinecap="round"
                  />
                ))}

                {/* Dashed center track */}
                {segments.map((seg) => (
                  <path
                    key={`track-${seg.id}`}
                    d={seg.path}
                    fill="none"
                    stroke={seg.dashed ? '#30363d' : '#3d444d'}
                    strokeWidth={3}
                    strokeLinecap="round"
                    strokeDasharray="6 9"
                  />
                ))}

                {/* Completed progress fill */}
                {segments
                  .filter((seg) => seg.completed)
                  .map((seg) => (
                    <motion.path
                      key={`fill-${seg.id}`}
                      d={seg.path}
                      fill="none"
                      stroke="#3fb950"
                      strokeWidth={4}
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
                  ? 'bg-gh-green/15 border-gh-green text-gh-green border-b-[5px] border-b-[#1f6f31]'
                  : isCurrent
                  ? 'bg-gh-blue/20 border-gh-blue text-gh-blue border-b-[5px] border-b-[#1f569c]'
                  : isUnlocked
                  ? 'bg-elevated border-text-muted text-text-primary border-b-[5px] border-b-[#0d1117]'
                  : 'bg-surface border-border text-text-muted border-b-[5px] border-b-[#161b22] opacity-75';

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
                      initial={{ opacity: 0, scale: 0.7, y: 12 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      transition={{
                        delay: idx * 0.08,
                        type: 'spring',
                        stiffness: 360,
                        damping: 26,
                      }}
                      className="relative"
                    >
                      {/* Floating beacon label on active node */}
                      {isCurrent && (
                        <div className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2">
                          <motion.div
                            animate={{ y: [0, -4, 0] }}
                            transition={{
                              duration: 2,
                              repeat: Infinity,
                              ease: 'easeInOut',
                            }}
                            className="whitespace-nowrap rounded-md border border-gh-blue/60 bg-surface px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-gh-blue"
                          >
                            {t('levelMap.start')}
                          </motion.div>
                        </div>
                      )}

                      {/* Pulsing ring around current active node */}
                      {isCurrent && (
                        <motion.div
                          animate={{ scale: [1, 1.38], opacity: [0.5, 0] }}
                          transition={{
                            duration: 1.8,
                            repeat: Infinity,
                            ease: 'easeOut',
                          }}
                          className="pointer-events-none absolute inset-0 rounded-full border-2 border-gh-blue"
                        />
                      )}

                      {/* Selection ring */}
                      {isSelected && (
                        <motion.div
                          layoutId="selected-level-ring"
                          transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                          className="pointer-events-none absolute -inset-2 rounded-full border border-dashed border-text-secondary/70"
                        />
                      )}

                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.07 }}
                        whileTap={{ scale: 0.94, y: 2 }}
                        onClick={() => setSelectedId(level.id)}
                        onDoubleClick={() => isUnlocked && openLevel(level.id)}
                        className={`relative flex h-[72px] w-[72px] flex-col items-center justify-center rounded-full border-2 transition-colors ${nodeStyle}`}
                      >
                        <Icon className="h-6 w-6" strokeWidth={1.8} />
                        <span className="mt-0.5 font-mono text-[10px] font-bold tracking-wider">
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
                <div className="relative flex h-12 w-12 items-center justify-center rounded-full border border-dashed border-border bg-surface/80 text-text-muted">
                  <Flag className="h-4 w-4" strokeWidth={1.5} />
                </div>
                <span className="absolute left-1/2 top-full mt-1.5 -translate-x-1/2 whitespace-nowrap font-mono text-[10px] uppercase tracking-widest text-text-muted">
                  {t('levelMap.soon')}
                </span>
              </div>
            </div>
          </div>

          {/* Right: Sticky Level Inspector Panel */}
          <aside className="w-full lg:sticky lg:top-24 lg:w-[340px] lg:shrink-0">
            <AnimatePresence mode="wait">
              <motion.div
                key={selectedLevel.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden rounded-md border border-border bg-surface"
              >
                {/* Top accent bar */}
                <div
                  className={`h-1 w-full ${
                    selCompleted
                      ? 'bg-gh-green'
                      : selUnlocked
                      ? 'bg-gh-blue'
                      : 'bg-border'
                  }`}
                />

                <div className="p-6">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold uppercase tracking-wider text-text-muted">
                        {t('levelMap.levelLabel')} {selNum}
                      </span>
                      <span
                        className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${
                          selCompleted
                            ? 'border-gh-green/40 bg-gh-green/10 text-gh-green'
                            : selUnlocked
                            ? 'border-gh-blue/40 bg-gh-blue/10 text-gh-blue'
                            : 'border-border bg-canvas text-text-muted'
                        }`}
                      >
                        {selCompleted
                          ? t('levelMap.completed')
                          : selUnlocked
                          ? t('levelMap.current')
                          : t('levelMap.locked')}
                      </span>
                    </div>

                    <SelectedIcon
                      className={`h-5 w-5 ${
                        selCompleted
                          ? 'text-gh-green'
                          : selUnlocked
                          ? 'text-gh-blue'
                          : 'text-text-muted'
                      }`}
                      strokeWidth={1.6}
                    />
                  </div>

                  <h2 className="mt-3 text-xl font-bold tracking-tight text-text-primary">
                    {selTitle}
                  </h2>

                  <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                    {selDesc}
                  </p>

                  {/* Feature badge */}
                  <div className="mt-4 flex flex-wrap gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-canvas px-2.5 py-1 font-mono text-[11px] text-text-secondary">
                      {selectedLevel.features.allowFileEditing ? (
                        <>
                          <FileCode className="h-3.5 w-3.5 text-gh-amber" strokeWidth={1.5} />
                          {t('levelMap.fileEditingEnabled')}
                        </>
                      ) : (
                        <>
                          <Terminal className="h-3.5 w-3.5 text-gh-green" strokeWidth={1.5} />
                          {t('levelMap.terminalOnly')}
                        </>
                      )}
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={!selUnlocked}
                    onClick={() => openLevel(selectedLevel.id)}
                    className={`mt-6 flex w-full items-center justify-center gap-2 rounded-md border-b-[3px] px-4 py-2.5 text-sm font-semibold transition-all active:translate-y-[1px] disabled:cursor-not-allowed disabled:opacity-45 ${
                      selCompleted
                        ? 'border-border bg-elevated text-text-primary hover:bg-elevated/80'
                        : selUnlocked
                        ? 'border-[#1a6227] bg-gh-green-btn text-white hover:brightness-110'
                        : 'border-border bg-canvas text-text-muted'
                    }`}
                  >
                    <Play className="h-4 w-4" strokeWidth={2} />
                    {selCompleted ? t('levelMap.replay') : t('levelMap.start')}
                  </button>
                </div>
              </motion.div>
            </AnimatePresence>

            {completedLevelIds.length > 0 && (
              <div className="mt-4 flex justify-end">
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
          </aside>
        </div>
      </main>
    </div>
  );
};
