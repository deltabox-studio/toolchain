import {
    regenerateEnabled,
    resolveChangelogConfig,
    resolveCiConfig,
    resolveToolchainEnabled,
} from '@deltabox/toolchain/shared/config';
import { logger, withSpinner } from '@deltabox/toolchain/shared/node';
import { defineCliCommand, type ToolchainConfig } from '@deltabox/toolchain/shared/types';

import { runWorkflows, workflowTargets } from '../run-workflows.js';
import { runChangelogAsync } from '../run.js';

/**
 * Whether `dbx changelog` should write. The manual command is configured by
 * `toolchain.changelog`, with `ci.changelog` as the CI-side layer; either
 * section enables it, and either can opt out with `regenerate: false`.
 */
export function changelogRegenerateEnabled(config?: ToolchainConfig): boolean {
    if (regenerateEnabled(config?.changelog)) return true;
    const ciChangelog = resolveCiConfig(config)?.changelog;
    // A vendor workflow string still configures the CI-side changelog.
    if (typeof ciChangelog === 'string') return true;
    return regenerateEnabled(
        ciChangelog as { enabled?: boolean; regenerate?: boolean } | undefined
    );
}

/** Build the changelog commands (`changelog`, `workflow`). */
export function changelogCommands() {
    return [
        defineCliCommand({
            name: 'workflow',
            description:
                'Trigger generated workflows with their vendor CLI (`gh`, `glab` or `az`).',
            args: [
                {
                    name: 'workflows',
                    description:
                        'Workflow ids, custom ids, or file names (default: every enabled workflow).',
                    variadic: true,
                    required: false,
                },
            ],
            options: [
                { flags: '--cwd <dir>', description: 'Project root (default: cwd).' },
                { flags: '--ref <ref>', description: 'Git ref to run the workflow on.' },
                { flags: '--gh <cmd>', description: 'The gh executable (default: gh).' },
                { flags: '--glab <cmd>', description: 'The glab executable (default: glab).' },
                { flags: '--az <cmd>', description: 'The az executable (default: az).' },
                {
                    flags: '--list',
                    description: 'List the enabled workflows (and where they are written).',
                },
                { flags: '--json', description: 'With --list: print the workflows as JSON.' },
            ],
            run: async (opts, context) => {
                if (opts.list) {
                    const targets = workflowTargets(context.config);
                    if (opts.json) {
                        logger.raw(JSON.stringify(targets, null, 4));
                        return;
                    }
                    if (targets.length === 0) {
                        logger.info('no workflows are enabled.');
                        return;
                    }
                    for (const target of targets) {
                        logger.info(
                            `  ${target.id.padEnd(20)} ${target.path} [${target.provider}]`
                        );
                    }
                    return;
                }
                const raw = opts.workflows;
                const workflows = Array.isArray(raw)
                    ? (raw as string[])
                    : raw
                      ? [String(raw)]
                      : undefined;
                const result = await runWorkflows({
                    cwd: (opts.cwd as string | undefined) ?? context.cwd,
                    config: context.config,
                    ...(workflows ? { workflows } : {}),
                    ...(opts.ref ? { ref: opts.ref as string } : {}),
                    ...(opts.gh ? { gh: opts.gh as string } : {}),
                    ...(opts.glab ? { glab: opts.glab as string } : {}),
                    ...(opts.az ? { az: opts.az as string } : {}),
                });
                let failed = false;
                for (const workflow of result.ran) {
                    if (workflow.error) {
                        failed = true;
                        logger.error(`${workflow.file}: ${workflow.error}`);
                    } else if (workflow.code === 0) {
                        logger.info(`triggered ${workflow.file} [${workflow.provider}]`);
                    } else {
                        failed = true;
                        logger.error(`${workflow.file} exited ${workflow.code}`);
                    }
                }
                if (failed) process.exitCode = 1;
            },
        }),
        defineCliCommand({
            name: 'changelog',
            description:
                'Scan commits, derive the semver bump and update the CHANGELOG.md files + versions.',
            options: [
                { flags: '--range <range>', description: 'Git revision range to scan.' },
                { flags: '--dry-run', description: 'Print the proposed entry without writing.' },
                { flags: '--version <semver>', description: 'Override the version.' },
                {
                    flags: '--base-version <semver>',
                    description: 'Bump from this version instead.',
                },
                {
                    flags: '--release-body <semver>',
                    description: 'Print the release body for this version and exit.',
                },
                {
                    flags: '--release-group',
                    description:
                        'Group every version since the previous published release into the body.',
                },
                {
                    flags: '--no-release-group',
                    description: 'Disable release grouping configured in the changelog config.',
                },
                {
                    flags: '--release-since <version>',
                    description: 'Group from this version/tag instead of the released boundary.',
                },
                {
                    flags: '--release-include-prereleases',
                    description: 'Let prerelease versions bound the grouped release body.',
                },
                {
                    flags: '--processing-method <method>',
                    description: '`latest` (default), `all`, or a git range.',
                },
                { flags: '--format-only', description: 'Only regroup existing changelogs.' },
                {
                    flags: '--release-body-wrap',
                    description: 'Wrap the generated entry as a `**Release notes**` details block.',
                },
                {
                    flags: '--intro <text>',
                    description: 'Inline intro text for the new changelog entry.',
                },
                {
                    flags: '--intro-file <file>',
                    description: 'Read the new entry intro text from a file.',
                },
                {
                    flags: '--outro <text>',
                    description: 'Inline outro text for the new changelog entry.',
                },
                {
                    flags: '--outro-file <file>',
                    description: 'Read the new entry outro text from a file.',
                },
                {
                    flags: '--no-package-changes-section',
                    description: 'Skip the package-changes footer.',
                },
            ],
            run: async (opts, context) => {
                const argv: string[] = [];
                if (opts.range) argv.push('--range', String(opts.range));
                if (opts.dryRun) argv.push('--dry-run');
                if (opts.version) argv.push('--version', String(opts.version));
                if (opts.baseVersion) argv.push('--base-version', String(opts.baseVersion));
                if (opts.releaseBody) {
                    argv.push('--release-body', String(opts.releaseBody));
                }
                if (opts.releaseGroup === true) argv.push('--release-group');
                if (opts.releaseGroup === false) argv.push('--no-release-group');
                if (opts.releaseSince) {
                    argv.push('--release-since', String(opts.releaseSince));
                }
                if (opts.releaseIncludePrereleases) argv.push('--release-include-prereleases');
                if (opts.processingMethod) {
                    argv.push('--processing-method', String(opts.processingMethod));
                }
                if (opts.formatOnly) argv.push('--format-only');
                if (opts.releaseBodyWrap) argv.push('--release-body-wrap');
                if (opts.intro) argv.push('--intro', String(opts.intro));
                if (opts.introFile) argv.push('--intro-file', String(opts.introFile));
                if (opts.outro) argv.push('--outro', String(opts.outro));
                if (opts.outroFile) argv.push('--outro-file', String(opts.outroFile));
                if (opts.packageChangesSection === false) {
                    argv.push('--no-package-changes-section');
                }
                await withSpinner(
                    async () => {
                        await runChangelogAsync(argv, resolveChangelogConfig(context.config), {
                            enabled: resolveToolchainEnabled(context.config).enabled,
                            regenerate: changelogRegenerateEnabled(context.config),
                            hooks: context.config.hooks,
                        });
                    },
                    {
                        start: 'Generating the changelog...',
                        success: 'Generated the changelog.',
                    }
                );
            },
        }),
    ];
}
