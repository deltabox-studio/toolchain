import { EventEmitter } from 'node:events';

import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';

const mocks = vi.hoisted(() => ({
    options: [] as Array<{ name: string; pty: unknown }>,
    spawn: vi.fn(),
    kill: vi.fn(),
    children: [] as EventEmitter[],
    writes: [] as string[],
}));

vi.mock('vscode', () => {
    class Emitter<T> {
        private readonly listeners = new Set<(value: T) => void>();
        readonly event = (listener: (value: T) => void) => {
            this.listeners.add(listener);
            return { dispose: () => this.listeners.delete(listener) };
        };
        fire(value: T): void {
            for (const listener of this.listeners) listener(value);
        }
    }
    return {
        EventEmitter: Emitter,
        window: {
            createTerminal: (options: {
                name: string;
                pty: {
                    open: (d?: unknown) => void;
                    onDidWrite: (listener: (text: string) => void) => { dispose: () => void };
                };
            }) => {
                mocks.options.push(options);
                options.pty.onDidWrite(text => mocks.writes.push(text));
                options.pty.open({ columns: 80, rows: 24 });
                return { show: vi.fn(), dispose: vi.fn(), exitStatus: undefined };
            },
        },
    };
});

vi.mock('../src/cli/index.js', () => ({
    cliInvocation: () => 'dbx',
    exitCodeOf: (code: number | null | undefined, signal: string | null | undefined) =>
        code ?? (signal ? 1 : 0),
    killCliProcess: mocks.kill,
    spawnCli: mocks.spawn,
}));

import { TerminalRunner } from '../src/runtime/terminal.js';

class FakeStream extends EventEmitter {
    setEncoding(): void {}
}

function fakeChild(): EventEmitter & {
    pid: number;
    stdout: FakeStream;
    stderr: FakeStream;
    stdin: { write: ReturnType<typeof vi.fn> };
} {
    return Object.assign(new EventEmitter(), {
        pid: 100 + mocks.children.length,
        stdout: new FakeStream(),
        stderr: new FakeStream(),
        stdin: { write: vi.fn() },
    });
}

describe('terminal CLI runner', () => {
    beforeEach(() => {
        mocks.options.length = 0;
        mocks.children.length = 0;
        mocks.writes.length = 0;
        mocks.spawn.mockReset();
        mocks.kill.mockReset();
        mocks.spawn.mockImplementation(() => {
            const child = fakeChild();
            mocks.children.push(child);
            return child;
        });
        mocks.kill.mockImplementation((child: EventEmitter) => {
            child.emit('close', null, 'SIGKILL');
        });
    });

    it('shows only the action output in a reusable terminal', async () => {
        const output: string[] = [];
        const runner = new TerminalRunner({ onOutput: text => output.push(text) });
        const first = runner.run('/repo', ['changelog', '--dry-run']);

        expect(mocks.options).toHaveLength(1);

        const child = mocks.children[0]! as EventEmitter & { stdout: FakeStream };
        child.stdout.emit('data', 'Preview written.\n');
        child.emit('close', 0, null);
        await expect(first).resolves.toEqual({
            code: 0,
            output: 'Preview written.\n',
        });
        expect(mocks.writes.join('')).not.toContain('$ dbx changelog --dry-run');
        expect(mocks.writes.join('')).toContain('Preview written.');
        expect(mocks.writes.join('')).not.toContain('[dbx exited 0]');
        expect(output.join('')).toContain('> $ dbx changelog --dry-run');
        expect(output.join('')).toContain('[dbx exited 0]');

        const second = runner.run('/repo', ['changelog', '--format-only']);
        expect(mocks.options).toHaveLength(1);
        const next = mocks.children[1]!;
        next.emit('close', 0, null);
        await expect(second).resolves.toMatchObject({ code: 0 });
        expect(output.join('')).toContain('> $ dbx changelog --dry-run');
    });

    it('kills the CLI child when the action is cancelled', async () => {
        const runner = new TerminalRunner();
        const controller = new AbortController();
        const pending = runner.run('/repo', ['watch'], controller.signal);
        controller.abort();
        await expect(pending).resolves.toMatchObject({ code: 1 });
        expect(mocks.kill).toHaveBeenCalled();
    });
});
