import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useGameStore } from '../../store/useGameStore';
import { formatConflictMarkers, hasConflictMarkers } from '../../core';

export const ConflictResolver: React.FC = () => {
  const { t } = useTranslation();
  const repoState = useGameStore((s) => s.repoState);
  const resolveConflict = useGameStore((s) => s.resolveConflict);

  const conflictFiles = repoState ? Object.keys(repoState.conflicts).sort() : [];
  const activeFile = conflictFiles[0] ?? null;
  const entry = activeFile && repoState ? repoState.conflicts[activeFile] : null;
  const incomingRef = repoState?.pendingOperation?.sourceRef ?? 'incoming';

  const [content, setContent] = useState('');

  useEffect(() => {
    if (!entry) return;
    setContent(formatConflictMarkers(entry.ours, entry.theirs, incomingRef));
  }, [activeFile, entry, incomingRef]);

  const markersPresent = hasConflictMarkers(content);

  const handleAcceptCurrent = () => {
    if (!entry) return;
    setContent(entry.ours.replace(/\n$/, ''));
  };

  const handleAcceptIncoming = () => {
    if (!entry) return;
    setContent(entry.theirs.replace(/\n$/, ''));
  };

  const handleAcceptBoth = () => {
    if (!entry) return;
    const ours = entry.ours.replace(/\n$/, '');
    const theirs = entry.theirs.replace(/\n$/, '');
    setContent(`${ours}\n${theirs}`);
  };

  const handleConfirm = () => {
    if (!activeFile || markersPresent) return;
    resolveConflict(activeFile, content.endsWith('\n') ? content : `${content}\n`);
  };

  return (
    <AnimatePresence>
      {activeFile && entry && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2.5 sm:p-4"
        >
          <motion.div
            initial={{ scale: 0.96, opacity: 0, y: 8 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.96, opacity: 0, y: 8 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-y-auto rounded-sm border border-border bg-surface"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-2 border-b border-border px-4 py-3 sm:px-5 sm:py-4">
              <div className="flex items-start gap-3">
                <AlertTriangle
                  className="mt-0.5 h-5 w-5 shrink-0 text-gh-red"
                  strokeWidth={1.5}
                />
                <div>
                  <h2 className="text-base font-semibold tracking-tight text-text-primary">
                    {t('conflict.title')}
                  </h2>
                  <p className="mt-0.5 text-xs text-text-secondary">
                    {t('conflict.subtitle')}
                  </p>
                </div>
              </div>
              <span className="rounded-md border border-gh-red/40 bg-gh-red/10 px-2 py-0.5 font-mono text-xs text-gh-red">
                {activeFile}
              </span>
            </div>

            {/* Quick action buttons */}
            <div className="flex flex-wrap items-center gap-2 border-b border-border bg-canvas px-4 py-2.5 sm:px-5 sm:py-3">
              <button
                type="button"
                onClick={handleAcceptCurrent}
                className="rounded-sm border border-gh-blue/50 bg-gh-blue/10 px-3 py-1.5 font-mono text-xs font-medium text-gh-blue hover:bg-gh-blue/20 transition-colors"
              >
                {t('conflict.acceptCurrent')}
              </button>
              <button
                type="button"
                onClick={handleAcceptIncoming}
                className="rounded-sm border border-gh-green/50 bg-gh-green/10 px-3 py-1.5 font-mono text-xs font-medium text-gh-green hover:bg-gh-green/20 transition-colors"
              >
                {t('conflict.acceptIncoming')}
              </button>
              <button
                type="button"
                onClick={handleAcceptBoth}
                className="rounded-sm border border-border bg-elevated px-3 py-1.5 font-mono text-xs font-medium text-text-primary hover:border-text-muted transition-colors"
              >
                {t('conflict.acceptBoth')}
              </button>
            </div>

            {/* Editable textarea */}
            <div className="p-4 sm:p-5">
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={8}
                spellCheck={false}
                autoCapitalize="none"
                autoCorrect="off"
                className="w-full rounded-sm border border-border bg-canvas p-3.5 font-mono text-base sm:text-[13px] leading-relaxed text-text-primary focus:border-gh-blue focus:outline-none"
              />
              {markersPresent && (
                <p className="mt-2 font-mono text-xs text-gh-amber">
                  {t('conflict.markersWarning')}
                </p>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end border-t border-border px-4 py-3 sm:px-5 sm:py-3.5">
              <button
                type="button"
                disabled={markersPresent}
                onClick={handleConfirm}
                className="inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-sm bg-gh-green-btn px-4 py-2.5 sm:py-2 text-xs font-semibold text-white transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Check className="h-3.5 w-3.5" strokeWidth={2} />
                {t('conflict.confirm')}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
