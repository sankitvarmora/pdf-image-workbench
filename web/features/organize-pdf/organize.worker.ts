import type { PageChoice } from '@/lib/pdf/copy-pages';
import { handleJob } from '@/lib/worker-job';
import { organizeFile } from './organize';

export interface OrganizeInput {
  file: File;
  pages: readonly PageChoice[];
}

handleJob(({ file, pages }: OrganizeInput, onProgress) => organizeFile(file, pages, onProgress));
