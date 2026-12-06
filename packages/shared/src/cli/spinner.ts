/**
 * Console spinners for long-running CLI work.
 *
 * Spinners are purely cosmetic: they must never run for machine output
 * (`--json`), colourless/quiet runs, CI, or a non-TTY stream. `withSpinner`
 * makes that decision once, always stops the spinner on errors, and buffers
 * human log lines while it animates so they cannot corrupt the line or create a
 * new spinner frame per message.
 */

import { spinner as clackSpinner } from '@clack/prompts';

import { bufferLogs, getLogOverrides, logger } from './logger.js';

let spinnerOverride: boolean | undefined;

/** The spinner currently rendering (at most one; nested runs reuse it). */
interface ActiveSpinner {
    pause(): void;
    resume(): void;
    cancel(): void;
}

let activeSpinner: ActiveSpinner | undefined;

/**
 * Force spinner rendering on/off for the current command. The CLI sets this
 * from its machine-output flags; `undefined` restores automatic detection.
 */
export function setSpinnerEnabled(enabled: boolean | undefined): void {
    spinnerOverride = enabled;
}

/**
 * Cancel the active spinner (used by the CLI's SIGINT handler) so the line is
 * cleared instead of left dangling when the process exits.
 */
export function cancelActiveSpinner(): void {
    activeSpinner?.cancel();
}

/** Whether a spinner should render for the given stream/environment. */
export function canShowSpinner(
    stream: NodeJS.WriteStream = process.stdout,
    env: NodeJS.ProcessEnv = process.env
): boolean {
    if (spinnerOverride !== undefined) return spinnerOverride;
    if (env.CI) return false;
    if (env.NO_COLOR) return false;
    if (env.TERM === 'dumb') return false;
    if (!stream.isTTY) return false;
    // Colour support is deliberately not required: a monochrome TTY still
    // benefits from a spinner. `--no-color`/`logger.color: false` set
    // `NO_COLOR`, which is checked above.
    if (logger.level === 'silent') return false;
    const overrides = getLogOverrides();
    if (overrides.color === false) return false;
    if (overrides.level === 'silent') return false;
    return true;
}

export interface SpinnerController {
    /** Update the spinner text in place (no new line). */
    message(text: string): void;
}

export interface WithSpinnerOptions<T> {
    /** Text shown while the task runs. */
    start: string;
    /** Text shown on success (defaults to `start`). */
    success?: string | ((result: T) => string);
    /** Text shown on failure (defaults to the error message). */
    fail?: string | ((error: unknown) => string);
    /** Force the spinner on/off instead of auto-detecting. */
    enabled?: boolean;
    /** Output stream used for TTY detection and rendering (default: stdout). */
    stream?: NodeJS.WriteStream;
    /** Environment used for CI/colour detection (default: `process.env`). */
    env?: NodeJS.ProcessEnv;
}

function messageOf<T>(value: string | ((value: T) => string) | undefined, input: T): string {
    return typeof value === 'function' ? value(input) : (value ?? '');
}

/**
 * Run `task` behind a clack spinner. The spinner is stopped on success and
 * failure (and the error rethrown), and no spinner output is produced when the
 * environment is non-interactive. Human log writes are buffered while the
 * spinner owns the line and flushed when it stops, so task lines never corrupt
 * the animation or create a new spinner line per message.
 */
export async function withSpinner<T>(
    task: (spinner: SpinnerController) => Promise<T>,
    options: WithSpinnerOptions<T>
): Promise<T> {
    const enabled = options.enabled ?? canShowSpinner(options.stream, options.env);
    // A nested run inherits the outer spinner; two animations would fight over
    // the same line.
    if (!enabled || activeSpinner) return task({ message: () => {} });

    const spin = clackSpinner({
        ...(options.stream ? { output: options.stream } : {}),
        // The guide bar is repeated around every paused/restarted frame; the
        // log lines are the content, so keep the spinner itself minimal.
        withGuide: false,
    });
    let message = options.start;
    let running = false;

    const start = (): void => {
        spin.start(message);
        running = true;
    };
    const controller: SpinnerController = {
        message: text => {
            message = text;
            spin.message(text);
        },
    };
    const spinner: ActiveSpinner = {
        pause: () => {
            if (!running) return;
            spin.clear();
            running = false;
        },
        resume: () => {
            if (running) return;
            start();
        },
        cancel: () => {
            if (!running) return;
            running = false;
            spin.cancel();
        },
    };

    activeSpinner = spinner;
    const releaseLogs = bufferLogs();
    try {
        start();
        const result = await task(controller);
        message = messageOf(options.success, result) || options.start;
        if (running) {
            // Erase the animation, flush the task lines it displaced, then print
            // the final summary as a normal coloured line.
            spin.clear();
            running = false;
        }
        releaseLogs();
        if (message) logger.success(message);
        return result;
    } catch (error) {
        const fallback = error instanceof Error ? error.message : String(error);
        message = messageOf(options.fail, error) || fallback;
        if (running) {
            // A failure must not be rendered with the green success glyph.
            spin.error(message);
            running = false;
        }
        throw error;
    } finally {
        if (running) {
            spin.stop(message);
            running = false;
        }
        releaseLogs();
        activeSpinner = undefined;
    }
}
