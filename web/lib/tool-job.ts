/** What a tool's `process` function gets besides the files and options. */
export interface ToolJob {
  /** Aborted when the person cancels or leaves. Pass it on, or check it between steps. */
  signal: AbortSignal;
  /** Report only a real percentage. `step` is an index into the page's `steps`. */
  onProgress: (progress: ToolProgress) => void;
}

export interface ToolProgress {
  percent?: number;
  step?: number;
  /** Set while the tool does something other than its verb, such as "Uploading". */
  action?: string;
}

/** Turns files into one new file. Return a ZIP when a tool makes several. */
export type ProcessFiles<Options> = (
  files: File[],
  options: Options,
  job: ToolJob,
) => Promise<File>;

/**
 * Throw this from `process` when you know what went wrong. The message is shown as it is,
 * so say what happened and what to do next. Any other error shows a general message.
 */
export class ToolError extends Error {
  override name = 'ToolError';
}
