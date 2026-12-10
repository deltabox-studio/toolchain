import { logger, withSpinner } from '@deltabox/toolchain/shared/node';
import { defineCliCommand } from '@deltabox/toolchain/shared/types';

import { cleanup } from '../cleanup.js';

/**
 * The cleanup commands (`cleanup`, `cleanup turbo`). The working directory
 * comes from `context.cwd` (the root the config was loaded from).
 */
export function cleanupCommands() {
    return [
        defineCliCommand({
            name: 'cleanup',
            description: 'Remove build artifacts (*.tsbuildinfo, dist/).',
            options: [
                { flags: '--cwd <dir>', description: 'Directory to clean (default: cwd).' },
                { flags: '--pattern <glob...>', description: 'Override the match globs.' },
                { flags: '--json', description: 'Print the removed paths as JSON.' },
            ],
            run: async (opts, context) => {
                const patterns =
                    Array.isArray(opts.pattern) && opts.pattern.length
                        ? (opts.pattern as string[])
                        : ['**/*.tsbuildinfo', '**/dist/'];
                const removed = await withSpinner(
                    async () =>
                        cleanup('build', patterns, { cwd: context.cwd, silent: !!opts.json }),
                    {
                        start: 'Removing build artifacts...',
                        success: 'Removed build artifacts.',
                    }
                );
                if (opts.json) logger.raw(JSON.stringify({ removed }, null, 4));
            },
        }),
        defineCliCommand({
            name: 'cleanup turbo',
            description: 'Remove the turbo cache (.turbo/).',
            options: [
                { flags: '--cwd <dir>', description: 'Directory to clean (default: cwd).' },
                { flags: '--json', description: 'Print the removed paths as JSON.' },
            ],
            run: async (opts, context) => {
                const removed = await withSpinner(
                    async () =>
                        cleanup('turbo cache', ['**/.turbo/'], {
                            cwd: context.cwd,
                            silent: !!opts.json,
                        }),
                    {
                        start: 'Removing the turbo cache...',
                        success: 'Removed the turbo cache.',
                    }
                );
                if (opts.json) logger.raw(JSON.stringify({ removed }, null, 4));
            },
        }),
    ];
}
