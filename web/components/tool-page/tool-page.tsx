'use client';

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ComponentType,
} from 'react';
import { DownloadState, type DownloadResult } from '@/components/download-state';
import { FileDropzone } from '@/components/file-dropzone';
import { OptionsPanel } from '@/components/options-panel';
import { ProgressState } from '@/components/progress-state';
import type { ToolFile } from '@/components/tool-page/file-grid';
import { FilesView } from '@/components/tool-page/files-view';
import { ToolHero } from '@/components/tool-page/tool-hero';
import { Button } from '@/components/ui/button';
import { Toast } from '@/components/ui/toast';
import { describeRejected, splitFiles, type FileProblem } from '@/lib/accept-files';
import { downloadFile } from '@/lib/download';
import { countFiles } from '@/lib/format';
import { takeFiles } from '@/lib/pending-files';
import { ToolError, type ProcessFiles, type ToolProgress } from '@/lib/tool-job';
import type { Tool } from '@/lib/tools';
import { limits } from '@/src/config/limits';

export interface ToolOptionsProps<Options> {
  value: Options;
  onChange: (value: Options) => void;
  files: readonly File[];
}

export interface FileInfo {
  pages?: number;
  /** A small picture of the first page. Image files get a preview without this. */
  preview?: Blob;
}

export interface ToolPageProps<Options> {
  tool: Tool;
  /** Same format as `<input accept>`. List extensions as well as types. */
  accept: string;
  /** Accepted types in words, such as "PDF, JPG or PNG". */
  acceptLabel: string;
  /** Plural name for the files, such as "PDFs" or "images". */
  fileNoun: string;
  /** Set to 1 for a tool that takes one file. Can't go over the limit for the site. */
  maxFiles?: number;
  minFiles?: number;
  /** Turn on when the order of the files changes the result. */
  reorderable?: boolean;
  /**
   * Reads page counts and previews. Throw if the file is damaged. The message of a
   * ToolError shows on the file, so keep it to a few words.
   */
  readFile?: (file: File) => Promise<FileInfo>;

  /** The fields in the options panel. Leave out for a tool with no settings. */
  Options?: ComponentType<ToolOptionsProps<Options>>;
  defaultOptions: Options;
  /** The settings in a few words, for the closed options bar on phones. */
  describeOptions?: (options: Options) => string;

  process: ProcessFiles<Options>;
  /** The same verb twice, such as "Merge" and "Merging". */
  verb: { action: string; working: string };
  /** Names of the steps that `process` reports, in order. */
  steps?: readonly string[];

  /** What the tool makes, such as "PDF" or "image". */
  resultNoun: string;
  /** The result band, such as "75% smaller". Leave out when there is nothing to compare. */
  describeResult?: (input: readonly File[], output: File) => DownloadResult | undefined;
  /** Suggested after saving. Shown only if that tool is live. */
  nextTool?: Tool;

  /**
   * Required for a tool that sends files anywhere: what is sent, where, and when it is
   * deleted. It replaces "Your files stay on your device".
   */
  serverNotice?: string;
}

type Job =
  | { status: 'idle' }
  | { status: 'processing'; progress: ToolProgress }
  | { status: 'error'; message: string; percent?: number }
  | { status: 'done'; output: File; result?: DownloadResult; saved: boolean };

const idle: Job = { status: 'idle' };

