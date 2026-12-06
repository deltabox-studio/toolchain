/**
 * The shared console logger.
 *
 * One level-aware sink for everything the toolchain prints, rendered with
 * [`@clack/prompts`](https://bombshell.dev/clack) so the CLI output has the
 * familiar clack look (level symbols + guide). Colors follow clack / Node's
 * `util.styleText`: on by default, off with `--no-color` or `logger.color: false`.
 *
 * Use `logger.info` for human messages, `logger.raw` for machine output (`--json`
 * must not be prefixed or decorated), and `logger.success`/`warn`/`error`/`debug`
 * for the rest. Messages that start with whitespace (indented continuations) are
 * never prefixed with the `name`.
 */

import { log as clackLog, type LogMessageOptions } from '@clack/prompts';
import pc from 'picocolors';

import { formatMessageId } from './messages.js';

/** Ordered from most to least verbose. */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'silent';

/** A raw output channel: `out` is stdout, `err` is stderr. */
export type LogChannel = 'out' | 'err';

/** A `picocolors` color set (color-aware). */
export type Colors = ReturnType<typeof pc.createColors>;

/** Every valid level, most verbose first. */
export const LOG_LEVELS = ['debug', 'info', 'warn', 'error', 'silent'] as const;

const LEVELS: Record<LogLevel, number> = { debug: 0, info: 1, warn: 2, error: 3, silent: 4 };

/** The prefix every non-indented line gets by default. */
const DEFAULT_NAME = 'dbx';

/** A warning/error suppression rule: a message/id string or a RegExp. */
export type LogSuppression = string | RegExp;

export interface ToolchainLogger {
    raw(message?: string): void;
    rawError(message?: string): void;
    write(channel: LogChannel, text: string): void;
    debug(message?: string): void;
    info(message?: string): void;
    success(message?: string): void;
    warn(message?: string, id?: string): void;
    error(message?: string, id?: string): void;
}

export interface LoggerOptions {
    /** Use a custom logger implementation instead of the built-in clack sink. */
    logger?: ToolchainLogger;
    /** Minimum level to print. @default `info` */
    level?: LogLevel;
    /**
     * Force colors on/off (default: on). The toolchain colors its output by
     * default; `--no-color` or `logger.color: false` turn it off.
     */
    color?: boolean;
    /** Prefix non-indented lines with `<name>:`. @default `dbx` */
    name?: string;
    /**
     * Silence matching warnings/errors. A string matches an emitted id (exact)
     * or a message substring; a `/pattern/flags` string or RegExp is a regex.
     */
    suppress?: LogSuppression | LogSuppression[];
}

export interface Logger extends ToolchainLogger {
    /** The configured level. */
    readonly level: LogLevel;
    /** A `picocolors` color set honoring the color setting. */
    readonly colors: Colors;
    /** Machine-readable output: raw to stdout, no prefix, no decoration. */
    raw(message?: string): void;
    /** Raw output to stderr, no prefix, no decoration. */
    rawError(message?: string): void;
    /** Write `text` verbatim to a channel (no prefix, no decoration, no newline). */
    write(channel: LogChannel, text: string): void;
    debug(message?: string): void;
    info(message?: string): void;
    success(message?: string): void;
    warn(message?: string, id?: string): void;
    /** Log an error; an `Error` also prints its (dimmed red) stack trace. */
    error(message?: string | Error, id?: string): void;
}

/** Whether a value is a valid {@link LogLevel}. */
export function isLogLevel(value: unknown): value is LogLevel {
    return typeof value === 'string' && (LOG_LEVELS as readonly string[]).includes(value);
}

/** Coerce a possibly-invalid level to a known one. @default `info` */
export function normalizeLogLevel(value: unknown, fallback: LogLevel = 'info'): LogLevel {
    return isLogLevel(value) ? value : fallback;
}

/**
 * Strip ANSI SGR escape codes from `text`. Used to keep help/error output plain
 * when the logger's colours are disabled (`--no-color` or
 * `logger.color: false`).
 */
