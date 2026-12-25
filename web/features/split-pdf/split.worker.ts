import { handleJob } from '@/lib/worker-job';
import { splitFile, type SplitSettings } from './split';

export interface SplitInput {
  file: File;
  settings: SplitSettings;
}

handleJob(({ file, settings }: SplitInput, onProgress) => splitFile(file, settings, onProgress));
