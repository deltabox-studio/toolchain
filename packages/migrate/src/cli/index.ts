import fs from 'node:fs';
import path from 'node:path';

import { cancel, isCancel, multiselect } from '@clack/prompts';

import {
    ensureToolingDependencies,
    loadToolchainConfig,
    runSync,
    selectProjects,
} from '@deltabox/toolchain/core';
import { findDbxConfig, viteConfigHasFmtLint } from '@deltabox/toolchain/core/migrate';
import type {
    MigrationResult,
    MigrateTarget,
    ToolchainMigration,
} from '@deltabox/toolchain/core/types';
import {
    defineCliCommand,
    parseToolVersions,
    sectionEnabled,
    type ToolingSelection,
} from '@deltabox/toolchain/shared';
import { logger, withSpinner } from '@deltabox/toolchain/shared/node';

import { diffFiles, hasPending } from '../check.js';
import { listMigrations, migrations } from '../registry.js';

/** Whether the project (or an ancestor) declares Vite+; then fmt/lint belong in vite.config. */
function usesVitePlus(dir: string): boolean {
    let current = path.resolve(dir);
    for (;;) {
        try {
            const raw = fs
                .readFileSync(path.join(current, 'package.json'), 'utf8')
                .replace(/^\uFEFF/, '');
            const pkg = JSON.parse(raw) as {
                dependencies?: Record<string, string>;
                devDependencies?: Record<string, string>;
                peerDependencies?: Record<string, string>;
                optionalDependencies?: Record<string, string>;
            };
            const fields = [
                pkg.dependencies,
                pkg.devDependencies,
                pkg.peerDependencies,
                pkg.optionalDependencies,
            ];
            if (fields.some(field => field && 'vite-plus' in field)) return true;
        } catch {
            // no package.json here; keep walking
        }
        const parent = path.dirname(current);
        if (parent === current) return false;
        current = parent;
    }
}

/**
 * Whether a project's effective (inherited) config already owns `fmt`/`lint`,
 * so a source's intermediate file is obsolete. Uses the resolved config rather
 * than regex-matching the local file text, so an inherited section, `fmt: false`
 * or a folded `toolchain.vite` is judged correctly.
 *
 * When the config cannot be imported (eg. its `@deltabox/toolchain` import is
 * not installed yet), fall back to the local file text so `--check` still sees
 * a config the migration itself just generated.
 */
async function ownsFmtLint(dir: string): Promise<{ fmt: boolean; lint: boolean }> {
    const vite = viteConfigHasFmtLint(dir);
    const loaded = await loadToolchainConfig(dir, { tolerant: true, skipHooks: true });
    if (loaded.error) return localOwnsFmtLint(dir, vite);
    const config = loaded.config;
    const viteSection = config.vite;
    const ownVite =
        viteSection && typeof viteSection === 'object'
            ? (viteSection as { fmt?: boolean | object; lint?: boolean | object })
            : undefined;
    return {
        fmt: sectionEnabled(config.fmt) || sectionEnabled(ownVite?.fmt) || Boolean(vite?.fmt),
        lint: sectionEnabled(config.lint) || sectionEnabled(ownVite?.lint) || Boolean(vite?.lint),
    };
}

/** A raw-text fallback used only when the resolved config cannot be imported. */
function localOwnsFmtLint(
    dir: string,
    vite: { fmt?: boolean; lint?: boolean } | undefined
): { fmt: boolean; lint: boolean } {
    let fmt = Boolean(vite?.fmt);
    let lint = Boolean(vite?.lint);
    const dbx = findDbxConfig(dir);
    if (dbx) {
        try {
            const text = fs.readFileSync(dbx, 'utf-8').replace(/^\uFEFF/, '');
            fmt ||= /\bfmt\s*:\s*(?!false\b)/.test(text);
            lint ||= /\blint\s*:\s*(?!false\b)/.test(text);
        } catch {
            // An unreadable config owns nothing.
        }
    }
    return { fmt, lint };
}

/** Whether we may prompt (an interactive terminal, not `--json`). */
function canPrompt(opts: Record<string, unknown>): boolean {
    return Boolean(process.stdin.isTTY && process.stdout.isTTY) && opts.json !== true;
}

