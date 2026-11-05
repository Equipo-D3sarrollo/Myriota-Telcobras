import { config } from 'dotenv';
import { resolve } from 'node:path';

// El .env vive en la raíz del monorepo: apps/api/src/config → 4 niveles arriba.
config({ path: resolve(__dirname, '..', '..', '..', '..', '.env'), quiet: true });
