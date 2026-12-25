'use client';

import { Download } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react';
import { DownloadState, type DownloadResult } from '@/components/download-state';
import { EditorBar } from '@/components/editor/editor-bar';
import { FileDropzone } from '@/components/file-dropzone';
import { NextTools } from '@/components/next-tools';
import { OptionsPanel } from '@/components/options-panel';
import { ProgressState } from '@/components/progress-state';
import type { ToolFile } from '@/components/tool-page/file-grid';
import { FilesView } from '@/components/tool-page/files-view';
import { ToolHero } from '@/components/tool-page/tool-hero';
import { Button } from '@/components/ui/button';
import { Toast } from '@/components/ui/toast';
import { countNextTool, countRun } from '@/lib/analytics';
import { describeRejected, splitFiles, type FileProblem } from '@/lib/accept-files';
import { deleteFromDisk, moveToDisk, openDisk } from '@/lib/disk-files';
import { downloadFile } from '@/lib/download';
import { fileKind } from '@/lib/file-kind';
import { countFiles } from '@/lib/format';
import { useLanguage } from '@/lib/i18n/use-language';
import { passFiles, takeFiles } from '@/lib/pending-files';
import { ToolError, type ProcessFiles, type ToolProgress } from '@/lib/tool-job';
import { nextTools, type Tool } from '@/lib/tools';
import { useHistory } from '@/lib/use-history';
import { limits, maxFileBytes } from '@/src/config/limits';

export interface ToolOptionsProps<Options> {
  value: Options;
  onChange: (value: Options) => void;
  files: readonly File[];
  /** Pages in the first file, once they're counted. */
  pages?: number;
}

export interface EditorProps<Options> {
  file: File;
  /** Undefined for a file without pages. */
  pages?: number;
  value: Options;
  /** Each call is a step that can be undone, so call it when a drag ends, not during it. */
  onChange: (value: Options) => void;
  /** Goes on with the last step, such as the next letter of a text. */
  onAdjust: (value: Options) => void;
  /** The main button, for `EditorFrame`. */
  action: ReactNode;
  /** Why the main button is off. */
  note?: string;
}

export interface FileInfo {
  pages?: number;
  /** A small picture of the first page, or of the image. Never the full-size image. */
  preview?: Blob;
}

export interface ToolPageProps<Options> {
  tool: Tool;
  /** Same format as `<input accept>`. List extensions as well as types. */
  accept: string;
  /** Accepted types in words, such as "PDF, JPG or PNG". */
  acceptLabel: string;
  /** The line under the title of the drop zone. Defaults to `acceptLabel`. */
  help?: string;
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
  /**
   * Fills the page once a file is open, in place of `Options`, for a tool that needs to show the
   * file itself. Build it with `EditorFrame`. For one file only, so set `maxFiles` to 1.
   */
  Editor?: ComponentType<EditorProps<Options>>;
  defaultOptions: Options;
  /** The settings in a few words, for the closed options bar on phones. */
  describeOptions?: (options: Options) => string;
  /** Says what is wrong with the settings, such as an empty field. The button is off until then. */
  checkOptions?: (options: Options, files: readonly ToolFile[]) => string | undefined;

  process: ProcessFiles<Options>;
  /** The same verb twice, such as "Merge" and "Merging". */
  verb: { action: string; working: string };
  /** Names of the steps that `process` reports, in order. */
  steps?: readonly string[];

  /** What the tool makes, such as "PDF" or "image". A result that ends in .zip is called "ZIP". */
  resultNoun: string;
  /** The result band, such as "75% smaller". Leave out when there is nothing to compare. */
  describeResult?: (
    input: readonly File[],
    output: File,
    options: Options,
  ) => DownloadResult | undefined;
  /** Shows the result itself under the download, such as a text that people want to copy. */
  Result?: ComponentType<{ output: File }>;

  /**
   * Required for a tool that sends files anywhere: what is sent, where, and when it is
   * deleted. It replaces "Your files stay on your device", and shows again under the button.
   * Use the one in lib/server-job.ts.
   */
  serverNotice?: string;
}

type Job =
  | { status: 'idle' }
  | { status: 'processing'; progress: ToolProgress }
  | { status: 'error'; message: string; progress: ToolProgress }
  | { status: 'done'; output: File; result?: DownloadResult; saved: boolean };

