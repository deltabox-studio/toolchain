/** Managed Oxc config files + detection used by sync and migration. */

import fs from 'node:fs';
import path from 'node:path';

import { isPlainObject } from '@deltabox/toolchain/shared/utils';

import { isManagedFile } from '../manifest.js';

/** The managed Oxfmt config file (read by the Oxc VS Code extension). */
export const OXC_FMT_CONFIG_FILE = '.oxfmtrc.json';
/** The managed Oxlint config file (read by the Oxc VS Code extension). */
export const OXC_LINT_CONFIG_FILE = '.oxlintrc.json';
/** Short aliases used by the migration layer. */
export const OXC_FMT_FILE = OXC_FMT_CONFIG_FILE;
export const OXC_LINT_FILE = OXC_LINT_CONFIG_FILE;

/** A source Oxc config in `cwd`, when it is not managed by dbx itself. */
export function findOxcConfigs(cwd: string): { fmt?: string; lint?: string } {
    const fmt = path.join(cwd, OXC_FMT_FILE);
    const lint = path.join(cwd, OXC_LINT_FILE);
    return {
        ...(fs.existsSync(fmt) && !isManagedFile(cwd, OXC_FMT_FILE) ? { fmt } : {}),
        ...(fs.existsSync(lint) && !isManagedFile(cwd, OXC_LINT_FILE) ? { lint } : {}),
    };
}

/** Render an Oxc config file with the package's JSON schema. */
export function renderOxcConfig(schemaPath: string, config: unknown): string {
    const body = isPlainObject(config) ? config : {};
    return `${JSON.stringify({ $schema: schemaPath, ...body }, null, 4)}\n`;
}
