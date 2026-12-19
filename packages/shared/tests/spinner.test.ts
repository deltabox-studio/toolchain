import { PassThrough } from 'node:stream';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import { logger, setLogConfig, setLogOverrides, stripAnsi } from '../src/cli/logger.js';
import { canShowSpinner, setSpinnerEnabled, withSpinner } from '../src/cli/spinner.js';

const tty = { isTTY: true } as NodeJS.WriteStream;
const pipe = { isTTY: false } as NodeJS.WriteStream;

/** Capture stdout (spinner frames + log lines) for the duration of a test. */
function capture(): { text(): string; raw(): string; restore(): void } {
    const chunks: string[] = [];
    const spy = vi.spyOn(process.stdout, 'write').mockImplementation(((chunk: unknown) => {
        chunks.push(String(chunk));
        return true;
    }) as never);
    return {
        text: () => stripAnsi(chunks.join('')),
        raw: () => chunks.join(''),
        restore: () => spy.mockRestore(),
    };
}

const delay = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));

function captureStream(isTTY = true): {
    stream: NodeJS.WriteStream;
    text(): string;
    raw(): string;
} {
    const chunks: string[] = [];
    const stream = new PassThrough();
    Object.assign(stream, { isTTY, columns: 80, rows: 24 });
    stream.on('data', chunk => {
        chunks.push(String(chunk));
    });
    return {
        stream: stream as unknown as NodeJS.WriteStream,
        text: () => stripAnsi(chunks.join('')),
        raw: () => chunks.join(''),
    };
}

describe('withSpinner', () => {
    let cap: ReturnType<typeof capture>;

    beforeEach(() => {
        cap = capture();
    });

    afterEach(() => {
        cap.restore();
        setSpinnerEnabled(undefined);
        setLogOverrides({});
        setLogConfig(undefined);
    });

    it('detects non-interactive environments', () => {
        expect(canShowSpinner(pipe, {})).toBe(false);
        expect(canShowSpinner(tty, { CI: 'true' })).toBe(false);
        expect(canShowSpinner(tty, { NO_COLOR: '1' })).toBe(false);
        expect(canShowSpinner(tty, { TERM: 'dumb' })).toBe(false);
    });

    it('honours an explicit override', () => {
        setSpinnerEnabled(true);
        expect(canShowSpinner(pipe, { CI: 'true', NO_COLOR: '1' })).toBe(true);
        setSpinnerEnabled(false);
        expect(canShowSpinner(tty, {})).toBe(false);
    });

    it('suppresses the spinner for a silent logger config', () => {
        setLogConfig({ level: 'silent' });
        expect(canShowSpinner(tty, {})).toBe(false);
    });

    it('keeps NO_COLOR intact when a config without a colour setting loads', () => {
        const previous = process.env.NO_COLOR;
        process.env.NO_COLOR = '1';
        try {
            setLogConfig(undefined);
            expect(process.env.NO_COLOR).toBe('1');
            expect(canShowSpinner(tty, process.env)).toBe(false);
        } finally {
            if (previous === undefined) delete process.env.NO_COLOR;
            else process.env.NO_COLOR = previous;
            setLogConfig(undefined);
        }
    });

    it('renders a start and success state on a TTY', async () => {
        await expect(
            withSpinner(
                async () => {
                    await delay(120);
                    return 'result';
                },
                { start: 'Working...', success: 'Worked.', enabled: true }
            )
        ).resolves.toBe('result');
        // clack strips trailing dots from spinner messages.
        expect(cap.text()).toContain('Working');
        expect(cap.text()).toContain('Worked');
    });

    it('renders spinner frames to a consumer-supplied stream', async () => {
        const stream = captureStream();
        await withSpinner(
            async () => {
                await delay(200);
                return 'result';
            },
            {
                start: 'Stream work...',
                success: 'Stream done.',
                stream: stream.stream,
                enabled: true,
            }
        );
        expect(stream.text()).toContain('Stream work');
        // The spinner renders to the supplied stream; the final summary still
        // goes through the configured logger output.
        expect(stream.text()).not.toContain('Stream done');
        expect(cap.text()).not.toContain('Stream work');
        expect(cap.text()).toContain('Stream done');
    });

    it('auto-detects a supplied TTY stream and environment', async () => {
        const stream = captureStream(true);
        await withSpinner(
            async () => {
                await delay(200);
                return 'result';
            },
            {
                start: 'Auto work...',
                success: 'Auto done.',
                stream: stream.stream,
                env: {},
            }
        );
        expect(stream.text()).toContain('Auto work');
        expect(cap.text()).toContain('Auto done');
    });

    it('skips rendering for a supplied non-TTY stream without an override', async () => {
        const stream = captureStream(false);
        await expect(
            withSpinner(async () => 'result', {
                start: 'Hidden work...',
                success: 'Hidden done.',
                stream: stream.stream,
                env: {},
            })
        ).resolves.toBe('result');
        expect(stream.text()).toBe('');
        expect(cap.text()).toBe('');
    });

    it('shows the failure message and rethrows', async () => {
        await expect(
            withSpinner(
                async () => {
                    await delay(120);
                    throw new Error('boom');
                },
                { start: 'Working...', fail: 'Failed hard.', enabled: true }
            )
        ).rejects.toThrow('boom');
        expect(cap.text()).toContain('Working');
        expect(cap.text()).toContain('Failed hard.');
        expect(cap.text()).not.toContain('Worked.');
    });

    it('keeps logger output readable while the spinner runs', async () => {
        await withSpinner(
            async () => {
                await delay(120);
                logger.info('task line');
                await delay(120);
            },
            { start: 'Working...', success: 'Worked.', enabled: true }
        );
        const text = cap.text();
        expect(text).toContain('dbx: task line');
        expect(text).toContain('Worked.');
        // The spinner owns the line while it runs; buffered task lines are
        // flushed before the final summary instead of interleaving with frames.
        expect(text.indexOf('dbx: task line')).toBeLessThan(text.indexOf('Worked.'));
    });

    it('updates the spinner message in place', async () => {
        // Clack's spinner ticks every 80ms with Unicode frames and 120ms
        // without them, so wait past both before changing the message.
        await withSpinner(
            async progress => {
                await delay(200);
                progress.message('Step two...');
                await delay(200);
                return 'done';
            },
            { start: 'Step one...', success: 'Done.', enabled: true }
        );
        const text = cap.text();
        expect(text).toContain('Step one');
        expect(text).toContain('Step two');
        expect(text).toContain('Done.');
    });

    it('flushes buffered logs when the task fails', async () => {
        await expect(
            withSpinner(
                async () => {
                    logger.info('before failure');
                    throw new Error('boom');
                },
                { start: 'Working...', fail: 'Failed.', enabled: true }
            )
        ).rejects.toThrow('boom');
        expect(cap.text()).toContain('Failed.');
        expect(cap.text()).toContain('before failure');
    });

    it('runs the task unchanged when suppressed', async () => {
        await expect(
            withSpinner(async () => 'result', { start: 'Working', enabled: false })
        ).resolves.toBe('result');
    });

    it('rethrows a task failure when suppressed', async () => {
        await expect(
            withSpinner(
                async () => {
                    throw new Error('boom');
                },
                { start: 'Working', enabled: false }
            )
        ).rejects.toThrow('boom');
    });
});
