import React, { useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { GitBranch, GitMerge } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { computeGraphLayout, ROW_HEIGHT, PADDING_TOP } from '../../core';
import type { RepoState } from '../../core/types';

interface GitGraphProps {
  repoState: RepoState;
}

const SPRING = { type: 'spring' as const, stiffness: 380, damping: 30 };

export const GitGraph: React.FC<GitGraphProps> = ({ repoState }) => {
  const { t } = useTranslation();
  const layout = useMemo(() => computeGraphLayout(repoState), [repoState]);

  const svgWidth = Math.max(layout.width, 108);

  return (
    <div className="flex h-full flex-col bg-canvas">
      <div className="flex h-10 shrink-0 items-center justify-between border-b border-border px-4">
        <div className="flex items-center gap-2">
          <GitBranch className="h-3.5 w-3.5 text-text-secondary" strokeWidth={1.5} />
          <span className="font-mono text-xs uppercase tracking-wider text-text-secondary">
            {t('workspace.graphTitle')}
          </span>
        </div>
        <div className="flex items-center gap-3 font-mono text-xs text-text-muted">
          <span>{layout.nodes.length} commits</span>
          {repoState.pendingOperation && (
            <span className="rounded-md border border-gh-amber/50 bg-gh-amber/10 px-2 py-0.5 text-gh-amber">
              {repoState.pendingOperation.type === 'merge'
                ? t('workspace.pendingMerge')
                : t('workspace.pendingRebase')}
            </span>
          )}
        </div>
      </div>

      <div className="relative flex-1 overflow-auto p-2">
        <div
          className="relative flex min-w-full"
          style={{ minHeight: `${Math.max(layout.height, 160)}px` }}
        >
          {/* SVG lanes & edges */}
          <svg
            width={svgWidth}
            height={Math.max(layout.height, 160)}
            className="shrink-0 overflow-visible"
          >
            <AnimatePresence initial={false}>
              {layout.edges.map((edge) => (
                <motion.path
                  key={edge.id}
                  d={edge.path}
                  fill="none"
                  stroke={edge.color}
                  strokeWidth={2}
                  strokeLinecap="round"
                  pathLength={1}
                  strokeDasharray={1}
                  initial={{ strokeDashoffset: 1, opacity: 0 }}
                  animate={{ strokeDashoffset: 0, opacity: 0.9 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.28, ease: 'easeOut' }}
                />
              ))}
            </AnimatePresence>

            <AnimatePresence initial={false}>
              {layout.nodes.map((node) => (
                <motion.g
                  key={node.id}
                  initial={{ scale: 0.4, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.4, opacity: 0 }}
                  transition={SPRING}
                  style={{ transformOrigin: `${node.x}px ${node.y}px` }}
                >
                  {node.isHead && (
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={10}
                      fill={node.isDetachedHead ? '#d29922' : node.color}
                      opacity={0.22}
                    />
                  )}
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={node.isMerge ? 6.5 : 5.5}
                    fill={node.isMerge ? '#0d1117' : node.color}
                    stroke={node.color}
                    strokeWidth={node.isMerge ? 2.5 : 2}
                  />
                </motion.g>
              ))}
            </AnimatePresence>
          </svg>

          {/* Commit metadata rows aligned with SVG y positions */}
          <div className="relative flex-1 min-w-0">
            {layout.nodes.map((node) => (
              <motion.div
                key={node.id}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22 }}
                className="absolute left-0 right-2 flex items-center gap-2.5 border-b border-border-muted px-2"
                style={{
                  top: `${node.y - ROW_HEIGHT / 2}px`,
                  height: `${ROW_HEIGHT}px`,
                  marginTop: layout.nodes.length === 0 ? PADDING_TOP : 0,
                }}
              >
                <span className="shrink-0 font-mono text-xs text-text-muted">
                  {node.shortId}
                </span>

                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {node.isMerge && (
                      <GitMerge
                        className="h-3.5 w-3.5 shrink-0 text-text-secondary"
                        strokeWidth={1.5}
                      />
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
                          className={`inline-flex items-center rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${
                            node.isDetachedHead
                              ? 'border-gh-amber/60 bg-gh-amber/15 text-gh-amber'
                              : 'border-gh-blue/60 bg-gh-blue/15 text-gh-blue'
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
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
