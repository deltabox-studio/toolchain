#!/usr/bin/env node
/**
 * The `dbx` CLI entry point.
 *
 * Packages export framework-agnostic {@link CliCommand} descriptors; the
 * root wires them together and hands each command the loaded
 * `dbx.config.*` context (see `./register.ts`). The config-driven
 * `projects`/`sync`/`watch` commands live in `./commands`.
 */

import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import pc from 'picocolors';

import { changelogCommands } from '@deltabox/toolchain/changelog/cli';
import {
    createConfigProgram,
    ConfigProgramError,
    type ConfigProgramGroupsOptions,
    type ConfigProgramSortOrder,
} from '@deltabox/toolchain/config';
import { loadToolchainConfig } from '@deltabox/toolchain/core';
import { mcpCommands } from '@deltabox/toolchain/mcp/cli';
import { migrateCommands } from '@deltabox/toolchain/migrate/cli';
import { cleanupCommands } from '@deltabox/toolchain/pack/cli';
import { projectCommands } from '@deltabox/toolchain/project/cli';
import { type LoggerOptions } from '@deltabox/toolchain/shared/cli';
import {
    cancelActiveSpinner,
    getLogOverrides,
    LOG_LEVELS,
    logger,
    normalizeLogLevel,
    setLogOverrides,
} from '@deltabox/toolchain/shared/node';
import {
    type CliCommand,
    type CliCommandContext,
    type CliOption,
    type ToolchainCommandContext,
    type ToolchainConfig,
} from '@deltabox/toolchain/shared/types';
import { templateCommands } from '@deltabox/toolchain/template/cli';
import { tsconfigCommands } from '@deltabox/toolchain/tsconfig/cli';
import { resolveVpCommand, viteCommands } from 'vite-plugin-dbx/cli';

import rootPkg from '../../package.json' with { type: 'json' };
import type { ConfigProgram, ResolveConfigProgramCommands } from '../config.js';
import { syncCommands } from './commands/index.js';
import {
    configLoaderOptions,
    extractConfigSelection,
    setConfigSelection,
} from './config-selection.js';
import { withDogfoodGroups } from './groups.js';
import { setPassthroughCommand, withCliContext } from './register.js';
import { withToolingRouting } from './tooling-commands.js';
import { runUpdateCheck } from './update-check.js';

export { extractConfigSelection } from './config-selection.js';
export { isPassthroughCommand, withCliContext } from './register.js';
export { toolchainVersions, type ToolchainVersions } from '../versions.js';

/** The first-class `dbx fmt` / `dbx lint` commands (delegating to the tooling routes). */
function toolingAliases(commands: CliCommand[]) {
    const out = [];
    for (const name of ['fmt', 'lint'] as const) {
        const command = commands.find(candidate => candidate.name === `vite ${name}`);
        if (!command) continue;
        out.push({
            ...command,
            name,
            description:
                name === 'fmt'
                    ? 'Format with the detected formatter (Vite+ Oxfmt, Prettier, Biome, dprint or Oxc).'
                    : 'Lint with the detected linter (Vite+ Oxlint, ESLint or Biome).',
        });
    }
    return out;
}

/**
 * The commands built into the root CLI.
 *
 * The config generator's `config:*` commands are deliberately **not** registered
 * here: they are bound to a consumer's `ConfigEngine` (its schema and root),
 * which the root CLI cannot construct. `configCommands()` remains a library API
 * for a project that exposes its own config; `dbx` itself generates its
 * artifacts with `yarn config:generate`.
 */
export function builtinCommands(config?: ToolchainConfig) {
    const vite = withToolingRouting(viteCommands());
    // Registration order drives the first-appearance group order in help, so
    // keep it aligned with the docs sidebar: project/templates, tooling,
    // automation, agents, then the Vite+ passthroughs.
    return withDogfoodGroups([
        ...syncCommands(config),
        ...projectCommands(),
        ...templateCommands(),
        ...tsconfigCommands(),
        ...cleanupCommands(),
        ...migrateCommands(),
        ...toolingAliases(vite),
        ...changelogCommands(),
        ...mcpCommands(),
        ...vite,
    ]);
}

