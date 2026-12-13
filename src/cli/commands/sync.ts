import fs from 'node:fs';
import path from 'node:path';

import {
    buildProjectGraph,
    loadToolchainConfig,
    orderProjects,
    reportConfigError,
    runSync,
    runWatch,
    warnUnmanagedProject,
    writeProjectGraph,
} from '@deltabox/toolchain/core';
import { sectionConfig } from '@deltabox/toolchain/shared/config';
import { canShowSpinner, logger, withSpinner } from '@deltabox/toolchain/shared/node';

import { defaultSyncTasks } from '../../sync.js';
import { configLoaderOptions, getConfigSelection } from '../config-selection.js';
import { rootCliProgram } from '../engine.js';
import { baseOptions, watchOptions } from './shared.js';

/** `dbx sync` — regenerate managed files (single, recursive, or watch). */
export function syncCommand() {
    const {
        commands: [command],
    } = rootCliProgram.create(cmd => [
        cmd('sync')
            .description('Regenerate every managed file from dbx.config.*.')
            .globalOptions(baseOptions)
            .option({
                flags: '--check',
                description: 'Do not write; fail if files are out of date.',
            })
            .option({ flags: '--watch', description: 'Keep running and re-sync on change.' })
            .option({
                flags: '--recursive',
                description:
                    'Sync every managed project in dependency order (nested workspaces included; configless projects only with --configless).',
            })
            .option({
                flags: '--force',
                description: 'Run even when no dbx.config.* is present.',
            })
            .option({
                flags: '--only <tasks>',
                description: 'Only run the named sync task(s), comma-separated (eg. `tsconfig`).',
            })
            .option({
                flags: '--json',
                description: 'Print the sync result (including removed files) as JSON.',
            })
            .run(async ({ config, values: opts, context }) => {
                const json = Boolean(opts.json);
                const quiet = Boolean(opts.quiet) || json;
                const check = Boolean(opts.check);
                const only =
                    typeof opts.only === 'string'
                        ? opts.only
                              .split(',')
                              .map(name => name.trim())
                              .filter(Boolean)
                        : undefined;
                const format = sectionConfig(config)?.format;

                if (opts.recursive && opts.watch) {
                    throw new Error(
                        '`--recursive` cannot be combined with `--watch` yet; run `dbx watch` in each project instead.'
                    );
                }
                if (opts.watch && opts.check) {
                    throw new Error(
                        '`--check` cannot be combined with `--watch`; `watch` always writes the files.'
                    );
                }
                if (opts.watch && opts.json) {
                    throw new Error(
                        '`--json` cannot be combined with `--watch`; watch is a live loop.'
                    );
                }

                if (context.configError) {
                    if (json) {
                        logger.raw(
                            JSON.stringify(
                                { results: [], upToDate: false, error: context.configError },
                                null,
                                4
                            )
                        );
                    } else {
                        logger.error(context.configError);
                    }
                    process.exitCode = 1;
                    return;
                }

                if (opts.recursive) {
                    const graph = buildProjectGraph(context.cwd);
                    if (!check) writeProjectGraph(context.cwd, graph);
                    const results: {
                        dir: string;
                        result: Awaited<ReturnType<typeof runSync>>;
                    }[] = [];
                    const failures: { dir: string; error: string }[] = [];
                    const selection = getConfigSelection();
                    // Order every project (not only the config-bearing ones) so an
                    // opted-in configless workspace still syncs after its dependencies.
                    // The root runs last: its tsconfig/auto tasks aggregate the
                    // workspace metadata, so later workspace writes must not undo it.
                    const ordered = orderProjects(graph.projects);
                    const rootIndex = ordered.indexOf('.');
                    if (rootIndex >= 0) ordered.push(...ordered.splice(rootIndex, 1));
                    const label = (relDir: string): string =>
                        relDir === '.' ? 'the root' : relDir;
                    const outOfDate = (): number =>
                        results.filter(entry => !entry.result.upToDate).length;
                    const written = (): number =>
                        results.reduce((total, entry) => total + entry.result.written.length, 0);
                    const summary = (): string =>
                        check
                            ? `Checked ${results.length} project(s)${
                                  outOfDate() > 0 ? `, ${outOfDate()} out of date` : ''
                              }.`
                            : `Synced ${results.length} project(s) (${written()} file(s) written).`;
                    // A non-TTY/CI run has no spinner to carry the summary, so
                    // print it explicitly instead of finishing silently.
                    const showSpinner = !quiet && canShowSpinner();

                    // One spinner for the whole walk: the per-project task lines
                    // are suppressed (the graph can have dozens of projects) and
                    // the spinner message tracks the current one.
                    await withSpinner(
                        async progress => {
                            for (const relDir of ordered) {
                                progress.message(`Syncing ${label(relDir)}...`);
                                const dir = path.resolve(context.cwd, relDir);
                                const loaded = await loadToolchainConfig(
                                    dir,
                                    configLoaderOptions(selection)
                                );
                                if (loaded.error) {
                                    reportConfigError(dir, loaded.error);
                                    failures.push({ dir: relDir, error: loaded.error });
                                    process.exitCode = 1;
                                    continue;
                                }
                                // A configless project is skipped unless it was opted in.
                                if (!loaded.managed) {
                                    // The graph matched a config here, so skipping it is an
                                    // error the user must see (and only once per project).
                                    if (graph.dbxProjects.some(project => project.dir === relDir)) {
                                        warnUnmanagedProject(dir, label(relDir));
                                    }
                                    continue;
                                }
                                try {
                                    const result = await runSync({
                                        tasks: defaultSyncTasks(),
                                        only,
                                        cwd: dir,
                                        projectType: loaded.projectType,
                                        config: loaded.config,
                                        ownConfig: loaded.ownConfig,
                                        tokens: loaded.tokens,
                                        ...(loaded.plugin ? { plugin: true } : {}),
                                        check,
                                        quiet,
                                        // The spinner reports progress; the per-task
                                        // detail would repeat the same block per project.
                                        log: () => {},
                                        ...(format !== undefined ? { format } : {}),
                                    });
                                    results.push({ dir: relDir, result });
                                    if (check && !result.upToDate) process.exitCode = 1;
                                } catch (cause) {
                                    const message =
                                        cause instanceof Error ? cause.message : String(cause);
                                    reportConfigError(dir, message);
                                    failures.push({ dir: relDir, error: message });
                                    process.exitCode = 1;
                                }
                            }
                        },
                        {
                            start: 'Syncing projects...',
                            success: summary,
                            enabled: showSpinner,
                        }
                    );
                    if (!showSpinner && !quiet) logger.success(summary());

                    // `--check` details are suppressed with the task logs above;
                    // print only the projects that actually drifted.
                    if (check && !quiet) {
                        for (const entry of results) {
                            if (entry.result.upToDate) continue;
                            const prefix = entry.dir === '.' ? '' : `${entry.dir}/`;
                            logger.info(`${label(entry.dir)} is out of date:`);
                            for (const file of entry.result.changed) {
                                logger.info(`  M ${prefix}${file}`);
                            }
                            for (const file of entry.result.removed) {
                                logger.info(`  D ${prefix}${file}`);
                            }
                        }
                    }

                    const unmanaged = check && results.length === 0 && graph.projects.length > 0;
                    if (unmanaged) {
                        logger.error('no managed projects found; nothing to sync.');
                        process.exitCode = 1;
                    }
                    if (json) {
                        const error =
                            failures.length > 0
                                ? failures
                                      .map(entry =>
                                          entry.dir === '.'
                                              ? entry.error
                                              : `${entry.dir}: ${entry.error}`
                                      )
                                      .join('; ')
                                : unmanaged
                                  ? 'no managed projects found'
                                  : undefined;
                        logger.raw(
                            JSON.stringify(
                                {
                                    results,
                                    ...(error !== undefined
                                        ? {
                                              upToDate: false,
                                              error,
                                              ...(failures.length > 0 ? { failures } : {}),
                                          }
                                        : {}),
                                },
                                null,
                                4
                            )
                        );
                    }
                    return;
                }

                if (!context.managed && !opts.force && !context.noConfig) {
                    const message =
                        'no dbx config or plugin found here; nothing to sync (use --force to run anyway, or --configless to manage configless projects).';
                    // A directory that looks like a project must not pass a check
                    // silently just because nothing is managed.
                    const looksLikeProject = fs.existsSync(path.join(context.cwd, 'package.json'));
                    if (check && looksLikeProject) {
                        logger.error(message);
                        process.exitCode = 1;
                    } else {
                        logger.warn(message);
                    }
                    if (json) {
                        logger.raw(
                            JSON.stringify(
                                {
                                    results: [],
                                    upToDate: !(check && looksLikeProject),
                                    ...(check && looksLikeProject ? { error: message } : {}),
                                },
                                null,
                                4
                            )
                        );
                    }
                    return;
                }

                if (opts.watch) {
                    await runWatch({
                        ...watchOptions(context),
                        only,
                        quiet,
                        ...(format !== undefined ? { format } : {}),
                    });
                    return;
                }

                let result: Awaited<ReturnType<typeof runSync>>;
                try {
                    result = await withSpinner(
                        () =>
                            runSync({
                                ...watchOptions(context),
                                only,
                                check,
                                quiet,
                                ...(format !== undefined ? { format } : {}),
                            }),
                        {
                            start: 'Syncing...',
                            success: 'Synced.',
                            enabled: quiet ? false : undefined,
                        }
                    );
                } catch (cause) {
                    // `--json` must always produce a machine-readable envelope,
                    // including failures raised after the config loaded (eg. a
                    // missing tooling dependency).
                    if (!json) throw cause;
                    const message = cause instanceof Error ? cause.message : String(cause);
                    logger.raw(
                        JSON.stringify({ results: [], upToDate: false, error: message }, null, 4)
                    );
                    process.exitCode = 1;
                    return;
                }
                if (check && !result.upToDate) process.exitCode = 1;

                // Keep the project graph fresh for the IDE/other tools (`--check`
                // must not write anything).
                if (!check) {
                    try {
                        writeProjectGraph(context.cwd, buildProjectGraph(context.cwd));
                    } catch {
                        // best-effort
                    }
                }
                if (json) logger.raw(JSON.stringify(result, null, 4));
            }),
    ]);
    return command;
}
