/**
 * Dprint -> Oxfmt migration.
 *
 * The config discovery/mapping lives in `@deltabox/toolchain/core` (it is also
 * used by sync); this module only owns the migration result/write orchestration.
 */

import fs from 'node:fs';
import path from 'node:path';

import { deriveDprintOxfmt, OXC_FMT_CONFIG_FILE } from '@deltabox/toolchain/core/fmt';
import type {
    MigrationContext,
    MigrationFile,
    MigrationResult,
    ToolchainMigration,
} from '@deltabox/toolchain/core/types';
import { mergeFmtDefaults } from '@deltabox/toolchain/shared/node';

import { renderViteTarget } from './vite-target.js';

export const dprintToOx: ToolchainMigration = {
    id: 'dprint-to-oxc',
    from: 'dprint',
    to: 'oxfmt',
    description: 'Migrate a dprint.json (formatter) to Oxfmt.',
    detect: cwd => Boolean(deriveDprintOxfmt(cwd)),
    run: async (ctx: MigrationContext): Promise<MigrationResult> => {
        const mapped = deriveDprintOxfmt(ctx.cwd);
        if (!mapped) throw new Error('dprint-to-oxc: no dprint.json found.');
        const oxfmt = mergeFmtDefaults(mapped.oxfmt as Record<string, unknown>);
        const unmapped = mapped.unmapped.map(source => ({ source, reason: 'no Oxfmt equivalent' }));
        const notes = [`Source: ${path.basename(mapped.file)}.`];

        if ((ctx.target ?? 'files') === 'vite') {
            const file = renderViteTarget(ctx.cwd, { fmt: oxfmt });
            if (ctx.write) fs.writeFileSync(file.path, file.content, 'utf-8');
            return {
                id: 'dprint-to-oxc',
                from: 'dprint',
                to: 'oxfmt',
                written: [file.path],
                files: [file],
                oxfmt,
                unmapped,
                notes: [...notes, 'Folded into vite.config.ts (`fmt`).'],
            };
        }

        const file: MigrationFile = {
            path: path.join(ctx.cwd, OXC_FMT_CONFIG_FILE),
            content: `${JSON.stringify(oxfmt, null, 4)}\n`,
        };
        if (ctx.write) fs.writeFileSync(file.path, file.content, 'utf-8');
        return {
            id: 'dprint-to-oxc',
            from: 'dprint',
            to: 'oxfmt',
            written: [file.path],
            files: [file],
            oxfmt,
            unmapped,
            notes,
        };
    },
};
