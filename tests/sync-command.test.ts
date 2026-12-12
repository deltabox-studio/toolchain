import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from 'vite-plus/test';

import { resetProjectConfigWarnings } from '@deltabox/toolchain/core';
import { logger } from '@deltabox/toolchain/shared/node';
import { type ToolchainCommandContext } from '@deltabox/toolchain/shared/types';

import { syncCommand } from '../src/cli/commands/sync.js';
import { watchCommand } from '../src/cli/commands/watch.js';

function tmp(): string {
    return fs.mkdtempSync(path.join(os.tmpdir(), 'dbx-sync-cli-'));
}

function context(cwd: string): ToolchainCommandContext {
    return { cwd, projectType: 'project', config: {}, tokens: {}, managed: false };
}

describe('sync command without a managed config', () => {
    const originalExitCode = process.exitCode;

    afterEach(() => {
        process.exitCode = originalExitCode;
        vi.restoreAllMocks();
    });

    it('fails --check and still emits a JSON envelope', async () => {
        const cwd = tmp();
        fs.writeFileSync(path.join(cwd, 'package.json'), '{"name":"app"}\n');
        const raw = vi.spyOn(logger, 'raw').mockImplementation(() => {});
        vi.spyOn(logger, 'error').mockImplementation(() => {});
        vi.spyOn(logger, 'warn').mockImplementation(() => {});

        await syncCommand().run?.({ check: true, json: true }, context(cwd));

        expect(process.exitCode).toBe(1);
        expect(raw).toHaveBeenCalledTimes(1);
        const printed = JSON.parse(raw.mock.calls[0]![0] as string) as {
            results: unknown[];
            upToDate: boolean;
        };
        expect(printed.results).toEqual([]);
        expect(printed.upToDate).toBe(false);
    });

    it('passes a check outside a project-shaped directory', async () => {
        const cwd = tmp();
        vi.spyOn(logger, 'raw').mockImplementation(() => {});
        vi.spyOn(logger, 'error').mockImplementation(() => {});
        const warn = vi.spyOn(logger, 'warn').mockImplementation(() => {});

        await syncCommand().run?.({ check: true, json: true }, context(cwd));

        expect(process.exitCode).not.toBe(1);
        expect(warn).toHaveBeenCalled();
    });

    it('emits a JSON error envelope when the config failed to load', async () => {
        const cwd = tmp();
        const raw = vi.spyOn(logger, 'raw').mockImplementation(() => {});
        const error = vi.spyOn(logger, 'error').mockImplementation(() => {});

        await syncCommand().run?.(
            { json: true },
            { ...context(cwd), configError: 'cannot import dbx.config.ts' }
        );

        expect(process.exitCode).toBe(1);
        expect(error).not.toHaveBeenCalled();
        expect(raw).toHaveBeenCalledTimes(1);
        const printed = JSON.parse(raw.mock.calls[0]![0] as string) as {
            results: unknown[];
            upToDate: boolean;
            error: string;
        };
        expect(printed).toEqual({
            results: [],
            upToDate: false,
            error: 'cannot import dbx.config.ts',
        });
    });

    it('emits a JSON error envelope when a sync task throws', async () => {
        const cwd = tmp();
        fs.writeFileSync(path.join(cwd, 'package.json'), '{"name":"app"}\n');
        const raw = vi.spyOn(logger, 'raw').mockImplementation(() => {});
        vi.spyOn(logger, 'error').mockImplementation(() => {});
        vi.spyOn(logger, 'warn').mockImplementation(() => {});

        await syncCommand().run?.(
            { json: true },
            {
                ...context(cwd),
                managed: true,
                config: { lint: { oxc: { rules: { 'no-console': 'warn' } } } },
            }
        );

        expect(process.exitCode).toBe(1);
        expect(raw).toHaveBeenCalledTimes(1);
        const printed = JSON.parse(raw.mock.calls[0]![0] as string) as {
            results: unknown[];
            upToDate: boolean;
            error: string;
        };
        expect(printed.results).toEqual([]);
        expect(printed.upToDate).toBe(false);
        expect(printed.error).toMatch(/linter dependency/i);
    });
});

describe('sync command flag combinations', () => {
    it('infers runtime option values on the returned command', () => {
        const command = syncCommand();
        type Args = Parameters<typeof command.run>[0];
        expectTypeOf<Args['check']>().toEqualTypeOf<boolean | undefined>();
        expectTypeOf<Args['recursive']>().toEqualTypeOf<boolean | undefined>();
        expectTypeOf<Args['only']>().toEqualTypeOf<string | undefined>();
    });

    it('derives config-backed format flags from the sync schema', () => {
        const flags = (syncCommand().options ?? []).map(option => option.flags);
        expect(flags).toEqual(
            expect.arrayContaining([
                '--no-format',
                '--no-format-fix',
                '--format-command <value>',
                '--format-exclude <value...>',
            ])
        );
        // Runtime-only flags stay explicit.
        expect(flags).toContain('--check');
        expect(flags).toContain('--recursive');
    });

    it('derives watch flags from the watch schema', () => {
        const flags = (watchCommand().options ?? []).map(option => option.flags);
        expect(flags).toEqual(
            expect.arrayContaining(['--debounce <value>', '--exclude <value...>', '--no-gitignore'])
        );
        expect(flags).toContain('--list');
    });

    it('rejects --recursive with --watch instead of ignoring --watch', async () => {
        const cwd = tmp();
        await expect(
            syncCommand().run?.({ recursive: true, watch: true }, context(cwd))
        ).rejects.toThrow(/--recursive.*--watch/);
    });
});