const idle: Job = { status: 'idle' };

/** The whole tool, from empty to done. Put `ToolSeo` after it on the page. */
export function ToolPage<Options>({
  tool,
  accept,
  acceptLabel,
  help,
  fileNoun,
  maxFiles: ownMaxFiles = limits.maxFiles,
  minFiles = 1,
  reorderable = false,
  readFile,
  Options,
  Editor,
  defaultOptions,
  describeOptions,
  checkOptions,
  process,
  verb,
  steps = [],
  resultNoun,
  describeResult,
  Result,
  serverNotice,
}: ToolPageProps<Options>) {
  const maxFiles = Math.min(ownMaxFiles, limits.maxFiles);
  const { t } = useLanguage();
  const [files, setFiles] = useState<readonly ToolFile[]>([]);
  const history = useHistory(defaultOptions);
  const options = history.value;
  const [job, setJob] = useState<Job>(idle);
  const [problem, setProblem] = useState<FileProblem>();
  const [removed, setRemoved] = useState<{ item: ToolFile; index: number }>();
  const rootRef = useRef<HTMLDivElement>(null);
  const pickerRef = useRef<HTMLInputElement>(null);
  /** The finished file, and whether another tool uses it now. */
  const outputRef = useRef<{ file: File; passedOn: boolean }>(null);
  const controllerRef = useRef<AbortController>(null);
  const nextId = useRef(0);

  const cancel = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setJob((current) => (current.status === 'processing' ? idle : current));
  }, []);

  // Stop working when the person leaves the page.
  useEffect(() => cancel, [cancel]);

  // Deletes anything a crashed tab left behind.
  useEffect(() => void openDisk(), []);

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

  // A file from the home page or from the tool before. This also runs when Next.js shows a page again.
  const addPendingFiles = useEffectEvent(() => {
    const pending = takeFiles(tool.slug);
    if (pending.length === 0) return;
    // Join files that are waiting, but replace those of a finished job or a full tool.
    const joins = job.status === 'idle' && files.length + pending.length <= maxFiles;
    clearJob();
    if (Editor) history.reset(defaultOptions);
    addFiles(pending, undefined, joins ? files : []);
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

  function clearJob() {
    const output = outputRef.current;
    outputRef.current = null;
    if (output && !output.passedOn) void deleteFromDisk(output.file);
    setJob(idle);
  }

  /** Large files leave memory once they're on disk. The person needn't wait for it. */
  async function keepOutput(file: File) {
    const output = { file, passedOn: false };
    outputRef.current = output;
    const stored = await moveToDisk(file);
    if (stored === file) return;
    if (outputRef.current !== output) return void deleteFromDisk(stored);
    output.file = stored;
    setJob((current) =>
      current.status === 'done' && current.output === file
        ? { ...current, output: stored }
        : current,
    );
  }

  function passOutput(next: Tool) {
    if (!outputRef.current) return;
    countNextTool(tool, next);
    outputRef.current.passedOn = true;
    passFiles(next.slug, [outputRef.current.file]);
  }

  function startOver() {
    setFiles([]);
    if (Editor) history.reset(defaultOptions);
    setProblem(undefined);
    clearJob();
    rootRef.current?.focus();
  }

  async function start() {
    const controller = new AbortController();
    const { signal } = controller;
    controllerRef.current = controller;
    const input = files.map((item) => item.file);
    let progress: ToolProgress = {};
    let ended = false;
    const run = countRun(tool, input);

    setProblem(undefined);
    setRemoved(undefined);
    setJob({ status: 'processing', progress });
    try {
      const output = await process(input, options, {
        signal,
        onProgress(change) {
          // Late news about work that has ended would bring its progress bar back.
          if (signal.aborted || ended) return;
          progress = { ...progress, ...change };
          setJob({ status: 'processing', progress });
        },
      });
      ended = true;
      if (signal.aborted) return run.canceled();
      setJob({
        status: 'done',
        output,
        result: describeResult?.(input, output, options),
        saved: Boolean(Editor),
      });
      // The button of an editor says "Download", so it does.
      if (Editor) downloadFile(output);
      run.finished();
      void keepOutput(output);
    } catch (error) {
      ended = true;
      if (signal.aborted) return run.canceled();
      run.failed(error instanceof ToolError);
      setJob({
        status: 'error',
        progress,
        message:
          error instanceof ToolError
            ? error.message
            : 'Something went wrong in the tool. Try again, or choose another file.',
      });
    }
  }

  const inputName = files.length === 1 ? files[0].file.name : t(countFiles(files.length));

  function renderState() {
    if (job.status === 'done') {
      const { output } = job;
      const kind = fileKind(output);
      const noun = output.name.endsWith('.zip') ? 'ZIP' : resultNoun;
      return (
        <div className="space-y-8">
          <DownloadState
            status={job.saved ? 'saved' : 'ready'}
            fileName={output.name}
            noun={noun}
            result={job.result}
            onDownload={() => {
              downloadFile(output);
              setJob((current) =>
                current.status === 'done' ? { ...current, saved: true } : current,
              );
            }}
            anotherLabel={Editor ? 'Keep editing' : `${verb.action} another`}
            onAnother={Editor ? clearJob : startOver}
          />
          {Result && <Result output={output} />}
          {/* Every tool turns away a file over the limit, so don't suggest any. */}
          {kind && output.size <= maxFileBytes && (
            <NextTools tools={nextTools(tool, kind)} noun={noun} onPick={passOutput} />
          )}
        </div>
      );
    }

    if (job.status === 'error') {
      const { percent, action = verb.working } = job.progress;
      const at = percent === undefined ? '' : ` at ${Math.round(percent)}%`;
      return (
        <ProgressState
          status="error"
          title={`${action} stopped${at}`}
          fileName={inputName}
          percent={percent}
          message={job.message}
          actionLabel="Try again"
          onAction={start}
          // With several files, go back to them, so one bad file can be taken out.
          onChooseAnother={files.length > 1 || Editor ? () => setJob(idle) : startOver}
        />
      );
    }

    if (job.status === 'processing') {
      return (
        <ProgressState
          status="processing"
          title={job.progress.action ?? verb.working}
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
          help={help}
          title={maxFiles > 1 ? `Drop your ${fileNoun} here` : 'Drop your file here'}
          onFiles={addFiles}
          error={problem}
          onDismissError={() => setProblem(undefined)}
        />
      );
    }

    const blocker = whyBlocked(files, minFiles) ?? checkOptions?.(options, files);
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
            note={blocker ?? serverNotice}
            action={
              <Button size="lg" className="w-full" disabled={blocker !== undefined} onClick={start}>
                <tool.icon aria-hidden="true" />
                {t(maxFiles > 1 ? `${verb.action} ${countFiles(files.length)}` : tool.name)}
              </Button>
            }
          >
            {Options && (
              <Options
                value={options}
                onChange={history.replace}
                files={files.map((item) => item.file)}
                pages={files[0].pages}
              />
            )}
          </OptionsPanel>
        }
      />
    );
  }

  const showsFiles = job.status === 'idle' && files.length > 0;

  if (Editor && showsFiles && files[0].status === 'ready') {
    const [{ id, file, pages }] = files;
    const blocker = checkOptions?.(options, files);
    return (
      <div data-tool-page="" ref={rootRef} tabIndex={-1} className="outline-none">
        <EditorBar
          tool={tool}
          fileName={file.name}
          onOpenAnother={() => pickerRef.current?.click()}
          onUndo={history.canUndo ? history.undo : undefined}
          onRedo={history.canRedo ? history.redo : undefined}
        />
        <Editor
          key={id}
          file={file}
          pages={pages}
          value={options}
          onChange={history.add}
          onAdjust={history.replace}
          action={
            <Button disabled={blocker !== undefined} onClick={start}>
              <Download aria-hidden="true" />
              {t(`Download ${resultNoun}`)}
            </Button>
          }
          note={blocker}
        />
        <input
          ref={pickerRef}
          type="file"
          accept={accept}
          tabIndex={-1}
          aria-hidden="true"
          className="hidden"
          onChange={(event) => {
            const picked = Array.from(event.target.files ?? []);
            event.target.value = '';
            if (picked.length === 0) return;
            history.reset(defaultOptions);
            addFiles(picked, undefined, []);
          }}
        />
      </div>
    );
  }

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
