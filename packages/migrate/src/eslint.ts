/**
 * ESLint -> Oxlint migration.
 *
 * The JSON config discovery/rule mapping lives in `@deltabox/toolchain/core`
 * (it is also used by sync); this module owns the migration result/write
 * orchestration and the online `@oxlint/migrate` fallback for JS/flat configs.
 */

import fs from 'node:fs';
import path from 'node:path';

import { OXC_LINT_CONFIG_FILE } from '@deltabox/toolchain/core/fmt';
import { collectRules, deriveEslintOxlint, findEslintConfig } from '@deltabox/toolchain/core/lint';
import type {
    MigrationContext,
    MigrationFile,
    MigrationResult,
    ToolchainMigration,
} from '@deltabox/toolchain/core/types';
import { spawnCross } from '@deltabox/toolchain/shared/node';

import { renderViteTarget } from './vite-target.js';

type Json = Record<string, any>;

/** Await a spawned command, resolving to its exit code (never rejects). */
function spawnAndWait(cmd: string, args: string[], cwd: string): Promise<number> {
    return new Promise(resolve => {
        const proc = spawnCross(cmd, args, { cwd, stdio: 'inherit' });
        proc.on('error', () => resolve(1));
        proc.on('exit', code => resolve(code ?? 0));
    });
}

/**
 * Evaluate a JS/flat ESLint config with the official `@oxlint/migrate` and read
 * the `.oxlintrc.json` it writes. Returns `undefined` on failure. Note: the
 * migrator writes to disk, so callers only run it when writing.
 */
export async function runOxlintMigrate(cwd: string): Promise<Json | undefined> {
    const target = path.join(cwd, OXC_LINT_CONFIG_FILE);
    const code = await spawnAndWait('npx', ['--yes', '@oxlint/migrate'], cwd);
    if (code !== 0 || !fs.existsSync(target)) return undefined;
    try {
        return JSON.parse(fs.readFileSync(target, 'utf-8').replace(/^\uFEFF/, '')) as Json;
    } catch {
        return undefined;
    }
}

export const eslintToOx: ToolchainMigration = {
    id: 'eslint-to-oxc',
    from: 'eslint',
    to: 'oxlint',
    description:
        'Migrate ESLint to Oxlint (JSON configs; flat configs via @oxlint/migrate --online).',
    detect: cwd => Boolean(findEslintConfig(cwd)),
    run: async (ctx: MigrationContext): Promise<MigrationResult> => {
        const found = findEslintConfig(ctx.cwd);
        if (!found) throw new Error('eslint-to-oxc: no ESLint config found.');

        const rules: Json = {};
        const unmapped: { source: string; reason: string }[] = [];
        const notes = [`Source: ${path.basename(found.file)}.`];

        if (found.json) {
            const derived = deriveEslintOxlint(ctx.cwd);
            if (derived) {
                Object.assign(rules, derived.oxlint.rules);
                unmapped.push(...derived.unmapped);
            }
        } else if (ctx.online && ctx.write) {
            const generated = await runOxlintMigrate(ctx.cwd);
            if (generated) {
                collectRules(generated.rules, rules, unmapped);
                notes.push('Rules evaluated with `@oxlint/migrate` (online).');
            } else {
                notes.push(
                    '`@oxlint/migrate` did not produce `.oxlintrc.json`; hand-map the rules.'
                );
            }
        } else if (ctx.online) {
            notes.push(
                'Flat config: online evaluation runs `@oxlint/migrate`, which writes `.oxlintrc.json` - re-run with `--write`.'
            );
        } else {
            notes.push(
                'Flat config detected - re-run with `--online --write` to use `@oxlint/migrate`, or hand-map the rules.'
            );
        }

        const oxlint: Json = { $schema: './node_modules/oxlint/configuration_schema.json', rules };

        if ((ctx.target ?? 'files') === 'vite') {
            const file = renderViteTarget(ctx.cwd, { lint: oxlint });
            if (ctx.write) fs.writeFileSync(file.path, file.content, 'utf-8');
            return {
                id: eslintToOx.id,
                from: 'eslint',
                to: 'oxlint',
                written: [file.path],
                files: [file],
                oxlint,
                unmapped,
                notes: [...notes, 'Folded into vite.config.ts (`lint`).'],
            };
        }

        const file: MigrationFile = {
            path: path.join(ctx.cwd, OXC_LINT_CONFIG_FILE),
            content: `${JSON.stringify(oxlint, null, 4)}\n`,
        };
        if (ctx.write) fs.writeFileSync(file.path, file.content, 'utf-8');

        return {
            id: eslintToOx.id,
            from: 'eslint',
            to: 'oxlint',
            written: [file.path],
            files: [file],
            oxlint,
            unmapped,
            notes,
        };
    },
};
