import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { describe, expect, it, vi } from 'vite-plus/test';

import { addProjectProviderRegistry } from '@deltabox/toolchain/core';
import { getLogOverrides, logger, setLogOverrides } from '@deltabox/toolchain/shared/node';
import { type CliCommand } from '@deltabox/toolchain/shared/types';

import { projectsCommand } from '../src/cli/commands/projects.js';
import { providerPassthroughCommands } from '../src/cli/commands/providers.js';
import { extractConfigSelection } from '../src/cli/config-selection.js';
import { withDogfoodGroups } from '../src/cli/groups.js';
import {
    builtinCommands,
    createCli,
    extractLogOptions,
    extractUpdateCheck,
    MACHINE_OUTPUT_COMMANDS,
    runCli,
    suppressesUpdateNotice,
    withDefaultVite,
} from '../src/cli/index.js';
import { isPassthroughCommand, setPassthroughCommand } from '../src/cli/register.js';
import { isNewer } from '../src/cli/update-check.js';
import {
    applyReplacementsDeep,
    camelCase,
    deepMerge,
    kebabCase,
    pascalCase,
    sort,
} from '../src/index.js';
import { defaultSyncTasks, selectSyncTasks, versionSyncTask } from '../src/sync.js';
import { toolchainVersions } from '../src/versions.js';

describe('root API re-exports', () => {
    it('exposes shared helpers from the root', () => {
        expect(camelCase('foo bar')).toBe('fooBar');
        expect(kebabCase('fooBar')).toBe('foo-bar');
        expect(pascalCase('foo bar')).toBe('FooBar');
        expect(sort({ b: 1, a: 2 })).toEqual({ a: 2, b: 1 });
        expect(deepMerge({ a: { b: 1 } } as any, { a: { c: 2 } })).toEqual({ a: { b: 1, c: 2 } });
        expect(applyReplacementsDeep('{{x}}', { x: 'y' })).toBe('y');
    });
});

describe('dbx sync task selection', () => {
    it('selects tasks by name and rejects unknown ones', () => {
        const tasks = defaultSyncTasks();
        expect(selectSyncTasks(tasks, ['tsconfig']).map(task => task.name)).toEqual(['tsconfig']);
        expect(selectSyncTasks(tasks, ['tsconfig', 'vite']).map(task => task.name)).toEqual([
            'tsconfig',
            'vite',
        ]);
        expect(() => selectSyncTasks(tasks, ['nope'])).toThrow(/unknown sync task/);
    });
});

