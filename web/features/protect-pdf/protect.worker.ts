import createQpdf from '@neslinesli93/qpdf-wasm';
import { handleJob } from '@/lib/worker-job';
import { protectFile, type Qpdf } from './protect';

export interface ProtectInput {
  file: File;
  password: string;
  /** Where the WASM file of qpdf is. */
  engine: string;
}

handleJob(({ file, password, engine }: ProtectInput, onProgress) =>
  protectFile(
    file,
    password,
    () => createQpdf({ locateFile: () => engine }) as Promise<Qpdf>,
    onProgress,
  ),
);
