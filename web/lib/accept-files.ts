import { countFiles } from './format';

export interface FileProblem {
  /** Says what happened and names the file. */
  title: string;
  /** Says how to fix it. */
  message: string;
}

/**
 * Checks a file against an `<input accept>` list, such as ".pdf,image/*".
 * Browsers apply `accept` in the file picker but not to dropped files, and they often
 * leave the type empty for formats like HEIC, so list extensions as well as types.
 */
export function isAccepted(file: Pick<File, 'name' | 'type'>, accept: string): boolean {
  const rules = accept
    .split(',')
    .map((rule) => rule.trim().toLowerCase())
    .filter(Boolean);
  if (rules.length === 0) return true;

  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  return rules.some((rule) => {
    if (rule === '*/*') return true;
    if (rule.startsWith('.')) return name.endsWith(rule);
    if (rule.endsWith('/*')) return type.startsWith(rule.slice(0, -1));
    return type === rule;
  });
}

export function splitFiles(
  files: readonly File[],
  accept: string,
): { accepted: File[]; rejected: File[] } {
  const accepted: File[] = [];
  const rejected: File[] = [];
  for (const file of files) (isAccepted(file, accept) ? accepted : rejected).push(file);
  return { accepted, rejected };
}

/** Names the files that don't match `accept`, for the error message. */
export function describeRejected(
  rejected: readonly File[],
  accepted: readonly File[],
  acceptLabel: string,
): FileProblem {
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
