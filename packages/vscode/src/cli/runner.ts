import type { ChildProcess } from 'node:child_process';
import path from 'node:path';

import * as vscode from 'vscode';

import { config } from '../config/index.js';
import { NO_WORKSPACES_WARNING } from '../constants.js';
import type { Project } from '../core/projects.js';
import type { FailureReporter, RemovedFile } from './failures.js';
import { captureCli, cliInvocation, exitCodeOf, spawnCli, workspaceRoots } from './index.js';

export interface CliRunnerOptions {
    output: vscode.OutputChannel;
    failures: FailureReporter;
    /** Redraw the managed-file decorations after a manifest change. */
    onManifestsChanged: () => void;
    /** Refresh the actions view after `project:init*` created a project. */
    onProjectInit: () => void;
}

export interface CliRunner {
    /** Run `dbx <args>` in `cwd`, streaming output to the channel. */
    runCli(cwd: string, args: string[]): Promise<number>;
    runRoots(args: string[]): Promise<number[]>;
    runProjects(projects: Project[], args: string[]): Promise<number[]>;
    /** Run a CLI command in the first workspace root and report failures. */
    runRootCli(args: string[]): Promise<number>;
    /** Prompt for a project name/output directory and run a `project:init*` command. */
    initProject(command: string): Promise<void>;
    /** Kill a still-running child process. */
    dispose(): void;
}

export function createCliRunner({
    output,
    failures,
    onManifestsChanged,
    onProjectInit,
}: CliRunnerOptions): CliRunner {
    let child: ChildProcess | undefined;
    // The tsconfig "no workspaces" warning is shown once per session (a sync
    // runs on every watched change, so a notification each time would nag).
    let warnedNoWorkspaces = false;

    /** Sync through the CLI's JSON output so removed files can be restored. */
    const runSyncCli = async (cwd: string, args: string[]): Promise<number> => {
        output.appendLine(`\n> ${cliInvocation(cwd)} ${args.join(' ')} --json  (${cwd})`);
        const result = await captureCli(cwd, [...args, '--json']);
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
        } else {
            failures.notify(cwd, args, result.stderr || result.stdout);
        }
        await failures.notifyRemoved(cwd, removed);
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

    const runCli = (cwd: string, args: string[]): Promise<number> => {
        // Never add `--strict`: the extension must keep working when a workspace
        // config is broken. The CLI is tolerant by default and reports the
        // failure as a warning/output-channel error instead of taking the views
        // down.
        const cliArgs = withFormatting(withConfigless(args));
        if (cliArgs[0] === 'sync' && !cliArgs.includes('--check') && !cliArgs.includes('--json')) {
            return runSyncCli(cwd, cliArgs);
        }
        output.appendLine(`\n> ${cliInvocation(cwd)} ${cliArgs.join(' ')}  (${cwd})`);
        return new Promise<number>(resolve => {
            let proc: ChildProcess;
            try {
                proc = spawnCli(cwd, cliArgs);
            } catch (error) {
                output.appendLine(`dbx: ${String(error)}`);
                failures.notify(cwd, cliArgs, String(error));
                resolve(1);
                return;
            }
            child = proc;
            let captured = '';
            const capture = (d: Buffer): void => {
                const text = d.toString();
                output.append(text);
                captured += text;
            };
            proc.stdout?.on('data', capture);
            proc.stderr?.on('data', capture);
            proc.on('error', error => {
                output.appendLine(`dbx: ${String(error)}`);
                child = undefined;
                failures.notify(cwd, cliArgs, `${captured}\n${String(error)}`);
                resolve(1);
            });
            proc.on('close', (code, signal) => {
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
                const exitCode = exitCodeOf(code, signal);
                if (exitCode === 0) failures.clear(cwd, cliArgs);
                else failures.notify(cwd, cliArgs, captured);
                resolve(exitCode);
            });
        });
    };

    const runRoots = async (args: string[]): Promise<number[]> => {
        const roots = workspaceRoots();
        const results: number[] = [];
        for (const root of roots) results.push(await runCli(root, args));
        return results;
    };

    const runProjects = async (projects: Project[], args: string[]): Promise<number[]> => {
        const results: number[] = [];
        for (const project of projects) {
            const code = await runCli(project.dir, args);
            output.appendLine(`dbx: ${project.label} exited ${code}`);
            results.push(code);
        }
        return results;
    };

    const runRootCli = async (args: string[]): Promise<number> => {
        const root = workspaceRoots()[0] ?? process.cwd();
        const code = await runCli(root, args);
        if (code !== 0) {
            vscode.window.showWarningMessage(
                `deltabox: \`dbx ${args.join(' ')}\` failed. See the output channel.`
            );
            output.show();
        }
        return code;
    };

    const initProject = async (command: string): Promise<void> => {
        const name = await vscode.window.showInputBox({
            prompt: `Name for the new ${command === 'project:init:monorepo' ? 'monorepo' : 'project'}`,
            placeHolder: 'my-app',
        });
        if (!name) return;
        const base = workspaceRoots()[0] ?? process.cwd();
        const out = await vscode.window.showInputBox({
            prompt: 'Output directory',
            value: path.join(base, name),
        });
        if (!out) return;
        await runRootCli([command, '--name', name, '--out', out]);
        onProjectInit();
    };

    return {
        runCli,
        runRoots,
        runProjects,
        runRootCli,
        initProject,
        dispose: () => child?.kill(),
    };
}
