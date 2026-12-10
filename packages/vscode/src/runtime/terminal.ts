import type { ChildProcess } from 'node:child_process';

import * as vscode from 'vscode';

import { cliInvocation, exitCodeOf, killCliProcess, spawnCli } from '../cli/index.js';

export interface TerminalRunResult {
    code: number;
    /** The command's raw stdout/stderr (also mirrored to the output channel). */
    output: string;
}

interface TerminalJob {
    cwd: string;
    args: string[];
    signal?: AbortSignal;
    resolve: (result: TerminalRunResult) => void;
}

function displayArgs(args: string[]): string {
    return args.map(arg => (/\s/.test(arg) ? JSON.stringify(arg) : arg)).join(' ');
}

/** A terminal that stays open and runs one CLI command at a time. */
class DbxPseudoterminal implements vscode.Pseudoterminal {
    private readonly writeEmitter = new vscode.EventEmitter<string>();
    readonly onDidWrite = this.writeEmitter.event;
    private readonly closeEmitter = new vscode.EventEmitter<number>();
    readonly onDidClose = this.closeEmitter.event;

    private readonly queue: TerminalJob[] = [];
    private child?: ChildProcess;
    private current?: TerminalJob;
    private opened = false;
    private closed = false;

    constructor(private readonly onOutput?: (text: string) => void) {}

    get isClosed(): boolean {
        return this.closed;
    }

    run(job: TerminalJob): void {
        this.queue.push(job);
        this.startNext();
    }

    open(): void {
        this.opened = true;
        this.startNext();
    }

    close(): void {
        if (this.closed) return;
        this.closed = true;
        if (this.child) killCliProcess(this.child);
        this.failQueue();
        this.closeEmitter.fire(0);
    }

    handleInput(data: string): void {
        this.child?.stdin?.write(data);
    }

    private startNext(): void {
        if (!this.opened || this.closed || this.child || this.queue.length === 0) return;
        const job = this.queue.shift()!;
        if (job.signal?.aborted) {
            job.resolve({ code: 1, output: 'dbx action cancelled\n' });
            this.startNext();
            return;
        }
        this.current = job;
        const command = `$ ${cliInvocation(job.cwd)} ${displayArgs(job.args)}`;
        // The terminal is a results view: the command line and exit status are
        // noise. Keep them in the output channel for diagnostics.
        this.onOutput?.(`\n> ${command}\n`);

        let child: ChildProcess;
        try {
            child = spawnCli(job.cwd, job.args, {
                env: { ...process.env, FORCE_COLOR: '1' },
            });
        } catch (error) {
            this.write(`\r\n\x1b[31mdbx: ${String(error)}\x1b[0m\r\n`);
            this.onOutput?.(`dbx: ${String(error)}\n`);
            job.resolve({ code: 1, output: String(error) });
            this.current = undefined;
            this.startNext();
            return;
        }
        this.child = child;
        let output = '';
        let settled = false;
        const write = (text: string): void => {
            output += text;
            this.write(text);
            this.onOutput?.(text);
        };
        const onAbort = (): void => {
            this.write('\r\n\x1b[33mCancelling...\x1b[0m\r\n');
            killCliProcess(child);
        };
        job.signal?.addEventListener('abort', onAbort, { once: true });
        child.stdout?.setEncoding('utf8');
        child.stderr?.setEncoding('utf8');
        child.stdout?.on('data', (text: string) => write(text));
        child.stderr?.on('data', (text: string) => write(text));
        const finish = (code: number | null | undefined, signal?: string | null): void => {
            if (settled) return;
            settled = true;
            job.signal?.removeEventListener('abort', onAbort);
            this.child = undefined;
            this.current = undefined;
            const exit = exitCodeOf(code, (signal ?? null) as NodeJS.Signals | null);
            this.onOutput?.(`\n[dbx exited ${exit}]\n`);
            job.resolve({ code: exit, output });
            this.startNext();
        };
        child.on('error', error => {
            this.write(`\r\n\x1b[31mdbx: ${String(error)}\x1b[0m\r\n`);
            this.onOutput?.(`dbx: ${String(error)}\n`);
            finish(1);
        });
        child.on('close', (code, signal) => finish(code, signal));
    }

    private write(text: string): void {
        this.writeEmitter.fire(text.replace(/\r?\n/g, '\r\n'));
    }

    private failQueue(): void {
        if (this.current) {
            this.current.resolve({ code: 1, output: 'dbx terminal closed\n' });
            this.current = undefined;
        }
        for (const job of this.queue.splice(0)) {
            job.resolve({ code: 1, output: 'dbx terminal closed\n' });
        }
    }
}

/** Reusable terminal-backed CLI runner for manual actions. */
export class TerminalRunner {
    private pty?: DbxPseudoterminal;
    private terminal?: vscode.Terminal;

    constructor(
        private readonly options: { name?: string; onOutput?: (text: string) => void } = {}
    ) {}

    run(cwd: string, args: string[], signal?: AbortSignal): Promise<TerminalRunResult> {
        if (!this.pty || this.pty.isClosed) {
            this.pty = new DbxPseudoterminal(this.options.onOutput);
            this.terminal = vscode.window.createTerminal({
                name: this.options.name ?? 'deltabox toolchain',
                pty: this.pty,
            });
        }
        // Open the panel but keep editor focus so an action does not interrupt
        // typing.
        this.terminal?.show(true);
        return new Promise<TerminalRunResult>(resolve => {
            this.pty!.run({ cwd, args, ...(signal ? { signal } : {}), resolve });
        });
    }

    dispose(): void {
        this.pty?.close();
        this.pty = undefined;
        this.terminal = undefined;
    }
}
