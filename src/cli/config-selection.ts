/** How the CLI selected the config for this run (`--config` / `--no-config`). */
export interface ConfigSelection {
    /** An explicit config file (CLI-only). */
    config?: string;
    /** Do not load any discovered config; use CLI flags/env only. */
    noConfig?: boolean;
    /** Manage projects without their own dbx.config.* (inherit the nearest config). */
    manageConfigless?: boolean;
    /** Fail on a broken config instead of falling back (disables tolerant mode). */
    strict?: boolean;
}

let selection: ConfigSelection = {};

/** Set the config selection for the process (parsed once in `runCli`). */
export function setConfigSelection(value: ConfigSelection): void {
    selection = { ...value };
}

/** The current config selection. */
export function getConfigSelection(): ConfigSelection {
    return selection;
}

/**
 * The `loadToolchainConfig()` options implied by a selection. The CLI is
 * tolerant by default (a broken config must not take down unrelated commands);
 * `--strict` opts into throwing instead.
 */
export function configLoaderOptions(value: ConfigSelection = selection): {
    config?: string;
    noConfig?: boolean;
    manageConfigless?: boolean;
    tolerant: boolean;
} {
    const { strict, ...rest } = value;
    return { ...rest, tolerant: strict !== true };
}

/** The first operand index (skip the runtime + script when present). */
function commandStartIndex(argv: string[]): number {
    return /(?:^|[\\/])(?:node|node\.exe|bun|bun\.exe|deno|deno\.exe)$/i.test(argv[0] ?? '')
        ? 2
        : 0;
}

/**
 * Pull `--no-config` / `--config <file>` / `--configless` / `--strict` out of
 * `argv` so they work before or after a subcommand. Everything after `--` is
 * left untouched.
 *
 * A provider passthrough (`vite`, `vite *`, or a custom provider command)
 * receives its operands verbatim, so config flags after that command are left
 * alone (`dbx vite build --config vite.custom.ts` must reach `vp`).
 */
export function extractConfigSelection(
    argv: string[],
    isPassthrough?: (name: string) => boolean
): {
    argv: string[];
    selection: ConfigSelection;
} {
    const found: ConfigSelection = {};
    const rest: string[] = [];
    const start = commandStartIndex(argv);
    let command: string | undefined;
    let passthrough = false;
    for (let index = 0; index < argv.length; index++) {
        const arg = argv[index] as string;
        if (arg === '--') {
            rest.push(...argv.slice(index));
            break;
        }
        // The first non-flag operand after node + script is the subcommand.
        // Only a passthrough command owns the rest of its argv verbatim.
        if (index >= start && command === undefined && !arg.startsWith('-')) {
            command = arg;
            passthrough = isPassthrough?.(arg) === true;
        }
        if (command !== undefined && passthrough) {
            rest.push(arg);
            continue;
        }
        if (arg === '--no-config') {
            found.noConfig = true;
        } else if (arg === '--configless') {
            found.manageConfigless = true;
        } else if (arg === '--strict') {
            found.strict = true;
        } else if (arg === '--config') {
            // `dbx reset --config` is the reset command's boolean "also remove
            // the config" flag, not the global `--config <file>` selector.
            if (command === 'reset') {
                rest.push(arg);
                continue;
            }
            const value = argv[index + 1];
            if (value !== undefined && value !== '--' && !value.startsWith('-')) {
                found.config = value;
                index += 1;
            } else {
                // Missing value: leave the flag for the program to report.
                rest.push(arg);
            }
        } else if (arg.startsWith('--config=')) {
            found.config = arg.slice('--config='.length);
        } else {
            rest.push(arg);
        }
    }
    return { argv: rest, selection: found };
}