describe('dbx CLI', () => {
    it('registers the built-in commands', () => {
        const names = builtinCommands().map(c => c.name);
        expect(names).toContain('projects');
        expect(names).toContain('sync');
        expect(names).toContain('watch');
        expect(names).toContain('tsconfig');
        expect(names).toContain('cleanup');
        expect(names).toContain('cleanup turbo');
        expect(names).toContain('changelog');
        expect(names).toContain('skills');
        expect(names).toContain('version');
        expect(names).toContain('project init');
        expect(names).toContain('fmt');
        expect(names).toContain('lint');
    });

    it('does not register the consumer-bound config commands', () => {
        // Deliberate: `configCommands()` needs a consumer `ConfigEngine`, so the
        // root CLI never exposes a `config:*` group. A project registers them
        // on its own program instead.
        const names = builtinCommands().map(c => c.name);
        expect(names.some(name => name.startsWith('config '))).toBe(false);
    });

    it('builds a program with the expected subcommands', () => {
        const program = createCli();
        const registered = program.commands.map(c => c.name);
        expect(registered).toEqual(
            expect.arrayContaining([
                'projects',
                'sync',
                'watch',
                'tsconfig',
                'cleanup',
                'cleanup turbo',
                'changelog',
            ])
        );
        expect(program.formatHelp()).toContain('Usage:');
        expect(program.formatHelp()).toContain('dbx');
    });

    it('groups built-in commands by default', () => {
        const grouped = createCli().formatHelp();
        expect(grouped).toContain('Vite+ commands:');
        expect(grouped.slice(grouped.indexOf('Vite+ commands:'))).toContain('vite build');

        const flat = createCli({ groups: false }).formatHelp();
        expect(flat).not.toContain('Vite+ commands:');
        expect(flat).toContain('vite build');
    });

    it('disables explicit groups through createCli options', () => {
        const commands = [
            {
                name: 'serve',
                description: 'Serve.',
                group: 'Server',
                options: [
                    { flags: '--port <value>', description: 'Port.' },
                    { flags: '--trace', description: 'Trace.', group: 'Diagnostics' },
                ],
                run: () => {},
            },
        ];

        const flat = createCli(commands, { groups: false });
        expect(flat.formatHelp()).not.toContain('Server commands:');
        expect(flat.formatHelp('serve')).not.toContain('Diagnostics options:');
        expect(flat.formatHelp('serve')).toContain('--trace');

        const explicit = createCli(commands, { groups: { auto: false } });
        expect(explicit.formatHelp()).toContain('Server commands:');
        expect(explicit.formatHelp('serve')).toContain('Diagnostics options:');
    });

    it('flattens command groups through runCli RootCliOptions', async () => {
        const write = vi.spyOn(logger, 'write').mockImplementation(() => {});
        const helpText = (): string =>
            write.mock.calls
                .filter(([channel]) => channel === 'out')
                .map(([, text]) => text)
                .join('');
        try {
            await runCli(['node', 'dbx', '--help'], { groups: false });
            expect(helpText()).not.toContain('Vite+ commands:');
            expect(helpText()).toContain('vite build');

            // Explicit dogfood groups survive `auto: false`; only derived groups stop.
            write.mockClear();
            await runCli(['node', 'dbx', '--help'], { groups: { auto: false } });
            expect(helpText()).toContain('Vite+ commands:');
            expect(helpText()).toContain('vite build');

            write.mockClear();
            await runCli(['node', 'dbx', '--help']);
            expect(helpText()).toContain('Vite+ commands:');
        } finally {
            write.mockRestore();
        }
    });

    it('sorts built-in commands in runCli help with RootCliOptions', async () => {
        const write = vi.spyOn(logger, 'write').mockImplementation(() => {});
        const helpText = (): string =>
            write.mock.calls
                .filter(([channel]) => channel === 'out')
                .map(([, text]) => text)
                .join('')
                .replace(/\u001b\[[0-9;]*m/g, '');
        const lineOf = (text: string, name: string): number => text.indexOf(`\n  ${name} `);
        try {
            await runCli(['node', 'dbx', '--help']);
            const asc = helpText();
            expect(lineOf(asc, 'disable')).toBeLessThan(lineOf(asc, 'enable'));
            expect(lineOf(asc, 'enable')).toBeLessThan(lineOf(asc, 'projects'));
            expect(asc).toContain('Vite+ commands:');

            write.mockClear();
            await runCli(['node', 'dbx', '--help'], { sort: 'desc' });
            const desc = helpText();
            expect(lineOf(desc, 'watch')).toBeLessThan(lineOf(desc, 'sync'));
            expect(lineOf(desc, 'sync')).toBeLessThan(lineOf(desc, 'reset'));
            expect(desc).toContain('Vite+ commands:');

            write.mockClear();
            await runCli(['node', 'dbx', '--help'], { sort: false });
            const off = helpText();
            expect(lineOf(off, 'projects')).toBeLessThan(lineOf(off, 'sync'));
            expect(off).toContain('Vite+ commands:');
        } finally {
            write.mockRestore();
        }
    });

    it('groups the built-in commands like the docs sidebar', () => {
        const groups = Object.fromEntries(
            builtinCommands().map(command => [command.name, command.group])
        );
        expect(groups.sync).toBeUndefined();
        expect(groups['project init']).toBe('Project & templates');
        expect(groups['template list']).toBe('Project & templates');
        expect(groups.tsconfig).toBe('Tooling');
        expect(groups.changelog).toBe('Automation & API');
        expect(groups['mcp serve']).toBe('Agents');
        expect(groups.skills).toBe('Agents');
        expect(groups.vite).toBe('Vite+');
        expect(groups['vite build']).toBe('Vite+');

        const help = createCli().formatHelp();
        const headings = [
            'Project & templates commands:',
            'Tooling commands:',
            'Automation & API commands:',
            'Agents commands:',
            'Vite+ commands:',
        ];
        let previous = help.indexOf('Commands:');
        expect(previous).toBeGreaterThan(-1);
        for (const heading of headings) {
            const index = help.indexOf(heading);
            expect(index, heading).toBeGreaterThan(previous);
            previous = index;
        }
        expect(help.slice(help.indexOf('Project & templates commands:'))).toContain('project init');
        expect(help.slice(help.indexOf('Agents commands:'))).toContain('skills');
        expect(help.slice(help.indexOf('Vite+ commands:'))).toContain('vite build');

        const flat = createCli({ groups: false }).formatHelp();
        for (const heading of headings) expect(flat).not.toContain(heading);
        expect(flat).toContain('project init');
        expect(flat).toContain('vite build');
    });

    it('groups the built-in command options', () => {
        const program = createCli();
        const changelog = program.formatHelp('changelog');
        for (const heading of [
            'Range options:',
            'Release options:',
            'Text options:',
            'Formatting options:',
            'Output options:',
        ]) {
            expect(changelog, heading).toContain(heading);
        }
        expect(changelog).toContain('--release-body');

        const sync = program.formatHelp('sync');
        for (const heading of [
            'Sync options:',
            'Tasks options:',
            'Formatting options:',
            'Output options:',
        ]) {
            expect(sync, heading).toContain(heading);
        }

        const skills = program.formatHelp('skills');
        for (const heading of ['Action options:', 'Target options:', 'Output options:']) {
            expect(skills, heading).toContain(heading);
        }

        // RootCliOptions still disables the dogfood option groups.
        const flat = createCli({ groups: false }).formatHelp('changelog');
        expect(flat).not.toContain('Release options:');
        expect(flat).toContain('--release-body');
    });

    it('preserves explicit dogfood groups and leaves unknown entries flat', () => {
        const input: CliCommand[] = [
            {
                name: 'changelog',
                description: 'Changelog.',
                group: 'Custom',
                options: [{ flags: '--x', description: 'X.', group: 'Explicit' }],
                run: () => {},
            },
            {
                name: 'custom-thing',
                description: 'Custom.',
                options: [{ flags: '--y', description: 'Y.' }],
                run: () => {},
            },
        ];
        const [custom, unknown] = withDogfoodGroups(input);

        expect(custom?.group).toBe('Custom');
        expect(custom?.options?.[0]?.group).toBe('Explicit');
        expect(unknown?.group).toBeUndefined();
        expect(unknown?.options?.[0]?.group).toBeUndefined();
    });

    it('flags provider passthrough commands but not built-ins', () => {
        expect(isPassthroughCommand()).toBe(false);
        setPassthroughCommand(true);
        expect(isPassthroughCommand()).toBe(true);
        setPassthroughCommand(false);
        expect(isPassthroughCommand()).toBe(false);
    });

    it('lets a subcommand reuse a global option name', async () => {
        const seen: unknown[] = [];
        const program = createCli([
            {
                name: 'changelog',
                description: 'fake changelog',
                options: [{ flags: '--version <semver>', description: 'Target version.' }],
                run: opts => {
                    seen.push(opts.version);
                },
            },
        ]);
        await program.invokeAsync(['changelog', '--version', '1.5.0']);
        expect(seen).toEqual(['1.5.0']);
    });

    it('routes hyphenated changelog options to the selected command', async () => {
        // Regression for the Release workflow: `dbx changelog --release-body
        // <semver>` was rejected by the root program as an unknown option.
        const seen: Record<string, unknown>[] = [];
        const commands = builtinCommands().map(command =>
            command.name === 'changelog'
                ? { ...command, run: (values: Record<string, unknown>) => void seen.push(values) }
                : command
        );
        const program = createCli(commands);
        await program.invokeAsync(['changelog', '--release-body', '3.0.0-beta.18', '--dry-run']);
        expect(seen[0]).toMatchObject({
            releaseBody: '3.0.0-beta.18',
            dryRun: true,
        });
    });

    it('only prints help after an argv error when helpOnError is enabled', async () => {
        const error = vi.spyOn(logger, 'error').mockImplementation(() => {});
        const write = vi.spyOn(logger, 'write').mockImplementation(() => {});
        const previous = process.exitCode;
        const argv = (...args: string[]) => ['node', 'dbx', '--no-update-check', ...args];
        try {
            expect(createCli().helpOnError).toBe(false);
            expect(createCli({ helpOnError: true }).helpOnError).toBe(true);

            await runCli(argv('not-a-real-command'));
            expect(error).toHaveBeenCalledWith(expect.stringContaining('unknown command'));
            expect(write).not.toHaveBeenCalledWith('err', expect.stringContaining('Usage:'));
            expect(process.exitCode).toBe(1);

            write.mockClear();
            process.exitCode = undefined;
            await runCli(argv('not-a-real-command'), { helpOnError: true });
            expect(write).toHaveBeenCalledWith('err', expect.stringMatching(/Usage:/));
        } finally {
            process.exitCode = previous;
            error.mockRestore();
            write.mockRestore();
        }
    });

    it('disables configured help colours when --no-color is passed', async () => {
        const output: string[] = [];
        const program = createCli();
        program.configure({ colors: { command: text => `[${text}]` } });
        program.output(text => output.push(text));
        await program.invokeAsync(['--help', '--no-color']);
        const help = output.join('');
        expect(help).toContain('Usage: dbx');
        expect(help).not.toContain('[dbx]');

        // `runCli` extracts `--no-color` before invoking the program, so the
        // dbx predicate also honours the logger override.
        const previous = getLogOverrides();
        setLogOverrides({ ...previous, color: false });
        try {
            const overridden: string[] = [];
            const fromOverrides = createCli();
            fromOverrides.configure({ colors: { command: text => `[${text}]` } });
            fromOverrides.output(text => overridden.push(text));
            await fromOverrides.invokeAsync(['--help']);
            expect(overridden.join('')).not.toContain('[dbx]');
        } finally {
            setLogOverrides(previous);
        }
    });
});

describe('config selection flags', () => {
    it('rejects --config together with --no-config before loading a config', async () => {
        const error = vi.spyOn(logger, 'error').mockImplementation(() => {});
        const previous = process.exitCode;
        try {
            await runCli(['node', 'dbx', '--config', 'dbx.custom.ts', '--no-config', 'sync']);
            expect(error).toHaveBeenCalledWith(expect.stringContaining('cannot be used together'));
            expect(process.exitCode).toBe(1);
        } finally {
            process.exitCode = previous;
            error.mockRestore();
        }
    });

    it('extracts --config / --no-config and respects `--`', () => {
        const argv = (value: string): string[] => ['node', 'dbx', ...value.split(' ')];
        expect(extractConfigSelection(argv('--config dbx.config.test.ts sync'))).toEqual({
            argv: ['node', 'dbx', 'sync'],
            selection: { config: 'dbx.config.test.ts' },
        });
        expect(extractConfigSelection(argv('sync --no-config'))).toEqual({
            argv: ['node', 'dbx', 'sync'],
            selection: { noConfig: true },
        });
        expect(extractConfigSelection(argv('--config=dbx.config.test.ts sync'))).toEqual({
            argv: ['node', 'dbx', 'sync'],
            selection: { config: 'dbx.config.test.ts' },
        });
        expect(extractConfigSelection(argv('run -- --config x --no-config'))).toEqual({
            argv: ['node', 'dbx', 'run', '--', '--config', 'x', '--no-config'],
            selection: {},
        });
    });

    it('does not consume a following flag as the config path', () => {
        const argv = (value: string): string[] => ['node', 'dbx', ...value.split(' ')];
        expect(extractConfigSelection(argv('--config --no-config sync'))).toEqual({
            argv: ['node', 'dbx', '--config', 'sync'],
            selection: { noConfig: true },
        });
        expect(extractConfigSelection(argv('--config -- sync'))).toEqual({
            argv: ['node', 'dbx', '--config', '--', 'sync'],
            selection: {},
        });
    });

    it('rejects an empty --config value', async () => {
        const error = vi.spyOn(logger, 'error').mockImplementation(() => {});
        const previous = process.exitCode;
        try {
            await runCli(['node', 'dbx', '--config=', 'sync']);
            expect(error).toHaveBeenCalledWith(expect.stringContaining('non-empty file path'));
            expect(process.exitCode).toBe(1);
        } finally {
            process.exitCode = previous;
            error.mockRestore();
        }
    });
});

describe('default Vite+ command', () => {
    const argv = (...args: string[]) => ['node', 'dbx', ...args];

    it('inserts `vite` for a bare Vite+ command', () => {
        expect(withDefaultVite(argv('dev'))).toEqual(argv('vite', 'dev'));
        expect(withDefaultVite(argv('build', '--mode', 'production'))).toEqual([
            'node',
            'dbx',
            'vite',
            'build',
            '--mode',
            'production',
        ]);
        expect(withDefaultVite(argv('run', '-r', 'build'))).toEqual(
            argv('vite', 'run', '-r', 'build')
        );
    });

    it('keeps the first-class `fmt` and `lint` commands', () => {
        expect(withDefaultVite(argv('fmt', '--check'))).toEqual(argv('fmt', '--check'));
        expect(withDefaultVite(argv('lint', '--fix'))).toEqual(argv('lint', '--fix'));
    });

    it('defaults a Vite+ alias too', () => {
        expect(withDefaultVite(argv('i'))).toEqual(argv('vite', 'i'));
    });

    it('leaves built-in commands, options and unknowns untouched', () => {
        expect(withDefaultVite(argv('sync', '--check'))).toEqual(argv('sync', '--check'));
        expect(withDefaultVite(argv('migrate', '--from', 'biome'))).toEqual(
            argv('migrate', '--from', 'biome')
        );
        expect(withDefaultVite(argv('vite', 'dev'))).toEqual(argv('vite', 'dev'));
        expect(withDefaultVite(argv('not-a-real-command'))).toEqual(argv('not-a-real-command'));
        expect(withDefaultVite(argv('--help'))).toEqual(argv('--help'));
        expect(withDefaultVite(['node', 'dbx'])).toEqual(['node', 'dbx']);
    });
});

describe('logger flag pre-scan', () => {
    const argv = (...args: string[]) => ['node', 'dbx', ...args];

    it('pulls the flags out before or after the subcommand', () => {
        expect(extractLogOptions(argv('--log-level', 'debug', 'sync'))).toEqual({
            argv: ['node', 'dbx', 'sync'],
            options: { level: 'debug' },
        });
        expect(extractLogOptions(argv('sync', '--no-color', '--log-level=warn'))).toEqual({
            argv: ['node', 'dbx', 'sync'],
            options: { level: 'warn', color: false },
        });
    });

    it('leaves everything after `--` untouched', () => {
        expect(extractLogOptions(argv('run', '--', '--color', '--log-level=debug'))).toEqual({
            argv: ['node', 'dbx', 'run', '--', '--color', '--log-level=debug'],
            options: {},
        });
    });

    it('does not consume a following flag as the log level', () => {
        expect(extractLogOptions(argv('--log-level', '--no-color'))).toEqual({
            argv: ['node', 'dbx'],
            options: { color: false },
        });
        expect(extractLogOptions(argv('--log-level', 'warn', '--no-color'))).toEqual({
            argv: ['node', 'dbx'],
            options: { level: 'warn', color: false },
        });
    });
});

describe('default sync tasks', () => {
    it('includes the Vite+ sync task', () => {
        expect(defaultSyncTasks().map(task => task.name)).toContain('vite');
    });

    it('includes the per-tool formatter/linter config tasks', () => {
        expect(defaultSyncTasks().map(task => task.name)).toEqual(
            expect.arrayContaining(['biome', 'prettier', 'dprint', 'eslint'])
        );
    });

    it('records the CLI and VS Code extension versions in the manifest', async () => {
        const manifest: Record<string, unknown> = {};
        const context = {
            cwd: process.cwd(),
            projectType: 'project' as const,
            config: {},
            tokens: {},
            log: vi.fn(),
            warn: vi.fn(),
            manifest,
        };
        await versionSyncTask().run(context as never);
        expect(manifest.versions).toEqual(toolchainVersions());
    });
});

describe('dbx projects --max-depth', () => {
    function projectTree(): string {
        const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'dbx-projects-depth-'));
        fs.writeFileSync(path.join(cwd, 'package.json'), '{"name":"root","version":"1.0.0"}');
        fs.mkdirSync(path.join(cwd, 'packages', 'app'), { recursive: true });
        fs.writeFileSync(
            path.join(cwd, 'packages', 'app', 'package.json'),
            '{"name":"app","version":"1.0.0"}'
        );
        return cwd;
    }

    it('rejects a non-numeric depth instead of disabling the limit', () => {
        const cwd = projectTree();
        try {
            expect(() =>
                projectsCommand().run?.(
                    { maxDepth: 'abcd', write: false },
                    { cwd, projectType: 'project', config: {}, tokens: {} }
                )
            ).toThrow(/invalid --max-depth/);
        } finally {
            fs.rmSync(cwd, { recursive: true, force: true });
        }
    });

    it('prints the validation error without an internal stack trace', async () => {
        const previous = process.exitCode;
        const error = vi.spyOn(logger, 'error').mockImplementation(() => {});
        try {
            await runCli([
                'node',
                'dbx',
                '--no-update-check',
                'projects',
                '--max-depth',
                'abcd',
                '--no-write',
            ]);
            expect(process.exitCode).toBe(1);
            const printed = error.mock.calls.at(-1)?.[0];
            expect(typeof printed).toBe('string');
            expect(String(printed)).toContain('invalid --max-depth');
        } finally {
            process.exitCode = previous;
            error.mockRestore();
        }
    });

    it('scans only the root at depth 0', () => {
        const cwd = projectTree();
        const raw = vi.spyOn(logger, 'raw').mockImplementation(() => {});
        try {
            projectsCommand().run?.(
                { maxDepth: '0', write: false, json: true },
                { cwd, projectType: 'project', config: {}, tokens: {} }
            );
            const graph = JSON.parse(raw.mock.calls[0]![0] as string) as {
                projects: { dir: string }[];
            };
            expect(graph.projects.map(project => project.dir)).toEqual(['.']);
        } finally {
            raw.mockRestore();
            fs.rmSync(cwd, { recursive: true, force: true });
        }
    });
});