/** Print a clack cancel line and mark the run as failed. */
function abortPrompt(): void {
    cancel('Cancelled.');
    process.exitCode = 1;
}

/**
 * `dbx migrate` — convert a project's tooling config from another
 * tool (Biome / ESLint / Prettier / Dprint) to Oxc (Oxfmt / Oxlint), or fold a
 * hand-written `vite.config.*` into `dbx.config.*`. Dry-run by default; pass
 * `--write` to apply, or `--check` for a CI gate.
 *
 * `--recursive` migrates the discovered projects under the root (not just the
 * root); on an interactive terminal it prompts for which projects (multi-select,
 * with an "All projects" option).
 */
export function migrateCommands() {
    return [
        defineCliCommand({
            name: 'migrate',
            description:
                'Migrate Biome / ESLint / Prettier / Dprint / Oxc config, or fold vite.config.* into dbx.config.',
            options: [
                {
                    flags: '--from <tool>',
                    description:
                        'Source tool (repeatable): biome | eslint | prettier | dprint | oxc | vite | all.',
                    multiple: true,
                },
                {
                    flags: '--to <tool>',
                    description: 'Target tool (default: oxc).',
                    default: 'oxc',
                },
                { flags: '--cwd <dir>', description: 'Project root (default: cwd).' },
                {
                    flags: '--recursive',
                    description:
                        'Also migrate the discovered projects under the root (default: root only).',
                },
                { flags: '--write', description: 'Write the files (default: dry-run).' },
                { flags: '--dry-run', description: 'Do not write anything (default).' },
                {
                    flags: '--check',
                    description: 'CI: exit non-zero when the oxc config is stale.',
                },
                { flags: '--target <target>', description: 'files (default) | vite.' },
                { flags: '--online', description: 'Allow network (e.g. @oxlint/migrate).' },
                {
                    flags: '--ignore-vite-config-file',
                    description: 'Do not remove the folded `vite.config.*`.',
                },
                {
                    flags: '--ignore-managed-files',
                    description:
                        'Skip the post-migration sync (leave the toolchain-managed files as-is).',
                },
                {
                    flags: '--ignore-changelog',
                    description: 'Skip the changelog task in the post-migration sync.',
                },
                {
                    flags: '--tool-version <name@range>',
                    description:
                        'Override a provisioned formatter/linter dependency version (repeatable).',
                    multiple: true,
                },
                { flags: '--json', description: 'Print the result as JSON.' },
            ],
            run: async (opts, context) => {
                const root = (opts.cwd as string | undefined) ?? context.cwd;
                const check = Boolean(opts.check);
                const write = Boolean(opts.write) && !opts.dryRun && !check;
                const online = Boolean(opts.online);
                const fromRaw = opts.from as string | string[] | undefined;
                const fromList = Array.isArray(fromRaw) ? fromRaw : fromRaw ? [fromRaw] : [];
                const fromAll = fromList.includes('all');
                const selectedFrom = fromList.filter(value => value !== 'all');
                const matchesFrom = (migration: { from: string }): boolean =>
                    fromList.length === 0 || fromAll || selectedFrom.includes(migration.from);
                const target = (opts.target as MigrateTarget | undefined) ?? 'files';
                const to = String(opts.to ?? 'oxc');
                if (to !== 'oxc') {
                    throw new Error(`--to ${to} is not supported (only 'oxc').`);
                }
                const recursive = Boolean(opts.recursive);

                // The migrations that both match `--from` (or every migration for
                // `all`/none) **and** are detected in `dir`.
                const pickFor = (dir: string) => {
                    const detected = migrations().filter(
                        migration => matchesFrom(migration) && migration.detect(dir)
                    );
                    // With no explicit source, run one formatter + one linter so
                    // two migrations never overwrite the same `.oxfmtrc.json` /
                    // `.oxlintrc.json`. Biome already covers both.
                    if (fromList.length > 0) return detected;
                    const byId = new Map(detected.map(migration => [migration.id, migration]));
                    const picks: ReturnType<typeof migrations> = [];
                    const biome = byId.get('biome-to-oxc');
                    if (biome) {
                        picks.push(biome);
                    } else {
                        const formatter = ['prettier-to-oxc', 'dprint-to-oxc']
                            .map(id => byId.get(id))
                            .find(Boolean);
                        if (formatter) picks.push(formatter);
                        const eslint = byId.get('eslint-to-oxc');
                        if (eslint) picks.push(eslint);
                    }
                    for (const id of ['oxc-to-toolchain', 'vite-to-toolchain']) {
                        const migration = byId.get(id);
                        if (migration) picks.push(migration);
                    }
                    return picks;
                };

                // The project dirs to migrate. Without `--recursive` that is the
                // root only; with it, every discovered project that has a
                // detected source (optionally narrowed by an interactive prompt).
                let dirs = [root];
                if (recursive) {
                    const candidates = selectProjects({ root }).filter(
                        project => pickFor(project.dir).length > 0
                    );
                    if (candidates.length === 0) {
                        logger.info(`nothing to migrate under ${root}.`);
                        return;
                    }
                    let chosen = candidates;
                    if (canPrompt(opts)) {
                        const picked = await multiselect({
                            message: 'Which projects should I migrate?',
                            required: true,
                            options: [
                                { value: '__all__', label: 'All projects' },
                                ...candidates.map(project => ({
                                    value: project.dir,
                                    label: project.rel === '.' ? path.basename(root) : project.rel,
                                    ...(project.name ? { hint: project.name } : {}),
                                })),
                            ],
                        });
                        if (isCancel(picked)) {
                            abortPrompt();
                            return;
                        }
                        const values = picked as string[];
                        chosen = values.includes('__all__')
                            ? candidates
                            : candidates.filter(project => values.includes(project.dir));
                    }
                    dirs = chosen.map(project => project.dir);
                }

                const explicitTarget = opts.target !== undefined;
                const autoFold = (tool: string): boolean =>
                    fromList.length === 0 || fromAll || selectedFrom.includes(tool);

                const results: { dir: string; result: MigrationResult }[] = [];
                for (const dir of dirs) {
                    // When the existing Vite config already owns `fmt`/`lint`,
                    // migrated formatter/linter options belong in
                    // `toolchain.vite`; otherwise they belong in the top-level
                    // `toolchain.fmt`/`toolchain.lint`. An explicit `--target`
                    // always wins.
                    const viteSections = explicitTarget ? undefined : viteConfigHasFmtLint(dir);
                    const vitePlus = usesVitePlus(dir);
                    const routeToVite =
                        !explicitTarget &&
                        target === 'files' &&
                        (vitePlus ||
                            (autoFold('vite') &&
                                Boolean(viteSections && (viteSections.fmt || viteSections.lint))));
                    const dirTarget: MigrateTarget = routeToVite ? 'vite' : target;

                    const run = async (migration: ToolchainMigration): Promise<void> => {
                        results.push({
                            dir,
                            result: await withSpinner(
                                () =>
                                    migration.run({
                                        cwd: dir,
                                        write,
                                        online,
                                        target: dirTarget,
                                        ignoreViteConfigFile: Boolean(opts.ignoreViteConfigFile),
                                        ignoreManagedFiles: Boolean(opts.ignoreManagedFiles),
                                        ignoreChangelog: Boolean(opts.ignoreChangelog),
                                    }),
                                {
                                    start: `Migrating ${migration.id}...`,
                                    success: `Migrated ${migration.id}.`,
                                }
                            ),
                        });
                    };

                    // Formatter/linter sources first. The fold steps run after
                    // them so a freshly written `.oxfmtrc.json` /
                    // `.oxlintrc.json` or `vite.config.*` is folded in the same
                    // run instead of needing a second `dbx migrate`.
                    const picked = pickFor(dir);
                    for (const migration of picked) {
                        if (
                            migration.id === 'oxc-to-toolchain' ||
                            migration.id === 'vite-to-toolchain'
                        ) {
                            continue;
                        }
                        await run(migration);
                    }

                    const oxc = autoFold('oxc')
                        ? migrations().find(migration => migration.id === 'oxc-to-toolchain')
                        : undefined;
                    if (oxc && oxc.detect(dir)) await run(oxc);

                    const vite =
                        autoFold('vite') && (!vitePlus || fromAll || selectedFrom.includes('vite'))
                            ? migrations().find(migration => migration.id === 'vite-to-toolchain')
                            : undefined;
                    if (vite && vite.detect(dir)) await run(vite);
                }

                if (results.length === 0) {
                    // Distinguish "no such migration" from "the migration is
                    // registered but the source config was not found" (eg. an
                    // already-managed `vite.config.ts` shim).
                    const registered = migrations().some(migration => matchesFrom(migration));
                    logger.info(
                        selectedFrom.length > 0 && !fromAll && !registered
                            ? `no migration registered for: ${selectedFrom.join(', ')}.`
                            : 'nothing to migrate (no Biome/ESLint/Prettier/Dprint/Oxc/vite config detected).'
                    );
                    return;
                }

                const prefix = (dir: string): string =>
                    recursive ? `${path.relative(root, dir) || '.'}: ` : '';

                // The projects whose config a migration actually changed — the
                // only ones the post-migration sync needs to refresh.
                const changedDirs = [
                    ...new Set(
                        results
                            .filter(
                                ({ result }) =>
                                    result.written.length > 0 || (result.removed?.length ?? 0) > 0
                            )
                            .map(({ dir }) => dir)
                    ),
                ];

                if (check) {
                    const diffs = (
                        await Promise.all(
                            results.map(async ({ dir, result }) => {
                                // A source's intermediate `.oxfmtrc.json` /
                                // `.oxlintrc.json` is folded into the final config
                                // by `--write`; checking for it would never pass.
                                const owns = await ownsFmtLint(dir);
                                const files = (result.files ?? []).filter(file => {
                                    const base = path.basename(file.path);
                                    if (base === '.oxfmtrc.json') return !owns.fmt;
                                    if (base === '.oxlintrc.json') return !owns.lint;
                                    return true;
                                });
                                return diffFiles(files);
                            })
                        )
                    ).flat();
                    const pending = diffs.filter(diff => diff.status !== 'same');
                    const removed = results
                        .flatMap(({ result }) => result.removed ?? [])
                        .filter(file => fs.existsSync(file));
                    if (opts.json) {
                        logger.raw(
                            JSON.stringify(
                                results.map(r => r.result),
                                null,
                                4
                            )
                        );
                    } else if (pending.length || removed.length) {
                        for (const diff of pending)
                            logger.info(
                                `${diff.status}  ${path.relative(root, diff.path) || diff.path}`
                            );
                        for (const file of removed)
                            logger.info(`D  ${path.relative(root, file) || file}`);
                        logger.info(
                            `${pending.length + removed.length} file(s) out of date - run \`migrate --write\` to apply.`
                        );
                    } else {
                        logger.info('up to date.');
                    }
                    if (hasPending(diffs) || removed.length > 0) process.exitCode = 1;
                    return;
                }

                // Migrations only write Oxc configs, so the consumer ends up
                // using Oxc for whichever kinds were migrated. Add those deps to
                // the root package.json when every project shares the same tool
                // set, otherwise to each migrated project (respecting scope).
                const selectionFor = (dir: string): ToolingSelection => {
                    const migrated = results
                        .filter(entry => entry.dir === dir)
                        .map(entry => entry.result);
                    return {
                        ...(migrated.some(entry => entry.oxfmt !== undefined)
                            ? { fmt: 'oxc' as const }
                            : {}),
                        ...(migrated.some(entry => entry.oxlint !== undefined)
                            ? { lint: 'oxc' as const }
                            : {}),
                    };
                };
                const provision = (dryRun: boolean): void => {
                    const entries = changedDirs
                        .map(dir => ({ dir, selection: selectionFor(dir) }))
                        .filter(entry => entry.selection.fmt || entry.selection.lint);
                    if (entries.length === 0) return;
                    const signature = (selection: ToolingSelection): string =>
                        `${selection.fmt ?? ''}/${selection.lint ?? ''}`;
                    const shared =
                        fs.existsSync(path.join(root, 'package.json')) &&
                        new Set(entries.map(entry => signature(entry.selection))).size === 1;
                    const groups = shared
                        ? [
                              {
                                  cwd: root,
                                  selection: entries[0]!.selection,
                                  dirs: entries.map(entry => entry.dir),
                              },
                          ]
                        : entries.map(entry => ({
                              cwd: entry.dir,
                              selection: entry.selection,
                              dirs: [entry.dir],
                          }));
                    const versions = parseToolVersions(opts.toolVersion as string[] | undefined);
                    for (const group of groups) {
                        const result = ensureToolingDependencies({
                            cwd: group.cwd,
                            root,
                            scope: shared ? 'root' : 'project',
                            selection: group.selection,
                            versions,
                            dryRun,
                        });
                        if (!result.changed) continue;
                        const added = Object.entries(result.added)
                            .map(([name, version]) => `${name}@${version}`)
                            .join(', ');
                        const message = `${dryRun ? 'Would add' : 'Added'} devDependencies: ${added} (${result.scope} package.json).`;
                        for (const { dir, result: migration } of results) {
                            if (!group.dirs.includes(dir)) continue;
                            migration.notes = [...(migration.notes ?? []), message];
                        }
                    }
                };
                provision(!write);

                // `--write` also regenerates the toolchain-managed files (the
                // post-migration sync), so a migrated project is immediately
                // consistent — eg. the `vite.config.ts` shim after folding a
                // hand-written config. `--ignore-managed-files` skips the whole
                // sync; `--ignore-changelog` drops the `changelog` task from it.
                const postSync = async (): Promise<void> => {
                    if (
                        !write ||
                        changedDirs.length === 0 ||
                        opts.ignoreManagedFiles ||
                        !context.syncTasks?.length
                    ) {
                        return;
                    }
                    const tasks = opts.ignoreChangelog
                        ? context.syncTasks.filter(task => task.name !== 'changelog')
                        : context.syncTasks;
                    for (const dir of changedDirs) {
                        const loaded = await loadToolchainConfig(dir);
                        if (!opts.json) logger.info(`${prefix(dir)}regenerating managed files.`);
                        await runSync({
                            tasks,
                            cwd: dir,
                            projectType: loaded.projectType,
                            config: loaded.config,
                            ownConfig: loaded.ownConfig,
                            tokens: loaded.tokens,
                            quiet: opts.json === true,
                        });
                    }
                };

                if (opts.json) {
                    await postSync();
                    logger.raw(
                        JSON.stringify(
                            results.map(r => r.result),
                            null,
                            4
                        )
                    );
                    return;
                }
                for (const { dir, result } of results) {
                    logger.info(
                        `${prefix(dir)}${result.from} -> ${result.to} ${write ? 'wrote' : 'would write'}`
                    );
                    for (const file of result.written)
                        logger.info(`  ${write ? '+' : '?'} ${file}`);
                    for (const file of result.removed ?? [])
                        logger.info(`  ${write ? '-' : '?'} ${file}`);
                    for (const note of result.notes ?? []) logger.info(`  ${note}`);
                    if (result.unmapped?.length) {
                        logger.info(`  unmapped (${result.unmapped.length}):`);
                        for (const item of result.unmapped.slice(0, 25))
                            logger.info(`    - ${item.source}: ${item.reason}`);
                    }
                }
                if (!write && changedDirs.length > 0 && !opts.ignoreManagedFiles) {
                    logger.info(
                        'managed files are regenerated after --write; pass --ignore-managed-files to skip.'
                    );
                }
                await postSync();
                if (!write) logger.info('dry-run — re-run with --write to apply.');
            },
        }),
        defineCliCommand({
            name: 'migrate list',
            description: 'List the registered migrations and whether each is detected.',
            options: [
                { flags: '--cwd <dir>', description: 'Project root (default: cwd).' },
                { flags: '--json', description: 'Print as JSON.' },
            ],
            run: (opts, context) => {
                const cwd = (opts.cwd as string | undefined) ?? context.cwd;
                const infos = listMigrations(cwd);
                if (opts.json) {
                    logger.raw(JSON.stringify(infos, null, 4));
                    return;
                }
                for (const info of infos) {
                    logger.info(
                        `  ${info.id.padEnd(16)} ${info.from} -> ${info.to}  [${info.detected ? 'detected' : 'not found'}]`
                    );
                    logger.info(`    ${info.description}`);
                }
            },
        }),
    ];
}