describe('sync --recursive project diagnostics', () => {
    const originalExitCode = process.exitCode;

    beforeEach(() => {
        resetProjectConfigWarnings();
    });

    afterEach(() => {
        process.exitCode = originalExitCode;
        resetProjectConfigWarnings();
        vi.restoreAllMocks();
    });

    it('warns once when a graph project is not managed', async () => {
        const cwd = tmp();
        fs.writeFileSync(path.join(cwd, 'package.json'), '{"name":"root"}\n');
        const app = path.join(cwd, 'packages', 'app');
        fs.mkdirSync(app, { recursive: true });
        fs.writeFileSync(path.join(app, 'package.json'), '{"name":"app"}\n');
        // Matches the plugin source check, but exports no dbx plugin descriptor.
        fs.writeFileSync(path.join(app, 'vite.config.mjs'), '// dbx(\nexport default {};\n');

        const warn = vi.spyOn(logger, 'warn').mockImplementation(() => {});

        await syncCommand().run?.({ recursive: true, quiet: true }, context(cwd));

        const messages = warn.mock.calls.map(call => call[0]);
        expect(messages.filter(message => message?.includes('packages/app'))).toHaveLength(1);

        // A second pass in the same process must not repeat the warning.
        warn.mockClear();
        await syncCommand().run?.({ recursive: true, quiet: true }, context(cwd));
        expect(warn).not.toHaveBeenCalledWith(expect.stringContaining('packages/app'));
    });

    it('reports a broken plugin config once', async () => {
        const cwd = tmp();
        fs.writeFileSync(path.join(cwd, 'package.json'), '{"name":"root"}\n');
        const app = path.join(cwd, 'packages', 'app');
        fs.mkdirSync(app, { recursive: true });
        fs.writeFileSync(path.join(app, 'package.json'), '{"name":"app"}\n');
        fs.writeFileSync(
            path.join(app, 'vite.config.mjs'),
            '// dbx(\nthrow new Error("broken plugin config");\n'
        );

        const error = vi.spyOn(logger, 'error').mockImplementation(() => {});

        await syncCommand().run?.({ recursive: true, quiet: true }, context(cwd));
        expect(process.exitCode).toBe(1);
        expect(error).toHaveBeenCalledTimes(1);
        expect(error.mock.calls[0]?.[0]).toContain('broken plugin config');

        // The project is loaded again on the next walk; do not repeat the error.
        error.mockClear();
        await syncCommand().run?.({ recursive: true, quiet: true }, context(cwd));
        expect(error).not.toHaveBeenCalled();
    });

    it('includes nested config failures in the JSON envelope', async () => {
        const cwd = tmp();
        fs.writeFileSync(
            path.join(cwd, 'package.json'),
            JSON.stringify({ name: 'root', private: true, workspaces: ['packages/*'] })
        );
        fs.writeFileSync(
            path.join(cwd, 'dbx.config.json'),
            JSON.stringify({ toolchain: { project: { name: 'root' } } })
        );
        const good = path.join(cwd, 'packages', 'good');
        const bad = path.join(cwd, 'packages', 'bad');
        fs.mkdirSync(good, { recursive: true });
        fs.mkdirSync(bad, { recursive: true });
        fs.writeFileSync(path.join(good, 'package.json'), '{"name":"good"}\n');
        fs.writeFileSync(
            path.join(good, 'dbx.config.json'),
            JSON.stringify({ toolchain: { project: { name: 'good' } } })
        );
        fs.writeFileSync(path.join(bad, 'package.json'), '{"name":"bad"}\n');
        fs.writeFileSync(
            path.join(bad, 'dbx.config.json'),
            '{ "toolchain": { "project": { "name": "bad" },'
        );

        const raw = vi.spyOn(logger, 'raw').mockImplementation(() => {});
        vi.spyOn(logger, 'error').mockImplementation(() => {});

        await syncCommand().run?.({ recursive: true, check: true, json: true }, context(cwd));

        expect(process.exitCode).toBe(1);
        expect(raw).toHaveBeenCalledTimes(1);
        const printed = JSON.parse(raw.mock.calls[0]![0] as string) as {
            results: { dir: string }[];
            upToDate: boolean;
            error: string;
            failures: { dir: string; error: string }[];
        };
        expect(printed.upToDate).toBe(false);
        expect(printed.error).toContain('packages/bad');
        expect(printed.failures).toEqual([{ dir: 'packages/bad', error: expect.any(String) }]);
    });
});
