import { handleJob } from '@/lib/worker-job';
import { compressFile, type CompressGoal } from './compress';
import { encodeJpeg } from './encode-jpeg';

export interface CompressInput {
  file: File;
  goal: CompressGoal;
}

handleJob(({ file, goal }: CompressInput, onProgress) =>
  compressFile(file, goal, encodeJpeg, onProgress),
);