/** Every built-in command name (a bare Vite+ command never shadows one). */
function builtinCommandNames(commands: CliCommand[] = builtinCommands()): Set<string> {
    return new Set(commands.map(command => command.name));
}

/**
 * Default a bare Vite+ command to the `vite` passthrough: when the first
 * operand is not a built-in `dbx` command but names a Vite+ subcommand (or one
 * of its aliases), insert `vite` so `dbx fmt` / `dbx run` / `dbx dev` work
 * without the explicit namespace. Built-in commands always win (`dbx migrate`
 * stays the toolchain's migration; use `dbx vite migrate` for Vite+'s).
 */
/** Whether `tokens` starts with one of the (possibly multi-word) command names. */
export function startsWithCommandName(
    tokens: readonly string[],
    names: ReadonlySet<string>
): boolean {
    for (const name of names) {
        const parts = name.trim().split(/\s+/).filter(Boolean);
        if (parts.length === 0 || parts.length > tokens.length) continue;
        if (parts.every((part, index) => tokens[index] === part)) return true;
    }
    return false;
}

export function withDefaultVite(
    argv: string[],
    commandNames: ReadonlySet<string> = builtinCommandNames()
): string[] {
    const first = argv[2];
    if (!first || first.startsWith('-')) return argv;
    if (startsWithCommandName(argv.slice(2), commandNames) || !resolveVpCommand(first)) {
        return argv;
    }
    return [...argv.slice(0, 2), 'vite', ...argv.slice(2)];
}

/**
 * Pull the global logger flags out of `argv` (so they work before *or* after a
 * subcommand) and turn them into logger overrides.
 */
export function extractLogOptions(
    argv: string[],
    isPassthrough?: (name: string) => boolean
): { argv: string[]; options: LoggerOptions } {
    const options: LoggerOptions = {};
    const rest: string[] = [];
    const start = /(?:^|[\\/])(?:node|node\.exe|bun|bun\.exe|deno|deno\.exe)$/i.test(argv[0] ?? '')
        ? 2
        : 0;
    let command: string | undefined;
    let passthrough = false;
    for (let index = 0; index < argv.length; index++) {
        const arg = argv[index] as string;
        if (arg === '--') {
            // Everything after `--` is an operand for the subcommand (or the
            // wrapped binary): never treat a logger flag there as our own.
            rest.push(...argv.slice(index));
            break;
        }
        if (index >= start && command === undefined && !arg.startsWith('-')) {
            command = arg;
            passthrough = isPassthrough?.(arg) === true;
        }
        if (command !== undefined && passthrough) {
            rest.push(...argv.slice(index));
            break;
        }
        if (arg === '--no-color') {
            options.color = false;
        } else if (arg === '--color') {
            options.color = true;
        } else if (arg === '--log-level') {
            const value = argv[index + 1];
            if (value !== undefined && value !== '--' && !value.startsWith('-')) {
                options.level = normalizeLogLevel(value);
                index += 1;
            }
        } else if (arg.startsWith('--log-level=')) {
            options.level = normalizeLogLevel(arg.slice('--log-level='.length));
        } else {
            rest.push(arg);
        }
    }
    return { argv: rest, options };
}

/**
 * Pull the update-check flags out of `argv` (so `--no-update-check` works before
 * or after a subcommand) and report whether the check is enabled.
 */
export function extractUpdateCheck(
    argv: string[],
    isPassthrough?: (name: string) => boolean
): { argv: string[]; updateCheck: boolean } {
    let updateCheck = true;
    const rest: string[] = [];
    const start = /(?:^|[\\/])(?:node|node\.exe|bun|bun\.exe|deno|deno\.exe)$/i.test(argv[0] ?? '')
        ? 2
        : 0;
    let command: string | undefined;
    let passthrough = false;
    for (let index = 0; index < argv.length; index++) {
        const arg = argv[index] as string;
        if (arg === '--') {
            rest.push(...argv.slice(index));
            break;
        }
        if (index >= start && command === undefined && !arg.startsWith('-')) {
            command = arg;
            passthrough = isPassthrough?.(arg) === true;
        }
        if (command !== undefined && passthrough) {
            rest.push(...argv.slice(index));
            break;
        }
        if (arg === '--no-update-check') updateCheck = false;
        else if (arg === '--update-check') updateCheck = true;
        else rest.push(arg);
    }
    return { argv: rest, updateCheck };
}

