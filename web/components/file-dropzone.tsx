'use client';

import { Check, File as FileIcon, FileDown, FileUp, FileX, Lock, X } from 'lucide-react';
import { useId, useRef, useState, type DragEvent, type MouseEvent, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { ProgressBar } from '@/components/ui/progress-bar';
import { splitFiles } from '@/lib/accept-files';
import { cn } from '@/lib/utils';

export interface AddingFile {
  id: string;
  name: string;
  /** 0 to 100. A file at 100 shows as added. */
  progress: number;
}

export interface DropzoneError {
  /** Says what happened and names the file. */
  title: string;
  /** Says how to fix it. */
  message: string;
}

interface FileDropzoneProps {
  /** Same format as `<input accept>`. Include extensions, see `lib/accept-files.ts`. */
  accept: string;
  /** Accepted types in words, such as "PDF, JPG, PNG or HEIC". */
  acceptLabel: string;
  /** Gets the files that match `accept`. The rest are listed in the error state. */
  onFiles: (files: File[]) => void;
  multiple?: boolean;
  title?: string;
  buttonLabel?: string;
  /** Turns the drop zone off and says why. */
  disabledReason?: string;
  /** Files being read. While there are any, their progress replaces the drop zone. */
  adding?: readonly AddingFile[];
  onCancelFile?: (id: string) => void;
  onCancelAll?: () => void;
  /** A problem found after the files were added, such as a damaged PDF. */
  error?: DropzoneError;
  onDismissError?: () => void;
  /** Starts in the drag-over state. For the component gallery. */
  initialDragCount?: number;
}

const countFiles = (count: number) => (count === 1 ? '1 file' : `${count} files`);

export function FileDropzone({
  accept,
  acceptLabel,
  onFiles,
  multiple = true,
  title = 'Drop PDFs or images here',
  buttonLabel = multiple ? 'Choose files' : 'Choose a file',
  disabledReason,
  adding = [],
  onCancelFile,
  onCancelAll,
  error,
  onDismissError,
  initialDragCount = 0,
}: FileDropzoneProps) {
  const titleId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  // Counts enter and leave events, which also fire for child elements.
  const dragDepth = useRef(0);
  const [dragCount, setDragCount] = useState(initialDragCount);
  const [ownError, setOwnError] = useState<DropzoneError>();

  const disabled = disabledReason !== undefined;
  const busy = adding.length > 0;
  const canAdd = !disabled && !busy;
  const shownError = error ?? ownError;

  function addFiles(files: File[]) {
    if (files.length === 0) return;
    if (!multiple && files.length > 1) {
      setOwnError({
        title: `${countFiles(files.length)} can't be added together`,
        message: 'This tool works on one file at a time. Choose one file.',
      });
      return;
    }
    const { accepted, rejected } = splitFiles(files, accept);
    setOwnError(
      rejected.length > 0 ? describeRejected(rejected, accepted, acceptLabel) : undefined,
    );
    if (error) onDismissError?.();
    if (accepted.length > 0) onFiles(accepted);
  }

  function endDrag() {
    dragDepth.current = 0;
    setDragCount(0);
  }

  const dragHandlers = {
    onDragEnter(event: DragEvent) {
      if (!event.dataTransfer.types.includes('Files')) return;
      event.preventDefault();
      dragDepth.current += 1;
      // Safari reports no items until the drop, so fall back to one.
      if (canAdd) setDragCount(event.dataTransfer.items.length || 1);
    },
    onDragOver(event: DragEvent) {
      if (!event.dataTransfer.types.includes('Files')) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = canAdd ? 'copy' : 'none';
    },
    onDragLeave() {
      dragDepth.current = Math.max(0, dragDepth.current - 1);
      if (dragDepth.current === 0) setDragCount(0);
    },
    onDrop(event: DragEvent) {
      // Always stop the browser from opening the file in place of the page.
      event.preventDefault();
      endDrag();
      if (canAdd) addFiles(Array.from(event.dataTransfer.files));
    },
  };

  function openPicker() {
    inputRef.current?.click();
  }

  function dismissError() {
    setOwnError(undefined);
    onDismissError?.();
  }

  let view: ReactNode;
  let look: string;

  if (dragCount > 0) {
    look = 'border-marker bg-drag text-on-drag';
    view = (
      <DropzoneMessage
        titleId={titleId}
        icon={<FileDown className="text-marker" />}
        title={`Let go to add ${countFiles(dragCount)}`}
      />
    );
  } else if (disabled) {
    look = 'cursor-not-allowed border-dashed border-line bg-disabled text-disabled-ink';
    view = (
      <DropzoneMessage
        titleId={titleId}
        icon={<Lock />}
        title="Finish this file first"
        help={disabledReason}
      />
    );
  } else if (busy) {
    look = 'border-line bg-surface';
    view = (
      <>
        <h2 id={titleId} className="text-h3">
          Adding {countFiles(adding.length)}
        </h2>
        <ul className="w-full space-y-4">
          {adding.map((file) => (
            <AddingRow key={file.id} file={file} onCancel={onCancelFile} />
          ))}
        </ul>
        {onCancelAll && (
          <Button variant="secondary" onClick={onCancelAll}>
            Cancel all
          </Button>
        )}
      </>
    );
  } else if (shownError) {
    look = 'border-error bg-error-wash';
    view = (
      <>
        <div role="alert">
          <DropzoneMessage
            titleId={titleId}
            icon={<FileX className="text-error" />}
            title={shownError.title}
            help={shownError.message}
          />
        </div>
        <div className="flex flex-wrap gap-3">
          <Button onClick={openPicker}>Choose another</Button>
          <Button variant="secondary" onClick={dismissError}>
            Dismiss
          </Button>
        </div>
      </>
    );
  } else {
    look =
      'group cursor-pointer border-dashed border-control bg-surface hover:border-primary hover:bg-primary-wash';
    view = (
      <>
        <DropzoneMessage
          titleId={titleId}
          icon={<FileUp className="text-primary" />}
          title={title}
          help={acceptLabel}
        />
        <Button size="lg" className="group-hover:bg-primary-hover">
          <FileUp aria-hidden="true" />
          {buttonLabel}
        </Button>
      </>
    );
  }

  const isEmpty = canAdd && dragCount === 0 && !shownError;

  function handleZoneClick(event: MouseEvent) {
    // The input sits inside the zone, so its own click must not open the picker again.
    if (isEmpty && event.target !== inputRef.current) openPicker();
  }

  return (
    <div
      role="group"
      aria-labelledby={titleId}
      aria-disabled={disabled || undefined}
      {...dragHandlers}
      onClick={handleZoneClick}
      className={cn(
        'flex min-h-80 min-w-0 flex-col items-start justify-center gap-6 rounded-lg border-2 p-6 transition-colors duration-120 md:p-9',
        look,
      )}
    >
      {view}
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={!canAdd}
        tabIndex={-1}
        aria-hidden="true"
        className="hidden"
        onChange={(event) => {
          addFiles(Array.from(event.target.files ?? []));
          // Lets the same file be chosen again.
          event.target.value = '';
        }}
      />
      <p role="status" className="sr-only">
        {busy && `Adding ${countFiles(adding.length)}`}
      </p>
    </div>
  );
}

function describeRejected(
  rejected: readonly File[],
  accepted: readonly File[],
  acceptLabel: string,
): DropzoneError {
  const kept = accepted.length > 0 ? ` We kept the other ${countFiles(accepted.length)}.` : '';
  if (rejected.length === 1) {
    return {
      title: `${rejected[0].name} can't be opened`,
      message: `Use ${acceptLabel}.${kept}`,
    };
  }
  return {
    title: `${countFiles(rejected.length)} can't be opened`,
    message: `${rejected.map((file) => file.name).join(', ')}. Use ${acceptLabel}.${kept}`,
  };
}

function DropzoneMessage({
  titleId,
  icon,
  title,
  help,
}: {
  titleId: string;
  icon: ReactNode;
  title: string;
  help?: string;
}) {
  return (
    <div>
      <div aria-hidden="true" className="mb-6 [&_svg]:size-13 [&_svg]:stroke-[1.25]">
        {icon}
      </div>
      <h2 id={titleId} className="text-h3 wrap-anywhere">
        {title}
      </h2>
      {help && <p className="mt-2 wrap-anywhere">{help}</p>}
    </div>
  );
}

function AddingRow({ file, onCancel }: { file: AddingFile; onCancel?: (id: string) => void }) {
  const done = file.progress >= 100;
  return (
    <li className="flex items-center gap-3">
      <FileIcon aria-hidden="true" className="size-6 text-ink-muted" />
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex justify-between gap-3 text-label">
          <span className="truncate font-semibold" title={file.name}>
            {file.name}
          </span>
          <span className={cn('flex-none', done && 'font-semibold text-success')}>
            {done ? 'Added' : `${Math.round(file.progress)}%`}
          </span>
        </div>
        <ProgressBar
          value={file.progress}
          label={`Adding ${file.name}`}
          tone={done ? 'success' : 'primary'}
        />
      </div>
      <div className="flex size-11 flex-none items-center justify-center">
        {done ? (
          <Check aria-hidden="true" className="size-5 stroke-2 text-success" />
        ) : (
          onCancel && (
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Cancel ${file.name}`}
              onClick={() => onCancel(file.id)}
            >
              <X aria-hidden="true" />
            </Button>
          )
        )}
      </div>
    </li>
  );
}
