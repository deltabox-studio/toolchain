/**
 * Biome -> Oxfmt/Oxlint migration.
 *
 * The config discovery and mapping live in `@deltabox/toolchain/core` (they are
 * also used by sync); this module only owns the migration result/write
 * orchestration.
 */

import fs from 'node:fs';
import path from 'node:path';

import {
    deriveBiomeOxfmt,
    OXC_FMT_CONFIG_FILE,
    OXC_LINT_CONFIG_FILE,
} from '@deltabox/toolchain/core/fmt';
import { deriveBiomeOxlint } from '@deltabox/toolchain/core/lint';
import type {
    MigrationContext,
    MigrationFile,
    MigrationResult,
    ToolchainMigration,
} from '@deltabox/toolchain/core/types';
import { mergeFmtDefaults, mergeLintDefaults } from '@deltabox/toolchain/shared/node';

import { renderViteTarget } from './vite-target.js';

/** Build the Biome -> oxc migration. */
export const biomeToOx: ToolchainMigration = {
    id: 'biome-to-oxc',
    from: 'biome',
    to: 'oxc',
    description: 'Migrate Biome (formatter + organizeImports + linter) to Oxfmt/Oxlint.',
    detect: cwd => Boolean(deriveBiomeOxfmt(cwd)),
    run: async (ctx: MigrationContext): Promise<MigrationResult> => {
        const fmt = deriveBiomeOxfmt(ctx.cwd);
        const lint = deriveBiomeOxlint(ctx.cwd);
        if (!fmt || !lint) throw new Error('biome-to-oxc: no biome.json/biome.jsonc found.');

        const unmapped = [...fmt.unmapped, ...lint.unmapped];
        const oxfmt = mergeFmtDefaults(fmt.oxfmt as Record<string, unknown>);
        const oxlint = mergeLintDefaults(lint.oxlint as Record<string, unknown>);
        const baseNotes = [
            `Source: ${path.basename(fmt.file)}.`,
            'Formatter + organizeImports + linter rules mapped.',
        ];

        if ((ctx.target ?? 'files') === 'vite') {
            const file = renderViteTarget(ctx.cwd, { fmt: oxfmt, lint: oxlint });
            if (ctx.write) fs.writeFileSync(file.path, file.content, 'utf-8');
            return {
                id: biomeToOx.id,
                from: 'biome',
                to: 'oxc',
                written: [file.path],
                files: [file],
                oxfmt: oxfmt,
                oxlint: oxlint,
                unmapped,
                notes: [...baseNotes, 'Folded into vite.config.ts (`fmt` + `lint`).'],
            };
        }

        const outputs: [string, unknown][] = [
            [OXC_FMT_CONFIG_FILE, oxfmt],
            [OXC_LINT_CONFIG_FILE, oxlint],
        ];
        const files: MigrationFile[] = outputs.map(([name, body]) => ({
            path: path.join(ctx.cwd, name),
            content: `${JSON.stringify(body, null, 4)}\n`,
        }));
        if (ctx.write) for (const f of files) fs.writeFileSync(f.path, f.content, 'utf-8');

        return {
            id: biomeToOx.id,
            from: 'biome',
            to: 'oxc',
            written: files.map(f => f.path),
            files,
            oxfmt: oxfmt,
            oxlint: oxlint,
            unmapped,
            notes: [
                ...baseNotes,
                'Next: run `oxfmt` to reformat, then drop Biome.',
                'Tip: `--target vite` folds this into vite.config.ts instead.',
            ],
        };
    },
};
