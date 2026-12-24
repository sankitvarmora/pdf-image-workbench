import { limits, maxFileBytes } from '../src/config/limits';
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

export interface FileCheck {
  accepted: File[];
  /** Files of the wrong type. */
  rejected: File[];
  /** Files of the right type that are over the size limit. */
  tooLarge: File[];
}

export function splitFiles(files: readonly File[], accept: string): FileCheck {
  const check: FileCheck = { accepted: [], rejected: [], tooLarge: [] };
  for (const file of files) {
    if (!isAccepted(file, accept)) check.rejected.push(file);
    else if (file.size > maxFileBytes) check.tooLarge.push(file);
    else check.accepted.push(file);
  }
  return check;
}

/** Names the files that can't be added and says why. Undefined when every file is fine. */
export function describeRejected(
  { accepted, rejected, tooLarge }: FileCheck,
  acceptLabel: string,
): FileProblem | undefined {
  const refused = [...rejected, ...tooLarge];
  if (refused.length === 0) return undefined;

  const kept = accepted.length > 0 ? ` We kept the other ${countFiles(accepted.length)}.` : '';
  const sizeRule = `up to ${limits.maxFileMB} MB`;
  const names = refused.length > 1 ? `${refused.map((file) => file.name).join(', ')}. ` : '';
  const subject = refused.length === 1 ? refused[0].name : countFiles(refused.length);

  if (rejected.length === 0) {
    return {
      title: `${subject} ${refused.length === 1 ? 'is' : 'are'} too large`,
      message: `${names}Each file can be ${sizeRule}.${kept}`,
    };
  }
  return {
    title: `${subject} can't be opened`,
    message: `${names}Use ${acceptLabel}${tooLarge.length > 0 ? `, ${sizeRule} each` : ''}.${kept}`,
  };
}
