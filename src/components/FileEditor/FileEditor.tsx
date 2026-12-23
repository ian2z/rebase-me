import React, { useEffect, useState } from 'react';
import { FileCode, Save } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useGameStore } from '../../store/useGameStore';
import { getHeadTree } from '../../core';

export const FileEditor: React.FC = () => {
  const { t } = useTranslation();
  const repoState = useGameStore((s) => s.repoState);
  const saveFile = useGameStore((s) => s.saveFile);

  const files = repoState ? Object.keys(repoState.workingTree).sort() : [];
  const [selectedFile, setSelectedFile] = useState<string>(files[0] ?? '');
  const [draft, setDraft] = useState<string>('');

  useEffect(() => {
    if (!repoState) return;
    if (!selectedFile || repoState.workingTree[selectedFile] === undefined) {
      const next = Object.keys(repoState.workingTree).sort()[0] ?? '';
      setSelectedFile(next);
      setDraft(next ? repoState.workingTree[next] : '');
      return;
    }
    setDraft(repoState.workingTree[selectedFile]);
  }, [selectedFile, repoState]);

  if (!repoState || files.length === 0) {
    return (
      <div className="flex h-full items-center justify-center bg-surface text-sm text-text-muted">
        {t('files.empty')}
      </div>
    );
  }

  const headTree = getHeadTree(repoState);

  const handleSave = () => {
    if (!selectedFile) return;
    saveFile(selectedFile, draft);
  };

  return (
    <div className="flex h-full flex-col lg:flex-row bg-surface">
      <div className="flex shrink-0 flex-row overflow-x-auto border-b border-border lg:w-44 lg:flex-col lg:overflow-x-visible lg:overflow-y-auto lg:border-b-0 lg:border-r">
        {files.map((file) => {
          const isSelected = file === selectedFile;
          const isConflict = Boolean(repoState.conflicts[file]);
          const isStaged =
            repoState.staged[file] !== undefined &&
            repoState.staged[file] !== headTree[file];
          const isModified =
            repoState.workingTree[file] !== headTree[file] && !isStaged;

          return (
            <button
              key={file}
              type="button"
              onClick={() => setSelectedFile(file)}
              className={`flex shrink-0 lg:w-full items-center gap-2 border-r lg:border-r-0 lg:border-b border-border-muted px-3 py-2.5 lg:py-2 text-left font-mono text-xs transition-colors ${
                isSelected
                  ? 'bg-elevated text-text-primary'
                  : 'text-text-secondary hover:bg-elevated/60'
              }`}
            >
              <FileCode className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
              <span className="truncate lg:flex-1">{file}</span>
              {isConflict && (
                <span className="h-2 w-2 rounded-full bg-gh-red" title={t('files.conflict')} />
              )}
              {!isConflict && isStaged && (
                <span className="h-2 w-2 rounded-full bg-gh-green" title={t('files.staged')} />
              )}
              {!isConflict && isModified && (
                <span className="h-2 w-2 rounded-full bg-gh-amber" title={t('files.modified')} />
              )}
            </button>
          );
        })}
      </div>

      <div className="flex flex-1 flex-col min-w-0">
        <div className="flex h-10 shrink-0 items-center justify-between border-b border-border px-3">
          <span className="truncate font-mono text-xs text-text-secondary">
            {selectedFile}
          </span>
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-sm bg-gh-green-btn px-3 py-1 font-mono text-xs font-medium text-white transition-all hover:brightness-110"
          >
            <Save className="h-3.5 w-3.5" strokeWidth={1.5} />
            {t('files.save')}
          </button>
        </div>
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          spellCheck={false}
          autoCapitalize="none"
          autoCorrect="off"
          className="flex-1 w-full resize-none bg-canvas p-4 font-mono text-base sm:text-[13px] leading-relaxed text-text-primary focus:outline-none"
        />
      </div>
    </div>
  );
};
