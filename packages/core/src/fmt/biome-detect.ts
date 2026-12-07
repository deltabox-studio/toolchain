import fs from 'node:fs';
import path from 'node:path';

import { isManagedFile } from '../manifest.js';

/** The Biome config file names, in priority order. */
export const BIOME_CONFIG_FILES = ['biome.json', 'biome.jsonc'] as const;

/** The Biome config path in `cwd`, if present. */
export function findBiomeConfig(cwd: string): string | undefined {
    for (const name of BIOME_CONFIG_FILES) {
        const file = path.join(cwd, name);
        if (fs.existsSync(file) && !isManagedFile(cwd, name)) return file;
    }
    return undefined;
}