/** The whole tool, from empty to done. Put `ToolSeo` after it on the page. */
export function ToolPage<Options>({
  tool,
  accept,
  acceptLabel,
  fileNoun,
  maxFiles: ownMaxFiles = limits.maxFiles,
  minFiles = 1,
  reorderable = false,
  readFile,
  Options,
  defaultOptions,
  describeOptions,
  process,
  verb,
  steps = [],
  resultNoun,
  describeResult,
  nextTool,
  serverNotice,
}: ToolPageProps<Options>) {
  const maxFiles = Math.min(ownMaxFiles, limits.maxFiles);
  const [files, setFiles] = useState<readonly ToolFile[]>([]);
  const [options, setOptions] = useState(defaultOptions);
  const [job, setJob] = useState<Job>(idle);
  const [problem, setProblem] = useState<FileProblem>();
  const [removed, setRemoved] = useState<{ item: ToolFile; index: number }>();
  const rootRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<AbortController>(null);
  const nextId = useRef(0);

  const cancel = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setJob((current) => (current.status === 'processing' ? idle : current));
  }, []);

  // Stop working when the person leaves the page.
  useEffect(() => cancel, [cancel]);

  const dismissRemoved = useCallback(() => setRemoved(undefined), []);

  function addFiles(incoming: File[], earlierProblem?: FileProblem, current = files) {
    if (incoming.length === 0) return;
    const check = splitFiles(incoming, accept);
    const { accepted } = check;
    const added = accepted.slice(0, maxFiles - current.length);

    if (added.length < accepted.length) {
      setProblem({
        title: `${countFiles(accepted.length - added.length)} didn't fit`,
        message: `This tool takes up to ${countFiles(maxFiles)} at a time. We kept the first ${maxFiles}.`,
      });
    } else {
      setProblem(earlierProblem ?? describeRejected(check, acceptLabel));
    }

    const items = added.map((file): ToolFile => {
      nextId.current += 1;
      return { id: `file-${nextId.current}`, file, status: readFile ? 'loading' : 'ready' };
    });
    setFiles([...current, ...items]);

    items.forEach(readItem);
  }

  function readItem({ id, file }: ToolFile) {
    if (!readFile) return;
    const update = (change: Partial<ToolFile>) =>
      setFiles((current) =>
        current.map((item) => (item.id === id ? { ...item, ...change } : item)),
      );
    readFile(file).then(
      (info) =>
        update(
          info.pages !== undefined && info.pages > limits.maxPages
            ? { ...info, status: 'error', error: `Over ${limits.maxPages} pages` }
            : { ...info, status: 'ready' },
        ),
      (error: unknown) =>
        update({ status: 'error', error: error instanceof ToolError ? error.message : undefined }),
    );
  }

  // A file dropped on the home page. This also runs when Next.js shows a page again.
  const addPendingFiles = useEffectEvent(() => {
    const pending = takeFiles(tool.slug);
    if (pending.length === 0) return;
    setJob(idle);
    // After a finished job, these start a new one.
    addFiles(pending, undefined, job.status === 'idle' ? files : []);
  });
  useEffect(() => queueMicrotask(addPendingFiles), []);

  function removeFile(id: string) {
    const index = files.findIndex((item) => item.id === id);
    setRemoved({ item: files[index], index });
    setFiles(files.filter((item) => item.id !== id));
    rootRef.current?.focus();
  }

  function undoRemove() {
    if (!removed) return;
    if (files.length < maxFiles) {
      setFiles(files.toSpliced(removed.index, 0, removed.item));
      // The first read had nowhere to put its result if the file was gone when it ended.
      if (removed.item.status === 'loading') readItem(removed.item);
    }
    setRemoved(undefined);
    rootRef.current?.focus();
  }

  function startOver() {
    setFiles([]);
    setProblem(undefined);
    setJob(idle);
    rootRef.current?.focus();
  }

  async function start() {
    const controller = new AbortController();
    const { signal } = controller;
    controllerRef.current = controller;
    const input = files.map((item) => item.file);
    let progress: ToolProgress = {};

    setProblem(undefined);
    setRemoved(undefined);
    setJob({ status: 'processing', progress });
    try {
      const output = await process(input, options, {
        signal,
        onProgress(change) {
          if (signal.aborted) return;
          progress = { ...progress, ...change };
          setJob({ status: 'processing', progress });
        },
      });
      if (signal.aborted) return;
      setJob({ status: 'done', output, result: describeResult?.(input, output), saved: false });
    } catch (error) {
      if (signal.aborted) return;
      setJob({
        status: 'error',
        percent: progress.percent,
        message:
          error instanceof ToolError
            ? error.message
            : 'Something went wrong in the tool. Try again, or choose another file.',
      });
    }
  }

  const inputName = files.length === 1 ? files[0].file.name : countFiles(files.length);

  function renderState() {
    if (job.status === 'done') {
      const { output } = job;
      return (
        <DownloadState
          status={job.saved ? 'saved' : 'ready'}
          fileName={output.name}
          noun={resultNoun}
          result={job.result}
          onDownload={() => {
            downloadFile(output);
            setJob({ ...job, saved: true });
          }}
          anotherLabel={`${verb.action} another`}
          onAnother={startOver}
          nextTool={nextTool?.status === 'live' ? nextTool : undefined}
        />
      );
    }

    if (job.status === 'error') {
      const at = job.percent === undefined ? '' : ` at ${Math.round(job.percent)}%`;
      return (
        <ProgressState
          status="error"
          title={`${verb.working} stopped${at}`}
          fileName={inputName}
          percent={job.percent}
          message={job.message}
          actionLabel="Try again"
          onAction={start}
          // With several files, go back to them, so one bad file can be taken out.
          onChooseAnother={files.length > 1 ? () => setJob(idle) : startOver}
        />
      );
    }

    if (job.status === 'processing') {
      return (
        <ProgressState
          status="processing"
          title={verb.working}
          fileName={inputName}
          percent={job.progress.percent}
          steps={steps}
          currentStep={job.progress.step ?? 0}
          onCancel={cancel}
          focusTitle
        />
      );
    }

    if (files.length === 0) {
      return (
        <FileDropzone
          accept={accept}
          acceptLabel={acceptLabel}
          multiple={maxFiles > 1}
          title={maxFiles > 1 ? `Drop your ${fileNoun} here` : 'Drop your file here'}
          onFiles={addFiles}
          error={problem}
          onDismissError={() => setProblem(undefined)}
        />
      );
    }

    const blocker = whyBlocked(files, minFiles);
    return (
      <FilesView
        files={files}
        accept={accept}
        maxFiles={maxFiles}
        fileNoun={fileNoun}
        reorderable={reorderable}
        problem={problem}
        onDismissProblem={() => setProblem(undefined)}
        onAdd={addFiles}
        onRemove={removeFile}
        onReorder={setFiles}
        panel={
          <OptionsPanel
            summary={describeOptions?.(options)}
            note={blocker}
            action={
              <Button size="lg" className="w-full" disabled={blocker !== undefined} onClick={start}>
                <tool.icon aria-hidden="true" />
                {maxFiles > 1 ? `${verb.action} ${countFiles(files.length)}` : tool.name}
              </Button>
            }
          >
            {Options && (
              <Options
                value={options}
                onChange={setOptions}
                files={files.map((item) => item.file)}
              />
            )}
          </OptionsPanel>
        }
      />
    );
  }

  const showsFiles = job.status === 'idle' && files.length > 0;

  return (
    // The header hides its own "Choose a file" button when it finds data-tool-page.
    <div data-tool-page="">
      <ToolHero tool={tool} serverNotice={serverNotice} />
      <div
        ref={rootRef}
        tabIndex={-1}
        className="mx-auto max-w-page px-5 pt-5 outline-none md:px-8 lg:px-16 lg:pt-10"
      >
        {showsFiles ? (
          renderState()
        ) : (
          <div className={job.status === 'idle' ? 'pb-12 lg:pb-20' : 'max-w-3xl pb-12 lg:pb-20'}>
            {renderState()}
          </div>
        )}
      </div>
      {removed && (
        <Toast
          key={removed.item.id}
          // Keep the options bar on phones in reach.
          className={showsFiles ? 'max-lg:bottom-38' : undefined}
          title={`${removed.item.file.name} removed`}
          action={{ label: 'Undo', onClick: undoRemove }}
          onDismiss={dismissRemoved}
        />
      )}
    </div>
  );
}

/** Says why the main button is off, or nothing if the tool can start. */
function whyBlocked(files: readonly ToolFile[], minFiles: number): string | undefined {
  if (files.some((item) => item.status === 'error')) {
    return "Remove the files that can't be used to continue.";
  }
  if (files.some((item) => item.status === 'loading')) return 'Reading your files.';
  if (files.length < minFiles) return `Add at least ${countFiles(minFiles)}.`;
  return undefined;
}
