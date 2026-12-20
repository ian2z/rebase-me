import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useGameStore } from '../../store/useGameStore';

export const Terminal: React.FC = () => {
  const { t } = useTranslation();
  const repoState = useGameStore((s) => s.repoState);
  const terminalLog = useGameStore((s) => s.terminalLog);
  const commandHistory = useGameStore((s) => s.commandHistory);
  const lastErrorTick = useGameStore((s) => s.lastErrorTick);
  const runCommand = useGameStore((s) => s.runCommand);

  const [input, setInput] = useState('');
  const [historyIndex, setHistoryIndex] = useState<number | null>(null);
  const [shaking, setShaking] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const branchLabel = repoState
    ? repoState.head.type === 'branch'
      ? repoState.head.ref
      : repoState.head.commitId.slice(0, 7)
    : 'main';

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [terminalLog]);

  useEffect(() => {
    if (lastErrorTick === 0) return;
    setShaking(true);
    const id = window.setTimeout(() => setShaking(false), 320);
    return () => window.clearTimeout(id);
  }, [lastErrorTick]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runCommand(input);
    setInput('');
    setHistoryIndex(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (commandHistory.length === 0) return;
      const nextIdx =
        historyIndex === null
          ? commandHistory.length - 1
          : Math.max(0, historyIndex - 1);
      setHistoryIndex(nextIdx);
      setInput(commandHistory[nextIdx]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIndex === null) return;
      if (historyIndex >= commandHistory.length - 1) {
        setHistoryIndex(null);
        setInput('');
      } else {
        const nextIdx = historyIndex + 1;
        setHistoryIndex(nextIdx);
        setInput(commandHistory[nextIdx]);
      }
    }
  };

  return (
    <motion.div
      animate={shaking ? { x: [0, -5, 5, -3, 3, 0] } : { x: 0 }}
      transition={{ duration: 0.28 }}
      onClick={() => inputRef.current?.focus()}
      className="flex h-full flex-col bg-surface font-mono text-[13px] leading-relaxed"
    >
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-1.5">
        {terminalLog.map((entry) => (
          <motion.div
            key={entry.id}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18 }}
            className="whitespace-pre-wrap break-words"
          >
            {entry.kind === 'command' && (
              <div>
                <span className="text-gh-green">user@rebase-me</span>
                <span className="text-text-secondary">:</span>
                <span className="text-gh-blue">~/repo</span>{' '}
                <span className="text-gh-purple">({entry.branch})</span>
                <span className="text-text-secondary">$ </span>
                <span className="text-text-primary">{entry.text}</span>
              </div>
            )}
            {entry.kind === 'stdout' && (
              <div className="text-text-secondary">{entry.text}</div>
            )}
            {entry.kind === 'stderr' && (
              <div className="text-gh-red">{entry.text}</div>
            )}
            {entry.kind === 'info' && (
              <div className="text-gh-amber/90">{entry.text}</div>
            )}
          </motion.div>
        ))}
        <div ref={bottomRef} />
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex shrink-0 items-center gap-2 border-t border-border bg-canvas px-4 py-2.5"
      >
        <div className="flex shrink-0 items-center text-xs sm:text-[13px]">
          <span className="hidden sm:inline text-gh-green">user@rebase-me</span>
          <span className="hidden sm:inline text-text-secondary">:</span>
          <span className="text-gh-blue">~/repo</span>
          <span className="ml-1 text-gh-purple">({branchLabel})</span>
          <span className="ml-0.5 text-text-secondary">$</span>
        </div>
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={t('workspace.terminalPlaceholder')}
          spellCheck={false}
          autoComplete="off"
          autoFocus
          className="flex-1 min-w-0 bg-transparent font-mono text-[13px] text-text-primary placeholder:text-text-muted focus:outline-none"
        />
      </form>
    </motion.div>
  );
};
