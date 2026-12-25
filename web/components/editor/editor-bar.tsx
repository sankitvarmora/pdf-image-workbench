'use client';

import { FolderOpen, Redo2, Undo2 } from 'lucide-react';
import { categoryClasses } from '@/lib/category-classes';
import { useLanguage } from '@/lib/i18n/use-language';
import type { Tool } from '@/lib/tools';
import { cn } from '@/lib/utils';

const iconButton =
  'flex size-11 cursor-pointer items-center justify-center rounded-sm outline-on-category disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:size-5.5';

/** The slim bar that takes the place of the tool's title while a file is open in an editor. */
export function EditorBar({
  tool,
  fileName,
  onOpenAnother,
  onUndo,
  onRedo,
}: {
  tool: Tool;
  fileName: string;
  onOpenAnother: () => void;
  /** Undefined when there is nothing to undo. */
  onUndo?: () => void;
  onRedo?: () => void;
}) {
  const { t } = useLanguage();
  return (
    <div className={cn('text-on-category', categoryClasses[tool.category].fill)}>
      <div className="mx-auto flex max-w-page items-center gap-3 px-5 py-1.5 md:px-8 lg:px-16">
        <tool.icon aria-hidden="true" className="size-6 flex-none" />
        <h1 className="min-w-0 truncate text-h4">{t(tool.name)}</h1>
        <p className="min-w-0 flex-1 truncate border-l border-current pl-3 max-md:sr-only">
          {fileName}
        </p>
        <p className="font-semibold whitespace-nowrap max-lg:hidden">
          {t('Your files stay on your device')}
        </p>
        <div className="flex flex-none max-md:ml-auto">
          <button
            type="button"
            aria-label={t('Open another file')}
            title={t('Open another file')}
            onClick={onOpenAnother}
            className={iconButton}
          >
            <FolderOpen aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={t('Undo')}
            title={t('Undo')}
            disabled={!onUndo}
            onClick={onUndo}
            className={iconButton}
          >
            <Undo2 aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={t('Redo')}
            title={t('Redo')}
            disabled={!onRedo}
            onClick={onRedo}
            className={iconButton}
          >
            <Redo2 aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
