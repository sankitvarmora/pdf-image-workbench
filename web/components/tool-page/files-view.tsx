'use client';

import { ArrowDownAZ, CircleX, Plus, X } from 'lucide-react';
import { useEffect, useRef, type DragEvent, type ReactNode } from 'react';
import { FileGrid, type ToolFile } from '@/components/tool-page/file-grid';
import { Button } from '@/components/ui/button';
import type { FileProblem } from '@/lib/accept-files';
import { countFiles, countPages } from '@/lib/format';
import { useLanguage } from '@/lib/i18n/use-language';

/** The "files added" state: thumbnails on the left, the options panel on the right. */
export function FilesView({
  files,
  accept,
  maxFiles,
  fileNoun,
  reorderable,
  problem,
  onDismissProblem,
  onAdd,
  onRemove,
  onReorder,
  panel,
}: {
  files: readonly ToolFile[];
  accept: string;
  maxFiles: number;
  fileNoun: string;
  reorderable: boolean;
  problem?: FileProblem;
  onDismissProblem: () => void;
  onAdd: (files: File[]) => void;
  onRemove: (id: string) => void;
  onReorder: (files: ToolFile[]) => void;
  panel: ReactNode;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const { t } = useLanguage();
  const inputRef = useRef<HTMLInputElement>(null);
  const canAdd = files.length < maxFiles;
  const canSort = reorderable && files.length > 1;

  // The drop zone or progress card that had focus is gone.
  useEffect(() => headingRef.current?.focus(), []);

  const pageCounts = files.map((item) => item.pages);
  const allCounted = pageCounts.every((count) => count !== undefined);
  const totalPages = pageCounts.reduce<number>((total, count) => total + (count ?? 0), 0);

  function sortByName() {
    const compare = new Intl.Collator(undefined, { numeric: true }).compare;
    onReorder([...files].sort((a, b) => compare(a.file.name, b.file.name)));
  }

  const openPicker = () => inputRef.current?.click();

  const isFileDrag = (event: DragEvent) => event.dataTransfer.types.includes('Files');

  return (
    <div
      className="max-lg:space-y-6 lg:grid lg:grid-cols-[minmax(0,1fr)_21.25rem] lg:items-start lg:gap-8 lg:pb-20"
      onDragOver={(event) => {
        if (!isFileDrag(event)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = canAdd ? 'copy' : 'none';
      }}
      onDrop={(event) => {
        if (!isFileDrag(event)) return;
        event.preventDefault();
        onAdd(Array.from(event.dataTransfer.files));
      }}
    >
      <div>
        <div className="mb-4 flex items-center justify-between gap-2 md:mb-6">
          <div className="min-w-0">
            <h2 ref={headingRef} tabIndex={-1} className="text-h4 outline-none sm:text-h3">
              {t(countFiles(files.length))}
              {allCounted && `, ${t(countPages(totalPages))}`}
            </h2>
            {canSort && <p className="text-ink-muted">{t('Drag to change the order')}</p>}
          </div>
          <div className="flex flex-none gap-2">
            {canSort && (
              <Button variant="secondary" onClick={sortByName} className="max-md:px-3.5">
                <ArrowDownAZ aria-hidden="true" />
                <span className="max-md:sr-only">{t('Sort A to Z')}</span>
              </Button>
            )}
            {canAdd && (
              <Button variant="secondary" onClick={openPicker} className="px-3.5 md:hidden">
                <Plus aria-hidden="true" />
                <span aria-hidden="true">{t('Add')}</span>
                <span className="sr-only">{t(`Add more ${fileNoun}`)}</span>
              </Button>
            )}
          </div>
        </div>

        {problem && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-3 rounded-md border border-error bg-error-tint py-2 pr-2 pl-4"
          >
            <CircleX aria-hidden="true" className="mt-2.5 size-5 text-error" />
            <div className="min-w-0 flex-1 py-2 wrap-anywhere">
              <p className="font-semibold">{t(problem.title)}</p>
              <p className="text-label">{t(problem.message)}</p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label={t('Dismiss')}
              onClick={onDismissProblem}
            >
              <X aria-hidden="true" />
            </Button>
          </div>
        )}

        <FileGrid files={files} onRemove={onRemove} onReorder={canSort ? onReorder : undefined}>
          {canAdd && (
            <button
              type="button"
              onClick={openPicker}
              className="flex h-full min-h-70 w-full cursor-pointer flex-col items-center justify-center gap-3 rounded-md border-2 border-dashed border-control font-semibold text-primary transition-colors duration-120 hover:border-primary hover:bg-primary-wash max-md:hidden"
            >
              <Plus aria-hidden="true" className="size-7" />
              {t(`Add more ${fileNoun}`)}
            </button>
          )}
        </FileGrid>

        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple
          tabIndex={-1}
          aria-hidden="true"
          className="hidden"
          onChange={(event) => {
            onAdd(Array.from(event.target.files ?? []));
            event.target.value = '';
          }}
        />
      </div>
      {panel}
    </div>
  );
}