/**
 * Commands whose stdout must stay machine-readable. The update notice is human
 * output on stdout, so it is suppressed for these (`mcp serve` is a JSON-RPC
 * stream; `template info` prints JSON by default).
 */
export const MACHINE_OUTPUT_COMMANDS = new Set(['template info', 'mcp serve']);

/** Flags whose output must stay machine-readable (no update notice). */
export const MACHINE_OUTPUT_FLAGS = new Set([
    '--json',
    '--alias',
    '--paths',
    '--references',
    '--release-body',
    // Deprecated alias: keep machine output clean for existing scripts.
    '--release-notes',
]);

/** Whether the update notice must be suppressed for this argv. */
export function suppressesUpdateNotice(
    argv: string[],
    machineCommands: ReadonlySet<string> = MACHINE_OUTPUT_COMMANDS
): boolean {
    const wantsHelp = argv.some(
        arg => arg === '--help' || arg === '-H' || arg === '--version' || arg === '-V'
    );
    const wantsJson =
        argv.some(arg => MACHINE_OUTPUT_FLAGS.has(arg)) ||
        startsWithCommandName(argv.slice(2), machineCommands);
    return wantsHelp || wantsJson;
}

const globalOptions = [
    {
        flags: '--log-level <level>',
        description: `Minimum log level (${LOG_LEVELS.join('|')}).`,
    },
    { flags: '--no-color', description: 'Disable coloured output.' },
    { flags: '--no-update-check', description: 'Do not check for a newer dbx version.' },
    { flags: '--config <file>', description: 'Use a specific dbx config file.' },
    { flags: '--no-config', description: 'Ignore discovered config; use CLI flags/env only.' },
    { flags: '--strict', description: 'Fail instead of tolerating a broken config.' },
    { flags: '-V, --version', description: 'Output the version number.' },
] as const;

/** Runtime behavior toggles for the root `dbx` program. */
export interface RootCliOptions {
    /**
     * Print the full program help after invalid argv (unknown option/command,
     * missing or bad value). Off by default: only the error message is shown.
     * @default `false`
     */
    helpOnError?: boolean;
    /**
     * Group options and commands in help by their delimited name path
     * (`vite list` -> `Vite commands:`). `true` (default) enables auto grouping;
     * `false` renders flat lists; an object can disable `auto` or change the
     * delimiter(s).
     * @default `true`
     */
    groups?: ConfigProgramGroupsOptions;
    /**
     * Sort commands by name within each help section, including groups.
     * `'asc'` (default), `'desc'`, or `false` to keep registration order.
     * @default `'asc'`
     */
    sort?: ConfigProgramSortOrder;
}

/**
 * Build the `dbx` program on the config engine runtime.
 *
 * Help/version output is routed through the shared logger so it honours the
 * same colour settings and sink as everything else.
 */
export function createCli<TContext extends CliCommandContext = ToolchainCommandContext>(
    options?: RootCliOptions
): ConfigProgram<
    ResolveConfigProgramCommands<ReturnType<typeof builtinCommands>, TContext>,
    TContext,
    typeof globalOptions
>;
export function createCli<
    const TOptions extends readonly CliOption[] = readonly CliOption[],
    TContext extends CliCommandContext = ToolchainCommandContext,
    const TCommands extends readonly CliCommand<any, TContext>[] = readonly any[],
    const TScope extends string | undefined = string | undefined,
    const TName extends string = string,
    const TGlobalOptions extends readonly CliOption[] = readonly CliOption[],
