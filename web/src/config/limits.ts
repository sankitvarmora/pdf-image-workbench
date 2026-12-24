/**
 * Usage limits, the same for every visitor and every tool. Read them from here, and never
 * write these numbers anywhere else in the code. See "Usage limits" in docs/PRD.md.
 */
export const limits = {
  /** Largest single file, in MB. */
  maxFileMB: 100,
  /** Most files in one job. */
  maxFiles: 20,
  /** Most pages in one PDF. */
  maxPages: 500,
} as const;

export const maxFileBytes = limits.maxFileMB * 1024 * 1024;
