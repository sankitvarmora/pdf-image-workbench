// Writes the limits of src/config/limits.ts to the file that the Go API reads.
import { writeFileSync } from 'node:fs';
import { limits } from '../src/config/limits.ts';

const target = new URL('../../api/internal/config/limits.json', import.meta.url);
writeFileSync(target, JSON.stringify(limits, null, 2) + '\n');