describe('update check', () => {
    const argv = (...args: string[]) => ['node', 'dbx', ...args];

    it('compares versions', () => {
        expect(isNewer('1.2.9', '1.2.8')).toBe(true);
        expect(isNewer('1.3.0', '1.2.9')).toBe(true);
        expect(isNewer('1.2.8', '1.2.8')).toBe(false);
        expect(isNewer('1.2.0', '1.3.0')).toBe(false);
    });

    it('strips the update-check flags and respects `--`', () => {
        expect(extractUpdateCheck(argv('--no-update-check', 'sync'))).toEqual({
            argv: ['node', 'dbx', 'sync'],
            updateCheck: false,
        });
        expect(extractUpdateCheck(argv('run', '--', '--no-update-check'))).toEqual({
            argv: ['node', 'dbx', 'run', '--', '--no-update-check'],
            updateCheck: true,
        });
    });

    it('never prints the notice for commands that own stdout', () => {
        // The notice would corrupt the JSON-RPC stream (`mcp serve`) or the
        // default-JSON output (`template info`).
        expect(MACHINE_OUTPUT_COMMANDS.has('mcp serve')).toBe(true);
        expect(MACHINE_OUTPUT_COMMANDS.has('template info')).toBe(true);
    });

    it('suppresses the notice for -V, --version and machine flags', () => {
        expect(suppressesUpdateNotice(argv('-V'))).toBe(true);
        expect(suppressesUpdateNotice(argv('--version'))).toBe(true);
        expect(suppressesUpdateNotice(argv('--help'))).toBe(true);
        expect(suppressesUpdateNotice(argv('changelog', '--release-body', '1.0.0'))).toBe(true);
        expect(suppressesUpdateNotice(argv('mcp', 'serve'))).toBe(true);
        expect(suppressesUpdateNotice(argv('sync'))).toBe(false);
    });
});

