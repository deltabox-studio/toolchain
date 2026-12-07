/**
 * Prettier -> Oxfmt migration.
 *
 * The config discovery/mapping lives in `@deltabox/toolchain/core` (it is also
 * used by sync); this module only owns the migration result/write orchestration.
 */

import fs from 'node:fs';
import path from 'node:path';

import { derivePrettierOxfmt, OXC_FMT_CONFIG_FILE } from '@deltabox/toolchain/core/fmt';
import type {
    MigrationContext,
    MigrationFile,
    MigrationResult,
    ToolchainMigration,
} from '@deltabox/toolchain/core/types';
import { mergeFmtDefaults } from '@deltabox/toolchain/shared/node';

import { renderViteTarget } from './vite-target.js';

export const prettierToOx: ToolchainMigration = {
    id: 'prettier-to-oxc',
    from: 'prettier',
    to: 'oxfmt',
    description: 'Migrate a Prettier config to Oxfmt (.oxfmtrc.json).',
    detect: cwd => Boolean(derivePrettierOxfmt(cwd)),
    run: async (ctx: MigrationContext): Promise<MigrationResult> => {
        const mapped = derivePrettierOxfmt(ctx.cwd);
        if (!mapped) throw new Error('prettier-to-oxc: no Prettier config found.');
        const oxfmt = mergeFmtDefaults(mapped.oxfmt as Record<string, unknown>);

        const unmapped = mapped.unmapped.map(source => ({
            source,
            reason: 'no Oxfmt equivalent',
        }));

        if ((ctx.target ?? 'files') === 'vite') {
            const file = renderViteTarget(ctx.cwd, { fmt: oxfmt });
            if (ctx.write) fs.writeFileSync(file.path, file.content, 'utf-8');
            return {
                id: prettierToOx.id,
                from: 'prettier',
                to: 'oxfmt',
                written: [file.path],
                files: [file],
                oxfmt,
                unmapped,
                notes: [
                    `Source: ${path.basename(mapped.file)}.`,
                    'Folded into vite.config.ts (`fmt`).',
                ],
            };
        }

        const file: MigrationFile = {
            path: path.join(ctx.cwd, OXC_FMT_CONFIG_FILE),
            content: `${JSON.stringify(oxfmt, null, 4)}\n`,
        };
        if (ctx.write) fs.writeFileSync(file.path, file.content, 'utf-8');

        return {
            id: prettierToOx.id,
            from: 'prettier',
            to: 'oxfmt',
            written: [file.path],
            files: [file],
            oxfmt,
            unmapped,
            notes: [`Source: ${path.basename(mapped.file)}.`],
        };
    },
};
