import { handleJob } from '@/lib/worker-job';
import { addWords, type WordLayer } from './add-words';

export interface AddWordsInput {
  file: File;
  layers: readonly WordLayer[];
}

handleJob(({ file, layers }: AddWordsInput, onProgress) => addWords(file, layers, onProgress));