>(
    commands: readonly CliCommand<TOptions, TContext, TCommands, TScope, TName, TGlobalOptions>[],
    options?: RootCliOptions
): ConfigProgram<
    ResolveConfigProgramCommands<
        readonly CliCommand<TOptions, TContext, TCommands, TScope, TName, TGlobalOptions>[],
        TContext
    >,
    TContext,
    typeof globalOptions
>;
export function createCli<
    const Commands extends readonly CliCommand<any, any>[],
    TContext extends CliCommandContext = ToolchainCommandContext,
>(
    commands: Commands,
    options?: RootCliOptions
): ConfigProgram<ResolveConfigProgramCommands<Commands, TContext>, TContext, typeof globalOptions>;
export function createCli<
    const TOptions extends readonly CliOption[] = readonly CliOption[],
    TContext extends CliCommandContext = ToolchainCommandContext,
    const TCommands extends readonly CliCommand<any, TContext>[] = readonly any[],
    const TScope extends string | undefined = string | undefined,
    const TName extends string = string,
    const TGlobalOptions extends readonly CliOption[] = readonly CliOption[],
>(
    commands?:
        | readonly CliCommand<TOptions, TContext, TCommands, TScope, TName, TGlobalOptions>[]
        | RootCliOptions,
    options: RootCliOptions = {}
) {
    const commandList = Array.isArray(commands)
        ? (commands as readonly CliCommand<
              TOptions,
              TContext,
              TCommands,
              TScope,
              TName,
              TGlobalOptions
          >[])
        : undefined;
    const programOptions: RootCliOptions = Array.isArray(commands)
        ? options
        : ((commands as RootCliOptions | undefined) ?? options);
    return createConfigProgram(withCliContext(commandList ?? (builtinCommands() as any)), {
        name: 'dbx',
        description: rootPkg.description,
        version: rootPkg.version,
        globalOptions,
        disableColors: ({ color }) => {
            return getLogOverrides().color === false || color === false;
        },
        helpOnError: programOptions.helpOnError === true,
        ...(programOptions.groups !== undefined ? { groups: programOptions.groups } : {}),
        ...(programOptions.sort !== undefined ? { sort: programOptions.sort } : {}),
        writeOut: text => logger.write('out', text),
        writeErr: text => logger.write('err', text),
    }).configure({
        colors: {
            command: pc.cyan,
            option: pc.yellow,
            value: pc.green,
            description: pc.dim,
            usage: pc.bold,
        },
        error: {
            messageColor: pc.red,
            stackColor: input => pc.dim(pc.red(input)),
        },
    }) as unknown as ConfigProgram<
        ResolveConfigProgramCommands<
            Exclude<
                readonly CliCommand<TOptions, TContext, TCommands, TScope, TName, TGlobalOptions>[],
                undefined
            >,
            TContext
        >,
        TContext,
        typeof globalOptions
    >;
}

let interruptHandlerInstalled = false;

/**
 * Stop the active spinner and exit on Ctrl+C. clack's own SIGINT listener only
 * cancels its animation and leaves the process running, which made a long sync
 * print `Canceled` and then keep going.
 */
function installInterruptHandler(): void {
    if (interruptHandlerInstalled) return;
    interruptHandlerInstalled = true;
    process.once('SIGINT', () => {
        cancelActiveSpinner();
        process.exit(130);
    });
}

