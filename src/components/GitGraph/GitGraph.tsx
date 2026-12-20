import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FileCode, GitBranch, GitMerge } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  computeGraphLayout,
  getAncestors,
  LANE_WIDTH,
  PADDING_LEFT,
  PADDING_TOP,
  ROW_HEIGHT,
} from '../../core';
import type { RepoState } from '../../core/types';

interface GitGraphProps {
  repoState: RepoState;
  celebrate?: boolean;
}

const SPRING = { type: 'spring' as const, stiffness: 380, damping: 28 };

export const GitGraph: React.FC<GitGraphProps> = ({
  repoState,
  celebrate = false,
}) => {
  const { t } = useTranslation();
  const layout = useMemo(() => computeGraphLayout(repoState), [repoState]);

  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const focusedId = hoveredId ?? selectedId;

  const highlightedSet = useMemo(() => {
    if (!focusedId || !repoState.commits[focusedId]) return null;
    return getAncestors(repoState.commits, focusedId);
  }, [focusedId, repoState.commits]);

  const activeCommit = focusedId ? repoState.commits[focusedId] : null;

  const svgWidth = Math.max(layout.width, 116);
  const svgHeight = Math.max(layout.height, 220);

  // Collect branch names grouped per lane for subtle lane legend
  const laneBadges = useMemo(() => {
    const map = new Map<number, { color: string; names: string[] }>();
    for (const node of layout.nodes) {
      if (node.branches.length === 0) continue;
      const existing = map.get(node.lane) ?? { color: node.color, names: [] };
      for (const br of node.branches) {
        if (!existing.names.includes(br)) existing.names.push(br);
      }
      map.set(node.lane, existing);
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [layout.nodes]);

  const laneIndices = useMemo(() => {
    return Array.from({ length: layout.laneCount }, (_, i) => i);
  }, [layout.laneCount]);

  return (
    <div className="flex h-full flex-col bg-canvas">
      {/* Top Graph Header */}
      <div className="flex min-h-10 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border bg-surface px-4 py-1.5">
        <div className="flex items-center gap-2">
          <GitBranch className="h-3.5 w-3.5 text-text-secondary" strokeWidth={1.5} />
          <span className="font-mono text-xs uppercase tracking-wider text-text-secondary">
            {t('workspace.graphTitle')}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
          {laneBadges.map(([lane, info]) => (
            <span
              key={lane}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-canvas px-2 py-0.5 text-text-secondary"
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: info.color }}
              />
              {info.names.join(', ')}
            </span>
          ))}
          {repoState.pendingOperation && (
            <motion.span
              animate={{ opacity: [1, 0.55, 1] }}
              transition={{ duration: 1.4, repeat: Infinity }}
              className="rounded-md border border-gh-amber/60 bg-gh-amber/15 px-2 py-0.5 text-gh-amber"
            >
              {repoState.pendingOperation.type === 'merge'
                ? t('workspace.pendingMerge')
                : t('workspace.pendingRebase')}
            </motion.span>
          )}
        </div>
      </div>

      {/* Main Graph Canvas with subtle dot grid — centered */}
      <div
        className="relative flex flex-1 overflow-auto p-6"
        style={{
          backgroundImage:
            'radial-gradient(rgba(48, 54, 61, 0.42) 1px, transparent 1px)',
          backgroundSize: '20px 20px',
        }}
      >
        <div
          className="relative m-auto flex shrink-0 items-start"
          style={{
            minHeight: `${svgHeight}px`,
            width: `${svgWidth + 360}px`,
          }}
        >
          {/* SVG lanes, guide rails, edges & commit nodes */}
          <svg
            width={svgWidth}
            height={svgHeight}
            className="shrink-0 overflow-visible"
          >
            {/* Subtle vertical guide rails for active lanes */}
            {laneIndices.map((lane) => {
              const x = PADDING_LEFT + lane * LANE_WIDTH;
              return (
                <line
                  key={`rail-${lane}`}
                  x1={x}
                  y1={12}
                  x2={x}
                  y2={svgHeight - 12}
                  stroke="#21262d"
                  strokeWidth={1}
                  strokeDasharray="4 6"
                />
              );
            })}

            {/* Edges */}
            <AnimatePresence initial={false}>
              {layout.edges.map((edge) => {
                const fromNode = layout.nodes.find((n) => n.id === edge.fromId);
                const isMergeEdge = Boolean(fromNode?.isMerge);
                const dimmed =
                  highlightedSet !== null &&
                  (!highlightedSet.has(edge.fromId) ||
                    !highlightedSet.has(edge.toId));

                return (
                  <g key={edge.id}>
                    {/* Base animated edge */}
                    <motion.path
                      d={edge.path}
                      fill="none"
                      stroke={celebrate ? '#3fb950' : edge.color}
                      strokeWidth={isMergeEdge ? 2.5 : 2}
                      strokeLinecap="round"
                      pathLength={1}
                      strokeDasharray={1}
                      initial={{ strokeDashoffset: 1, opacity: 0 }}
                      animate={{
                        strokeDashoffset: 0,
                        opacity: dimmed ? 0.18 : 0.92,
                      }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.42, ease: 'easeOut' }}
                    />

                    {/* Special glowing energy flow pulse along merge edges */}
                    {isMergeEdge && !dimmed && (
                      <motion.path
                        d={edge.path}
                        fill="none"
                        stroke={celebrate ? '#3fb950' : '#e6edf3'}
                        strokeWidth={3}
                        strokeLinecap="round"
                        pathLength={1}
                        strokeDasharray="0.16 0.84"
                        initial={{ strokeDashoffset: 1, opacity: 0.95 }}
                        animate={{ strokeDashoffset: -1, opacity: [0, 1, 0] }}
                        transition={{
                          duration: 1.15,
                          ease: 'easeInOut',
                          repeat: celebrate ? Infinity : 1,
                          repeatDelay: 0.35,
                        }}
                      />
                    )}
                  </g>
                );
              })}
            </AnimatePresence>

            {/* Commit Nodes */}
            <AnimatePresence initial={false}>
              {layout.nodes.map((node, idx) => {
                const dimmed =
                  highlightedSet !== null && !highlightedSet.has(node.id);
                const nodeColor = celebrate ? '#3fb950' : node.color;

                return (
                  <motion.g
                    key={node.id}
                    initial={{ scale: 0.25, opacity: 0 }}
                    animate={{
                      scale: dimmed ? 0.88 : 1,
                      opacity: dimmed ? 0.28 : 1,
                    }}
                    exit={{ scale: 0.25, opacity: 0 }}
                    transition={SPRING}
                    style={{
                      transformOrigin: `${node.x}px ${node.y}px`,
                      cursor: 'pointer',
                    }}
                    onMouseEnter={() => setHoveredId(node.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onClick={() =>
                      setSelectedId((prev) =>
                        prev === node.id ? null : node.id
                      )
                    }
                  >
                    {/* One-shot arrival shockwave ring (stronger on merge commits!) */}
                    <motion.circle
                      cx={node.x}
                      cy={node.y}
                      r={node.isMerge ? 8 : 6}
                      fill="none"
                      stroke={nodeColor}
                      strokeWidth={node.isMerge ? 2.5 : 1.5}
                      initial={{ scale: 1, opacity: 0.85 }}
                      animate={{
                        scale: node.isMerge ? 2.8 : 2.1,
                        opacity: 0,
                      }}
                      transition={{
                        duration: node.isMerge ? 0.75 : 0.5,
                        ease: 'easeOut',
                      }}
                      style={{ transformOrigin: `${node.x}px ${node.y}px` }}
                    />

                    {/* Celebration wave pulse on level completion */}
                    {celebrate && (
                      <motion.circle
                        cx={node.x}
                        cy={node.y}
                        r={8}
                        fill="none"
                        stroke="#3fb950"
                        strokeWidth={2}
                        initial={{ scale: 1, opacity: 0.8 }}
                        animate={{ scale: 2.6, opacity: 0 }}
                        transition={{
                          delay: idx * 0.1,
                          duration: 0.9,
                          repeat: Infinity,
                          repeatDelay: 0.8,
                          ease: 'easeOut',
                        }}
                        style={{ transformOrigin: `${node.x}px ${node.y}px` }}
                      />
                    )}

                    {/* Persistent soft glow halo on HEAD */}
                    {node.isHead && (
                      <motion.circle
                        cx={node.x}
                        cy={node.y}
                        r={12}
                        fill={
                          node.isDetachedHead
                            ? '#d29922'
                            : celebrate
                            ? '#3fb950'
                            : node.color
                        }
                        animate={{ opacity: [0.16, 0.34, 0.16] }}
                        transition={{ duration: 2.2, repeat: Infinity }}
                      />
                    )}

                    {/* Merge commit double diamond/ring vs standard commit circle */}
                    {node.isMerge ? (
                      <>
                        <circle
                          cx={node.x}
                          cy={node.y}
                          r={9.5}
                          fill="#0d1117"
                          stroke={nodeColor}
                          strokeWidth={2.5}
                        />
                        <circle
                          cx={node.x}
                          cy={node.y}
                          r={4}
                          fill={nodeColor}
                        />
                      </>
                    ) : (
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={6.5}
                        fill={node.isHead ? nodeColor : '#0d1117'}
                        stroke={nodeColor}
                        strokeWidth={2.5}
                      />
                    )}
                  </motion.g>
                );
              })}
            </AnimatePresence>
          </svg>

          {/* Commit metadata rows aligned with SVG y positions */}
          <div className="relative w-[360px] shrink-0">
            {layout.nodes.map((node) => {
              const dimmed =
                highlightedSet !== null && !highlightedSet.has(node.id);
              const isSelected = selectedId === node.id;

              return (
                <motion.div
                  key={node.id}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{
                    opacity: dimmed ? 0.3 : 1,
                    x: 0,
                  }}
                  transition={{ duration: 0.24 }}
                  onMouseEnter={() => setHoveredId(node.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={() =>
                    setSelectedId((prev) => (prev === node.id ? null : node.id))
                  }
                  className={`absolute left-0 right-1 flex cursor-pointer items-center gap-3 rounded-md border px-3 transition-colors ${
                    isSelected
                      ? 'border-gh-blue/50 bg-elevated/80'
                      : node.isMerge
                      ? 'border-border bg-surface/90 hover:border-text-muted'
                      : 'border-transparent hover:border-border/60 hover:bg-surface/60'
                  }`}
                  style={{
                    top: `${node.y - (ROW_HEIGHT - 10) / 2}px`,
                    height: `${ROW_HEIGHT - 10}px`,
                    marginTop: layout.nodes.length === 0 ? PADDING_TOP : 0,
                  }}
                >
                  <span className="shrink-0 rounded bg-canvas px-1.5 py-0.5 font-mono text-[11px] text-text-muted border border-border-muted">
                    {node.shortId}
                  </span>

                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {node.isMerge && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded border border-gh-purple/50 bg-gh-purple/15 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-gh-purple">
                          <GitMerge className="h-2.5 w-2.5" strokeWidth={2} />
                          {t('workspace.mergeBadge')}
                        </span>
                      )}
                      <span className="truncate text-sm font-medium text-text-primary">
                        {node.message}
                      </span>
                    </div>

                    {(node.branches.length > 0 || node.isHead) && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {node.isHead && (
                          <motion.span
                            layoutId="head-badge"
                            transition={SPRING}
                            className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${
                              node.isDetachedHead
                                ? 'border-gh-amber/70 bg-gh-amber/15 text-gh-amber'
                                : celebrate
                                ? 'border-gh-green/70 bg-gh-green/20 text-gh-green'
                                : 'border-gh-blue/70 bg-gh-blue/15 text-gh-blue'
                            }`}
                          >
                            {node.isDetachedHead
                              ? t('workspace.detachedHead')
                              : 'HEAD'}
                          </motion.span>
                        )}
                        {node.branches.map((br) => {
                          const isMain = br === 'main' || br === 'master';
                          const isFeat = br.startsWith('feat/');
                          const isFix =
                            br.startsWith('fix/') || br.startsWith('hotfix/');
                          const isDev = br === 'develop';
                          const tone = isMain
                            ? 'border-gh-blue/40 bg-gh-blue/10 text-gh-blue'
                            : isFeat
                            ? 'border-gh-green/40 bg-gh-green/10 text-gh-green'
                            : isFix
                            ? 'border-gh-amber/40 bg-gh-amber/10 text-gh-amber'
                            : isDev
                            ? 'border-gh-purple/40 bg-gh-purple/10 text-gh-purple'
                            : 'border-gh-pink/40 bg-gh-pink/10 text-gh-pink';

                          return (
                            <span
                              key={br}
                              className={`inline-flex items-center rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-medium ${tone}`}
                            >
                              {br}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Commit Inspector Bar */}
      <div className="flex min-h-10 shrink-0 items-center justify-between gap-3 border-t border-border bg-surface px-4 py-1.5 font-mono text-[11px]">
        {activeCommit ? (
          <>
            <div className="flex flex-wrap items-center gap-3 min-w-0">
              <span className="text-gh-blue font-semibold">
                {activeCommit.id.slice(0, 7)}
              </span>
              <span className="text-text-muted">
                {t('workspace.parentsLabel')}:{' '}
                <span className="text-text-secondary">
                  {activeCommit.parents.length > 0
                    ? activeCommit.parents.map((p) => p.slice(0, 7)).join(' + ')
                    : t('workspace.rootCommit')}
                </span>
              </span>
              <span className="inline-flex items-center gap-1 text-text-muted">
                <FileCode className="h-3 w-3" strokeWidth={1.5} />
                {Object.keys(activeCommit.tree).sort().join(', ')}
              </span>
            </div>
          </>
        ) : (
          <span className="text-text-muted">{t('workspace.clickToInspect')}</span>
        )}
      </div>
    </div>
  );
};