export function stripAnsi(text: string): string {
    // eslint-disable-next-line no-control-regex
    return text.replace(/\x1b\[[0-9;]*m/g, '');
}

/**
 * A path-like token in an error message: an absolute (`C:\…`, `/…`) or relative
 * path, or a file name with a common config/source extension.
 */
const ERROR_PATH =
    /((?:[A-Za-z]:)?(?:[\\/][^\s:'"`()[\]{}]+)+|\b[\w@.+-]+\.(?:[cm]?[jt]sx?|jsonc?|mdx?|ya?ml|toml|txt)\b)/g;

/** Render error text: red, with path-like tokens dimmed. */
function errorText(text: string, colors: Colors): string {
    return text
        .split(ERROR_PATH)
        .map((part, index) => (index % 2 === 1 ? colors.dim(colors.red(part)) : colors.red(part)))
        .join('');
}

/** Dim path-like tokens in a human message (info/debug). */
function dimPaths(text: string, colors: Colors): string {
    return text
        .split(ERROR_PATH)
        .map((part, index) => (index % 2 === 1 ? colors.dim(part) : part))
        .join('');
}

/**
 * Format an error for the CLI: the message is red (paths dimmed red) and the
 * stack frames are dimmed red. Colours are no-ops when the logger has colour
 * disabled, so the same helper works for `--no-color`.
 */
export function formatError(
    error: unknown,
    colors: Colors = pc.createColors(true),
    options: { stack?: boolean } = {}
): string {
    const value = error instanceof Error ? error : new Error(String(error));
    const message = errorText(value.message, colors);
    if (options.stack === false || !value.stack) return message;
    const frames = value.stack
        .split('\n')
        .slice(1)
        .map(line => line.trim())
        .filter(Boolean)
        .map(line => colors.dim(colors.red(line)));
    return frames.length > 0 ? `${message}\n${frames.join('\n')}` : message;
}

/** A clack `log.*` renderer. */
type ClackLog = (message: string, opts?: LogMessageOptions) => void;

/**
 * Hooks run around every built-in log write. The spinner registers a pause/
 * resume pair here so its animation is cleared before a log line is printed and
 * restored afterwards instead of being overwritten by it.
 */
export interface LogWriteHooks {
    before?(): void;
    after?(): void;
}

let writeHooks: LogWriteHooks | undefined;

/** Register (or clear) the hooks that bracket every log write. */
export function setLogWriteHooks(hooks?: LogWriteHooks): void {
    writeHooks = hooks;
}

/** Run a write with the active spinner paused/resumed around it. */
function withWriteHooks(write: () => void): void {
    writeHooks?.before?.();
    try {
        write();
    } finally {
        writeHooks?.after?.();
    }
}

/** Normalize the suppression option into an array. */
function suppressionList(value: LoggerOptions['suppress']): LogSuppression[] {
    if (value === undefined) return [];
    return Array.isArray(value) ? value : [value];
}

/** Parse a `/pattern/flags` string, or return undefined for a plain string. */
function slashRegex(value: string): RegExp | undefined {
    if (value.length < 2 || !value.startsWith('/')) return undefined;
    const last = value.lastIndexOf('/');
    if (last <= 0) return undefined;
    try {
        return new RegExp(value.slice(1, last), value.slice(last + 1));
    } catch {
        return undefined;
    }
}

/** Whether a suppression rule matches a message or its optional id. */
function suppressionMatches(
    rule: LogSuppression,
    message: string,
    id: string | undefined
): boolean {
    if (rule instanceof RegExp) {
        // A stateful `g`/`y` regex would alternate matches between calls.
        rule.lastIndex = 0;
        if (rule.test(message)) return true;
        if (!id) return false;
        rule.lastIndex = 0;
        return rule.test(id);
    }
    const regex = slashRegex(rule);
    if (regex) return regex.test(message) || (id ? regex.test(id) : false);
    const needle = rule.toLowerCase();
    return (
        (id !== undefined && id.toLowerCase() === needle) || message.toLowerCase().includes(needle)
    );
}

/** Create a logger with the given options. */
export function createLogger(options: LoggerOptions = {}): Logger {
    const level = normalizeLogLevel(options.level);
    const threshold = LEVELS[level];
    const colors: Colors = pc.createColors(options.color ?? true);
    const prefix = options.name ? `${options.name}: ` : '';
    const suppress = suppressionList(options.suppress);
    const isSuppressed = (message: string, id: string | undefined): boolean =>
        suppress.some(rule => suppressionMatches(rule, message, id));
    // clack colours via Node's `util.styleText`, which reads the environment —
    // apply the resolved colour there so `--no-color` / `logger.color: false`
    // reach it too. An undefined colour leaves the environment alone (autodetect).
    if (typeof options.color === 'boolean') applyColorEnv(options.color);

    const withPrefix = (message: string): string =>
        !prefix || message === '' || /^\s/.test(message)
            ? message
            : `${colors.dim(prefix)}${message}`;

    const withId = (message: string, id: string | undefined): string =>
        id ? `[${formatMessageId(id)}] ${message}` : message;

    // Level-coloured human output. Errors get the richer formatter (red message,
    // dimmed paths + stack) and keep the `[ID]` prefix for suppression/debugging.
    const plainMessage = (message: string): string => withPrefix(dimPaths(message, colors));
    const successMessage = (message: string): string => colors.green(withPrefix(message));
    const debugMessage = (message: string): string => colors.dim(withPrefix(message));
    const warnMessage = (message: string, id?: string): string =>
        colors.yellow(withPrefix(withId(message, id)));
    const errorMessage = (message: string | Error | undefined, id?: string): string => {
        const text =
            message instanceof Error
                ? formatError(message, colors)
                : errorText(message ?? '', colors);
        return withPrefix(withId(text, id));
    };

    // clack renders each message as one line: `<symbol>  <message>` (spacing 0
    // drops the blank guide lines, multi-line messages get the guide bar).
    const render = (fn: ClackLog, message: string, output?: NodeJS.WriteStream): void => {
        fn(message, { spacing: 0, ...(output ? { output } : {}) });
    };

    const custom = options.logger;
    if (custom) {
        return {
            level,
            colors,
            raw: (message = '') => withWriteHooks(() => custom.raw(message)),
            rawError: (message = '') => withWriteHooks(() => custom.rawError(message)),
            write: (channel, text) => withWriteHooks(() => custom.write(channel, text)),
            debug: (message = '') => {
                if (threshold <= LEVELS.debug) withWriteHooks(() => custom.debug(message));
            },
            info: (message = '') => {
                if (threshold <= LEVELS.info) withWriteHooks(() => custom.info(message));
            },
            success: (message = '') => {
                if (threshold <= LEVELS.info) withWriteHooks(() => custom.success(message));
            },
            warn: (message = '', id?: string) => {
                if (threshold <= LEVELS.warn && !isSuppressed(message, id)) {
                    withWriteHooks(() => custom.warn(message, id));
                }
            },
            error: (message = '', id?: string) => {
                if (threshold <= LEVELS.error && !isSuppressed(String(message), id)) {
                    const text = message instanceof Error ? formatError(message, colors) : message;
                    withWriteHooks(() => custom.error(text, id));
                }
            },
        };
    }

    return {
        level,
        colors,
        raw: (message = '') =>
            withWriteHooks(() => {
                process.stdout.write(`${message}\n`);
            }),
        rawError: (message = '') =>
            withWriteHooks(() => {
                process.stderr.write(`${message}\n`);
            }),
        write: (channel, text) =>
            withWriteHooks(() => {
                if (channel === 'err') process.stderr.write(text);
                else process.stdout.write(text);
            }),
        debug: (message = '') => {
            if (threshold <= LEVELS.debug) {
                withWriteHooks(() => render(clackLog.message, debugMessage(message)));
            }
        },
        info: (message = '') => {
            if (threshold <= LEVELS.info) {
                withWriteHooks(() => render(clackLog.info, plainMessage(message)));
            }
        },
        success: (message = '') => {
            if (threshold <= LEVELS.info) {
                withWriteHooks(() => render(clackLog.success, successMessage(message)));
            }
        },
        warn: (message = '', id?: string) => {
            if (threshold <= LEVELS.warn && !isSuppressed(message, id)) {
                withWriteHooks(() =>
                    render(clackLog.warn, warnMessage(message, id), process.stderr)
                );
            }
        },
        error: (message = '', id?: string) => {
            if (
                threshold <= LEVELS.error &&
                !isSuppressed(message instanceof Error ? message.message : message, id)
            ) {
                withWriteHooks(() =>
                    render(clackLog.error, errorMessage(message, id), process.stderr)
                );
            }
        },
    };
}

/** A `dbx.config.*` `logger` section value. */
export interface LoggerConfig {
    enabled?: boolean;
    level?: LogLevel;
    color?: boolean;
    name?: string;
    suppress?: LogSuppression | LogSuppression[];
    /** A custom logger implementation (config files only). */
    logger?: ToolchainLogger;
}

let configOptions: LoggerOptions = {};
let overrideOptions: LoggerOptions = {};

function pick(options: LoggerConfig | boolean | undefined): LoggerOptions {
    if (options === false) return { level: 'silent' };
    if (!options || typeof options !== 'object') return {};
    if (options.enabled === false) return { level: 'silent' };
    return {
        ...(isLogLevel(options.level) ? { level: options.level } : {}),
        ...(typeof options.color === 'boolean' ? { color: options.color } : {}),
        ...(typeof options.name === 'string' ? { name: options.name } : {}),
        ...(options.suppress !== undefined ? { suppress: options.suppress } : {}),
        ...(options.logger ? { logger: options.logger } : {}),
    };
}

/** The environment before dbx first forced a colour (restored on reset). */
let colorEnvSnapshot: { NO_COLOR?: string; FORCE_COLOR?: string } | undefined;

/**
 * Apply the resolved colour to the environment so clack (Node's `util.styleText`)
 * honours it: `FORCE_COLOR` when on, `NO_COLOR` when off.
 */
function applyColorEnv(color: boolean): void {
    colorEnvSnapshot ??= {
        ...(process.env.NO_COLOR !== undefined ? { NO_COLOR: process.env.NO_COLOR } : {}),
        ...(process.env.FORCE_COLOR !== undefined ? { FORCE_COLOR: process.env.FORCE_COLOR } : {}),
    };
    if (color) {
        delete process.env.NO_COLOR;
        process.env.FORCE_COLOR = '1';
    } else {
        delete process.env.FORCE_COLOR;
        process.env.NO_COLOR = '1';
    }
}

/** Undo a forced colour (config reset): `NO_COLOR`/`FORCE_COLOR` go back to the caller's values. */
function restoreColorEnv(): void {
    if (!colorEnvSnapshot) return;
    for (const key of ['NO_COLOR', 'FORCE_COLOR'] as const) {
        const value = colorEnvSnapshot[key];
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
    }
    colorEnvSnapshot = undefined;
}

/**
 * Rebuild the active logger. Importing the logger never mutates the host's
 * colour environment, and neither does an ordinary config load: only an
 * explicit `color` setting (the CLI, a config section, or `configureLogger`)
 * writes `FORCE_COLOR`/`NO_COLOR`, so `NO_COLOR` from the environment survives
 * and keeps suppressing spinners and colour.
 */
function build(): Logger {
    const options: LoggerOptions = { name: DEFAULT_NAME, ...configOptions, ...overrideOptions };
    // Dropping an explicit colour setting must restore the caller's environment
    // (an external `NO_COLOR` was snapshotted, not deleted for good).
    if (typeof options.color !== 'boolean') restoreColorEnv();
    return createLogger(options);
}

let active = build();

/** A human log entry held while a spinner owns the terminal. */
interface BufferedLog {
    level: 'debug' | 'info' | 'success' | 'warn' | 'error';
    message: string | Error;
    id?: string;
}

let logBuffer: BufferedLog[] | undefined;

function emitBufferedLog(entry: BufferedLog): void {
    switch (entry.level) {
        case 'debug':
            active.debug(entry.message as string);
            break;
        case 'info':
            active.info(entry.message as string);
            break;
        case 'success':
            active.success(entry.message as string);
            break;
        case 'warn':
            active.warn(entry.message as string, entry.id);
            break;
        case 'error':
            active.error(entry.message, entry.id);
            break;
    }
}

/**
 * Hold human log output until the returned `release()` is called. Spinners use
 * this so their animation owns the terminal line; task lines are flushed once
 * the spinner has stopped instead of being interleaved with every frame.
 * Nested buffers append to the outer one.
 */
export function bufferLogs(): () => void {
    const previous = logBuffer;
    logBuffer = [];
    let released = false;
    return () => {
        if (released) return;
        released = true;
        const buffered = logBuffer;
        logBuffer = previous;
        if (!buffered) return;
        for (const entry of buffered) {
            if (logBuffer) logBuffer.push(entry);
            else emitBufferedLog(entry);
        }
    };
}

function pushLog(entry: BufferedLog): void {
    if (logBuffer) logBuffer.push(entry);
    else emitBufferedLog(entry);
}

/** Apply the `logger` section from the loaded `dbx.config.*`. */
export function setLogConfig(options: LoggerConfig | boolean | undefined): void {
    configOptions = pick(options);
    active = build();
}

/** Apply logger overrides from the CLI (they win over the config). */
export function setLogOverrides(options: LoggerOptions): void {
    overrideOptions = options;
    active = build();
}

/** Configure the active logger directly (same as the CLI overrides). */
export function configureLogger(options: LoggerOptions): void {
    setLogOverrides(options);
}

/** The current CLI overrides (a command merges, rather than replaces, these). */
export function getLogOverrides(): LoggerOptions {
    return overrideOptions;
}

/** The active logger instance. */
export function getLogger(): Logger {
    return active;
}

/** The active logger; every call delegates to the current instance. */
export const logger: Logger = {
    get level() {
        return active.level;
    },
    get colors() {
        return active.colors;
    },
    raw: (message = '') => active.raw(message),
    rawError: (message = '') => active.rawError(message),
    write: (channel, text) => active.write(channel, text),
    debug: (message = '') => pushLog({ level: 'debug', message }),
    info: (message = '') => pushLog({ level: 'info', message }),
    success: (message = '') => pushLog({ level: 'success', message }),
    warn: (message = '', id?: string) => pushLog({ level: 'warn', message, ...(id ? { id } : {}) }),
    error: (message = '', id?: string) =>
        pushLog({ level: 'error', message, ...(id ? { id } : {}) }),
};