/** Parse and run the CLI. */
export async function runCli(
    argv: string[] = process.argv,
    programOptions: RootCliOptions = {}
): Promise<void> {
    installInterruptHandler();
    // A preliminary command set is enough to classify passthrough operands
    // before the config selection is known; the final set is filtered by the
    // provider registry policy below.
    const baseCommands = builtinCommands();
    const baseCommandNames = builtinCommandNames(baseCommands);
    const basePassthroughNames = new Set(
        baseCommands.filter(command => command.passthrough).map(command => command.name)
    );
    const isPassthrough = (name: string): boolean =>
        basePassthroughNames.has(name) ||
        [...basePassthroughNames].some(candidate => candidate.startsWith(`${name} `)) ||
        (!baseCommandNames.has(name) && resolveVpCommand(name) !== undefined);
    const { argv: rest, options } = extractLogOptions(argv, isPassthrough);
    const { argv: rest2, updateCheck } = extractUpdateCheck(rest, isPassthrough);
    const { argv: rest3, selection } = extractConfigSelection(
        rest2,
        // A bare Vite+ command is rewritten to `vite <command>` later, so it is
        // a passthrough too unless a built-in command shadows it.
        isPassthrough
    );
    setConfigSelection(selection);
    setLogOverrides(options);
    if (selection.config !== undefined && selection.noConfig) {
        logger.error('`--config` and `--no-config` cannot be used together.');
        process.exitCode = 1;
        return;
    }
    if (selection.config !== undefined && selection.config.trim() === '') {
        logger.error('`--config` requires a non-empty file path.');
        process.exitCode = 1;
        return;
    }
    // Register only the providers allowed by `toolchain.registry.providers`, so
    // a denied provider cannot appear in help/completion. Hooks are skipped:
    // this is a metadata-only load (the command action loads the real context).
    let registration: Awaited<ReturnType<typeof loadToolchainConfig>>;
    try {
        registration = await loadToolchainConfig(process.cwd(), {
            ...configLoaderOptions(selection),
            skipHooks: true,
        });
    } catch (error) {
        // A strict load failure must still be a clean, scriptable error (and
        // must not take down `--help`/`--version` with an uncaught stack).
        const message = error instanceof Error ? error.message : String(error);
        if (rest3.includes('--json')) {
            const sync = rest3.includes('sync');
            logger.raw(
                JSON.stringify(
                    { ...(sync ? { results: [], upToDate: false } : {}), error: message },
                    null,
                    4
                )
            );
        } else {
            logger.error(
                getLogOverrides().level === 'debug' && error instanceof Error ? error : message
            );
        }
        process.exitCode = 1;
        return;
    }
    const commands = builtinCommands(registration.config);
    const commandNames = builtinCommandNames(commands);
    // The notice is human output on stdout; never let it corrupt machine output.
    if (!suppressesUpdateNotice(rest3)) runUpdateCheck(rootPkg.version, updateCheck);
    const userArgv = withDefaultVite(rest3, commandNames).slice(2);
    const first = userArgv[0];
    const passthroughNames = new Set(
        commands.filter(command => command.passthrough).map(command => command.name)
    );
    setPassthroughCommand(
        Boolean(
            first &&
            !first.startsWith('-') &&
            (startsWithCommandName(userArgv, passthroughNames) ||
                (!startsWithCommandName(userArgv, commandNames) &&
                    resolveVpCommand(first) !== undefined))
        )
    );
    const program = createCli(commands, programOptions);
    try {
        await program.invokeAsync(userArgv);
    } catch (error) {
        // Argv/usage errors are expected: keep them short. Anything else is a
        // real failure, so print the (dimmed red) stack to make it debuggable.
        if (error instanceof ConfigProgramError) {
            logger.error(error.message);
        } else {
            const showStack = getLogOverrides().level === 'debug' && error instanceof Error;
            logger.error(
                showStack ? error : error instanceof Error ? error.message : String(error)
            );
        }
        // Opt-in only: `helpOnError` keeps short, scriptable failures by default.
        if (error instanceof ConfigProgramError && program.helpOnError) {
            logger.write('err', `${program.formatHelp()}\n`);
        }
        process.exitCode = 1;
    } finally {
        setPassthroughCommand(false);
    }
}

/** Whether this module is the process entry point (symlink-safe). */
function isDirectRun(): boolean {
    const arg = process.argv[1];
    if (!arg) return false;
    try {
        // The VSIX bundles the CLI as CommonJS, where `import.meta` is not
        // available. Prefer the CJS `__filename` there and fall back to the
        // ESM URL when running the source directly.
        const entry = typeof __filename === 'string' ? __filename : fileURLToPath(import.meta.url);
        return realpathSync(arg) === realpathSync(entry);
    } catch {
        return false;
    }
}

// Run only when executed directly (not when imported).
if (isDirectRun()) {
    runCli();
}