describe('provider registration policy', () => {
    it('does not register commands from a denied provider', () => {
        const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'dbx-provider-policy-'));
        try {
            const registry = path.join(cwd, 'providers');
            fs.mkdirSync(registry, { recursive: true });
            fs.writeFileSync(
                path.join(registry, 'providers.json'),
                JSON.stringify([
                    {
                        id: 'myapp',
                        name: 'Myapp',
                        binary: 'echo',
                        commands: [{ name: 'myapp:run', subcommand: 'run', description: 'Run it' }],
                    },
                ])
            );
            addProjectProviderRegistry(cwd, './providers');

            const passthroughs = providerPassthroughCommands(cwd);
            expect(passthroughs.map(command => command.name)).toContain('myapp:run');
            // Provider passthroughs are registry-dependent, so the generated CLI
            // reference omits them.
            expect(passthroughs.every(command => command.hidden)).toBe(true);
            expect(
                providerPassthroughCommands(cwd, {
                    registry: { providers: { deny: [registry] } },
                }).map(command => command.name)
            ).not.toContain('myapp:run');
        } finally {
            fs.rmSync(cwd, { recursive: true, force: true });
        }
    });
});

describe('passthrough pre-scan', () => {
    const argv = (...args: string[]) => ['node', 'dbx', ...args];
    const passthrough = (name: string) => name === 'vite';

    it('leaves logger flags after a passthrough command untouched', () => {
        expect(
            extractLogOptions(argv('vite', 'run', 'build', '--log-level', 'debug'), passthrough)
        ).toEqual({
            argv: ['node', 'dbx', 'vite', 'run', 'build', '--log-level', 'debug'],
            options: {},
        });
    });

    it('leaves update-check flags after a passthrough command untouched', () => {
        expect(extractUpdateCheck(argv('vite', '--no-update-check'), passthrough)).toEqual({
            argv: ['node', 'dbx', 'vite', '--no-update-check'],
            updateCheck: true,
        });
    });
});

