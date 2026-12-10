import type { ChildProcess } from 'node:child_process';
import path from 'node:path';

import * as vscode from 'vscode';

import { config, shouldOpenTerminal } from '../config/index.js';
import { NO_WORKSPACES_WARNING } from '../constants/index.js';
import { TerminalRunner } from '../runtime/terminal.js';
import type {
    ActionCancellation,
    CliRunner,
    CliRunnerOptions,
    Project,
    RemovedFile,
    RunCliOptions,
} from '../types/index.js';
import {
    captureCli,
    cliInvocation,
    exitCodeOf,
    killCliProcess,
    projectRoot,
    spawnCli,
    workspaceRoots,
} from './index.js';

/**
 * Commands whose `--json` output a notification can format. Only captured runs
 * request it, so terminal actions keep the CLI's human-readable output.
 */
const JSON_OUTPUT_COMMANDS = new Set([
    'cleanup',
    'cleanup turbo',
    'disable',
    'enable',
    'enabled',
    'mcp list',
    'migrate list',
    'project config',
    'projects',
    'providers',
    'registry',
    'reset',
    'sync',
    'template add',
    'template info',
    'template list',
    'template registry',
    'template remove',
    'tsconfig',
    'version',
]);

/** The command words before the first flag (`mcp list --json` -> `mcp list`). */
function commandWords(args: string[]): string {
    const words: string[] = [];
    for (const arg of args) {
        if (arg.startsWith('-')) break;
        words.push(arg);
    }
    return words.join(' ');
}

/** Add `--json` to a captured run when the command can print structured output. */
function withJsonOutput(args: string[]): string[] {
    if (args.includes('--json')) return args;
    return JSON_OUTPUT_COMMANDS.has(commandWords(args)) ? [...args, '--json'] : args;
}

/** The runner-side handle carries the abort signal used by the spawned CLI. */
interface ActiveAction extends ActionCancellation {
    readonly signal: AbortSignal;
    commandId?: string;
    args?: string[];
    terminal: boolean;
    output: string;
    failed: boolean;
}

