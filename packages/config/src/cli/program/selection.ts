/**
 * Argv routing: resolve global flags, command names and help/version requests.
 *
 * Command names may contain spaces (`project init`). Routing consumes the
 * longest matching name/alias at each level, so `project init monorepo` wins
 * over `project init` and the hidden colon alias (`project:init`) still works.
 */

import type { CliCommand, CliOption } from '@deltabox/toolchain/shared/types';

import { optionDefinitions } from './options.js';
import type { AnyCommand, Selection } from './types.js';

/** Split a command name/alias into matching tokens. */
function nameTokens(value: string): string[] {
    return value.trim().split(/\s+/).filter(Boolean);
}

/** How many leading tokens a command name/alias/scope matches (0 = no match). */
function matchLength(command: CliCommand, tokens: readonly string[]): number {
    const names = [
        command.name,
        ...(command.aliases ?? []),
        ...(command.scope ? [command.scope] : []),
    ];
    let best = 0;
    for (const name of names) {
        const parts = nameTokens(name);
        if (parts.length === 0 || parts.length > tokens.length || parts.length <= best) continue;
        if (parts.every((part, index) => tokens[index] === part)) best = parts.length;
    }
    return best;
}

interface CommandMatch {
    command: AnyCommand;
    length: number;
}

/** The longest command match starting at `index`, or `undefined`. */
function matchAt(
    commands: readonly AnyCommand[],
    argv: readonly string[],
    index: number
): CommandMatch | undefined {
    const tokens = wordsAt(argv, index);
    if (tokens.length === 0) return undefined;
    let match: CommandMatch | undefined;
    for (const command of commands) {
        const length = matchLength(command, tokens);
        if (length > (match?.length ?? 0)) match = { command, length };
    }
    return match;
}

/** Whether any command at `commands` starts at `argv[index]`. */
function hasCommandAt(
    commands: readonly AnyCommand[],
    argv: readonly string[],
    index: number
): boolean {
    return matchAt(commands, argv, index) !== undefined;
}

/** The contiguous non-option tokens starting at `argv[index]`. */
function wordsAt(argv: readonly string[], index: number): string[] {
    const words: string[] = [];
    for (let cursor = index; cursor < argv.length; cursor++) {
        const token = argv[cursor]!;
        if (token.startsWith('-')) break;
        words.push(token);
    }
    return words;
}

/** Route argv to the matching command, a help/version request or an error. */
export function selectCommand(
    commands: readonly AnyCommand[],
    argv: readonly string[],
    globalOptions: readonly CliOption[] = []
): Selection {
    let level = [...commands];
    let path: string[] = [];
    let rest = [...argv];
    const leading: string[] = [];
    let command: AnyCommand | undefined;
    let ancestors: AnyCommand[] = [];

    // A sole command with no subcommands is the program's root command: its
    // own parser shows its help, so a leading `--help` lists its options
    // instead of a one-entry command list.
    const soleRoot = level.length === 1 && (level[0]!.commands?.length ?? 0) === 0;

    while (true) {
        const token = rest[0];
        if ((token === '--help' || token === '-H') && (command || !soleRoot)) {
            return {
                help: { ...(command ? { command } : {}), path, ancestors },
            };
        }
        if ((token === '--version' || token === '-V') && command?.version !== undefined) {
            return { version: { command, value: command.version } };
        }
        // Global options may appear before the command (`--json serve`). Keep
        // them in the rest so the selected command still parses them.
        if (token !== undefined && token.startsWith('-') && token !== '--') {
            const globals = [
                ...globalOptions,
                ...ancestors.flatMap(ancestor => ancestor.globalOptions ?? []),
            ];
            const definitions =
                globals.length > 0
                    ? optionDefinitions({ ...level[0], options: globals } as AnyCommand)
                    : [];
            const def = definitions.find(
                candidate =>
                    candidate.long === token || (!candidate.negated && candidate.short === token)
            );
            if (!def) {
                // A sole root command may accept any option; leave unknown
                // options for its own parser. For a real command level an
                // unknown option is handled by the selected command.
                if (command || level.length !== 1 || (level[0]!.commands?.length ?? 0) > 0) {
                    break;
                }
            } else {
                let consumed = 1;
                if (def.takesValue && !token.includes('=')) {
                    const next = rest[1];
                    if (
                        def.multiple &&
                        next !== undefined &&
                        next !== '--' &&
                        !next.startsWith('-')
                    ) {
                        let cursor = 1;
                        while (
                            rest[cursor] !== undefined &&
                            rest[cursor] !== '--' &&
                            !rest[cursor]!.startsWith('-') &&
                            !hasCommandAt(level, rest, cursor)
                        ) {
                            cursor += 1;
                        }
                        consumed = cursor;
                    } else if (
                        !(
                            def.optionalValue &&
                            (next === undefined || next === '--' || next.startsWith('-'))
                        ) &&
                        next !== undefined &&
                        next !== '--'
                    ) {
                        consumed = 2;
                    }
                }
                leading.push(...rest.slice(0, consumed));
                rest = rest.slice(consumed);
                continue;
            }
        }
        if (token !== undefined && !token.startsWith('-')) {
            const match = matchAt(level, rest, 0);
            if (match) {
                command = match.command;
                ancestors = [...ancestors, match.command];
                path = [...path, match.command.name];
                rest = rest.slice(match.length);
                level = match.command.commands ? [...match.command.commands] : [];
                continue;
            }
            // A sole root command that takes operands (`cep in.zxp`) reads
            // this token as its first argument, not as a command name.
            const root = level[0]!;
            if (
                !command &&
                soleRoot &&
                ((root.args?.length ?? 0) > 0 ||
                    root.passthrough === true ||
                    root.bin !== undefined)
            ) {
                return {
                    selected: {
                        command: root,
                        path: [root.name],
                        rest: [...leading, ...rest],
                        ancestors: [root],
                    },
                };
            }
            if (level.length > 0) {
                // `dbx project` / `dbx project --help` shows the namespace's
                // commands instead of an unknown-command error.
                const words = wordsAt(rest, 0);
                const namespace = words[0];
                if (namespace) {
                    const nested = level.filter(command =>
                        command.name.startsWith(`${namespace} `)
                    );
                    if (nested.length > 0) {
                        if (words.length === 1 || rest[1] === '--help' || rest[1] === '-H') {
                            return {
                                help: { path: [...path, namespace], ancestors, level: nested },
                            };
                        }
                        // The first token names a command namespace (`project`,
                        // `template`, `mcp`) but not a complete command. Report
                        // the bad operand instead of the namespace itself.
                        const next = rest
                            .slice(1)
                            .find(arg => arg !== '--' && !arg.startsWith('-'));
                        if (next !== undefined) {
                            return { unknownCommand: { input: next, level: nested } };
                        }
                        return {
                            help: { path: [...path, namespace], ancestors, level: nested },
                        };
                    }
                }
                return { unknownCommand: { input: token, level } };
            }
            break;
        }
        // A sole command with no subcommands is the program/root command.
        if (!command && level.length === 1 && (level[0]!.commands?.length ?? 0) === 0) {
            command = level[0]!;
            ancestors = [command];
            return {
                selected: { command, path: [command.name], rest: [...leading, ...rest], ancestors },
            };
        }
        break;
    }

    if (command) return { selected: { command, path, rest: [...leading, ...rest], ancestors } };
    return { missingCommand: { level } };
}