describe('strict config startup errors', () => {
    it('reports a malformed config cleanly and keeps --json machine-readable', async () => {
        const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'dbx-strict-cli-'));
        fs.mkdirSync(path.join(cwd, '.git'));
        fs.writeFileSync(path.join(cwd, 'package.json'), '{"name":"broken"}\n');
        fs.writeFileSync(
            path.join(cwd, 'dbx.config.json'),
            '{ "toolchain": { "project": { "name": "broken" },'
        );
        const previousCwd = process.cwd();
        const previousExit = process.exitCode;
        const error = vi.spyOn(logger, 'error').mockImplementation(() => {});
        const raw = vi.spyOn(logger, 'raw').mockImplementation(() => {});
        try {
            process.chdir(cwd);

            await runCli(['node', 'dbx', '--strict', '--no-update-check', '--help']);
            expect(process.exitCode).toBe(1);
            const printed = error.mock.calls.at(-1)?.[0];
            expect(typeof printed).toBe('string');
            expect(String(printed)).toMatch(/JSON/);

            process.exitCode = undefined;
            raw.mockClear();
            await runCli(['node', 'dbx', '--strict', '--no-update-check', 'sync', '--json']);
            const envelope = JSON.parse(String(raw.mock.calls.at(-1)?.[0])) as {
                results: unknown[];
                upToDate: boolean;
                error: string;
            };
            expect(envelope.results).toEqual([]);
            expect(envelope.upToDate).toBe(false);
            expect(envelope.error).toMatch(/JSON/);
        } finally {
            process.chdir(previousCwd);
            process.exitCode = previousExit;
            error.mockRestore();
            raw.mockRestore();
            fs.rmSync(cwd, { recursive: true, force: true });
        }
    });
});