export function createCliRunner({
    output,
    failures,
    onManifestsChanged,
    onProjectInit,
}: CliRunnerOptions): CliRunner {
    let child: ChildProcess | undefined;
    let activeAction: ActiveAction | undefined;
    const terminalRunner = new TerminalRunner({
        name: 'deltabox toolchain',
        onOutput: text => output.append(text),
    });
    // The tsconfig "no workspaces" warning is shown once per session (a sync
    // runs on every watched change, so a notification each time would nag).
    let warnedNoWorkspaces = false;

    const beginAction = (commandId?: string): ActionCancellation | undefined => {
        // One action at a time: a second action would otherwise race over the
        // same output channel and could not be cancelled independently.
        if (activeAction) return undefined;
        const controller = new AbortController();
        const action: ActiveAction = {
            commandId,
            terminal: false,
            output: '',
            failed: false,
            get cancelled() {
                return controller.signal.aborted;
            },
            signal: controller.signal,
            cancel: () => controller.abort(),
        };
        activeAction = action;
        return action;
    };

    const endAction = (action: ActionCancellation): void => {
        if (activeAction === action) activeAction = undefined;
    };

    const isActionCancelled = (): boolean => activeAction?.cancelled === true;

    /** Sync through the CLI's JSON output so removed files can be restored. */
    const runSyncCli = async (
        cwd: string,
        args: string[],
        useTerminal: boolean
    ): Promise<number> => {
        const action = activeAction;
        const signal = action?.signal;
        if (signal?.aborted) return 1;
        if (useTerminal) {
            const result = await terminalRunner.run(cwd, args, signal);
            if (action) {
                action.args = args;
                action.output = result.output;
                if (result.code !== 0) action.failed = true;
            }
            if (result.code === 0) {
                failures.clear(cwd, args);
                onManifestsChanged();
            } else if (!signal?.aborted) {
                failures.notify(cwd, args, result.output || 'command failed');
            }
            return result.code;
        }
        output.appendLine(`\n> ${cliInvocation(cwd)} ${args.join(' ')} --json  (${cwd})`);
        const result = await captureCli(cwd, [...args, '--json'], undefined, undefined, signal);
        if (action) {
            action.args = [...args, '--json'];
            action.output = result.stdout || result.stderr;
            if (result.code !== 0) action.failed = true;
        }
        output.append(result.stdout || result.stderr);
        let removed: RemovedFile[] = [];
        if (result.code === 0) {
            failures.clear(cwd, args);
            // The manifests changed: redraw the managed-file decorations.
            onManifestsChanged();
            try {
                const parsed = JSON.parse(result.stdout) as {
                    removedFiles?: RemovedFile[];
                    results?: { result?: { removedFiles?: RemovedFile[] } }[];
                };
                removed = parsed.results
                    ? parsed.results.flatMap(entry => entry.result?.removedFiles ?? [])
                    : (parsed.removedFiles ?? []);
            } catch {
                // non-JSON output; nothing to notify
            }
        } else if (!signal?.aborted) {
            failures.notify(cwd, args, result.stderr || result.stdout);
        }
        if (!signal?.aborted) await failures.notifyRemoved(cwd, removed);
        return result.code;
    };

    /** Add `--configless` to sync/watch when the workspace opted in. */
    const withConfigless = (args: string[]): string[] => {
        if (args[0] !== 'sync' && args[0] !== 'watch') return args;
        if (!config().get<boolean>('manageConfigless', false)) return args;
        if (args.includes('--configless')) return args;
        return [...args, '--configless'];
    };

    /** Add the managed-file formatting settings to a `sync` invocation. */
    const withFormatting = (args: string[]): string[] => {
        if (args[0] !== 'sync') return args;
        const cfg = config();
        const out = [...args];
        if (
            cfg.get<boolean>('formatManagedFiles', true) === false &&
            !out.includes('--no-format')
        ) {
            out.push('--no-format');
        }
        if (
            cfg.get<boolean>('formatManagedFilesFix', true) === false &&
            !out.includes('--no-format-fix')
        ) {
            out.push('--no-format-fix');
        }
        const command = cfg.get<string>('formatManagedFilesCommand', '').trim();
        if (command && !out.includes('--format-command')) out.push('--format-command', command);
        const exclude = cfg.get<string[]>('formatManagedFilesExclude', []);
        if (exclude.length > 0 && !out.includes('--format-exclude')) {
            out.push('--format-exclude', ...exclude);
        }
        return out;
    };

    const runCli = (cwd: string, args: string[], options: RunCliOptions = {}): Promise<number> => {
        const action = activeAction;
        const signal = action?.signal;
        if (signal?.aborted) return Promise.resolve(1);
        // Never add `--strict`: the extension must keep working when a workspace
        // config is broken. The CLI is tolerant by default and reports the
        // failure as a warning/output-channel error instead of taking the views
        // down.
        const cliArgs = withFormatting(withConfigless(args));
        const useTerminal = options.terminal !== false && shouldOpenTerminal(action?.commandId);
        const capturedArgs = withJsonOutput(cliArgs);
        if (action) {
            action.args = useTerminal ? cliArgs : capturedArgs;
            action.terminal = useTerminal;
        }
        if (cliArgs[0] === 'sync' && !cliArgs.includes('--check') && !cliArgs.includes('--json')) {
            return runSyncCli(cwd, cliArgs, useTerminal);
        }
        if (useTerminal) {
            return terminalRunner.run(cwd, cliArgs, signal).then(result => {
                if (action) {
                    action.output = result.output;
                    if (result.code !== 0) action.failed = true;
                }
                if (result.code === 0) failures.clear(cwd, cliArgs);
                else if (!signal?.aborted) {
                    failures.notify(cwd, cliArgs, result.output || 'command failed');
                }
                return result.code;
            });
        }
        output.appendLine(`\n> ${cliInvocation(cwd)} ${capturedArgs.join(' ')}  (${cwd})`);
        return new Promise<number>(resolve => {
            let proc: ChildProcess;
            try {
                proc = spawnCli(cwd, capturedArgs);
            } catch (error) {
                output.appendLine(`dbx: ${String(error)}`);
                if (action) {
                    action.failed = true;
                    action.output = String(error);
                }
                if (!signal?.aborted) failures.notify(cwd, capturedArgs, String(error));
                resolve(1);
                return;
            }
            child = proc;
            const onAbort = (): void => killCliProcess(proc);
            signal?.addEventListener('abort', onAbort, { once: true });
            let captured = '';
            const capture = (d: Buffer): void => {
                const text = d.toString();
                output.append(text);
                captured += text;
            };
            proc.stdout?.on('data', capture);
            proc.stderr?.on('data', capture);
            proc.on('error', error => {
                signal?.removeEventListener('abort', onAbort);
                output.appendLine(`dbx: ${String(error)}`);
                child = undefined;
                if (action) {
                    action.failed = true;
                    action.output = `${captured}\n${String(error)}`.trim();
                }
                if (!signal?.aborted)
                    failures.notify(cwd, cliArgs, `${captured}\n${String(error)}`);
                resolve(1);
            });
            proc.on('close', (code, exitSignal) => {
                signal?.removeEventListener('abort', onAbort);
                child = undefined;
                if (!warnedNoWorkspaces && NO_WORKSPACES_WARNING.test(captured)) {
                    warnedNoWorkspaces = true;
                    void vscode.window
                        .showWarningMessage(
                            'deltabox: no workspace tsconfig files were found, but project references/composite (or a workspaces tsconfig) are configured. See the output channel.',
                            'Show output'
                        )
                        .then(choice => {
                            if (choice === 'Show output') output.show();
                        });
                }
                const exitCode = exitCodeOf(code, exitSignal);
                if (action) {
                    action.output = captured;
                    if (exitCode !== 0) action.failed = true;
                }
                if (exitCode === 0) failures.clear(cwd, capturedArgs);
                else if (!signal?.aborted) failures.notify(cwd, capturedArgs, captured);
                resolve(exitCode);
            });
        });
    };

    const runRoots = async (args: string[], options?: RunCliOptions): Promise<number[]> => {
        const roots = workspaceRoots();
        const results: number[] = [];
        for (const root of roots) results.push(await runCli(root, args, options));
        return results;
    };

    const runProjects = async (
        projects: Project[],
        args: string[],
        options?: RunCliOptions
    ): Promise<number[]> => {
        const results: number[] = [];
        for (const project of projects) {
            const code = await runCli(project.dir, args, options);
            output.appendLine(`dbx: ${project.label} exited ${code}`);
            results.push(code);
        }
        return results;
    };

    const runRootCli = async (args: string[], options?: RunCliOptions): Promise<number> => {
        const root = projectRoot() ?? process.cwd();
        const code = await runCli(root, args, options);
        if (code !== 0 && !isActionCancelled()) {
            vscode.window.showWarningMessage(
                `deltabox: \`dbx ${args.join(' ')}\` failed. See the output channel.`
            );
            output.show();
        }
        return code;
    };

    const initProject = async (command: string): Promise<void> => {
        const name = await vscode.window.showInputBox({
            prompt: `Name for the new ${command === 'project init monorepo' ? 'monorepo' : 'project'}`,
            placeHolder: 'my-app',
        });
        if (!name) return;
        const base = projectRoot() ?? process.cwd();
        const out = await vscode.window.showInputBox({
            prompt: 'Output directory',
            value: path.join(base, name),
        });
        if (!out) return;
        await runRootCli([...command.split(/\s+/), '--name', name, '--out', out]);
        onProjectInit();
    };

    return {
        runCli,
        runRoots,
        runProjects,
        runRootCli,
        initProject,
        beginAction,
        endAction,
        isActionCancelled,
        dispose: () => {
            activeAction?.cancel();
            activeAction = undefined;
            if (child) killCliProcess(child);
            child = undefined;
            terminalRunner.dispose();
        },
    };
}
