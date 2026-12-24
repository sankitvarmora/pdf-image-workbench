import { handleJob } from '@/lib/worker-job';
import { mergeFiles, type MergeSettings } from './merge';

export interface MergeInput {
  files: File[];
  settings: MergeSettings;
}

handleJob(
  ({ files, settings }: MergeInput, onProgress) => mergeFiles(files, settings, onProgress),
  (bytes) => [bytes.buffer],
);
