import type * as vscode from 'vscode';

import type { Project } from './core.js';

/** A resolved `dbx` invocation. */
export interface CliCommand {
    exe: string;
    /** Leading args (eg. the resolved CLI entry) prepended to the user args. */
    args: string[];
}

/** Which `dbx` the extension should prefer: the project's own install or the bundled CLI. */
export type DbxSource = 'project' | 'extension';

/** The captured output of a `dbx` invocation. */
export interface CapturedResult {
    code: number;
    stdout: string;
    stderr: string;
}

/** A managed file the CLI removed during a sync (restorable from its content). */
export interface RemovedFile {
    path: string;
    content: string;
}

/** Reports important CLI failures (deduplicated) and restorable removals. */
export interface FailureReporter {
    /** Show an important CLI failure, deduplicated per project/command/error. */
    notify(cwd: string, args: string[], detail: string): void;
    /** Forget a command's previous failure once it succeeds. */
    clear(cwd: string, args: string[]): void;
    /** Show the removed managed files with a Restore action. */
    notifyRemoved(cwd: string, files: RemovedFile[]): Promise<void>;
}

/** A cancellable action handle returned by the CLI runner. */
export interface ActionCancellation {
    /** Whether the action has been cancelled. */
    readonly cancelled: boolean;
    /** The full command id the action delegates to, when known. */
    readonly commandId?: string;
    /** The CLI arguments the action ran (for result formatting). */
    readonly args?: string[];
    /** Whether the action's output is being shown in the terminal. */
    readonly terminal: boolean;
    /** Captured stdout/stderr when the terminal is not used. */
    readonly output: string;
    /** Whether any CLI invocation in the action failed. */
    readonly failed: boolean;
    /** Cancel the action and terminate its running CLI child. */
    cancel(): void;
}

/** Options for a streaming CLI run. */
export interface RunCliOptions {
    /**
     * Print the command/output in the reusable dbx terminal. Manual actions use
     * this; background auto-sync passes `false`.
     * @default true
     */
    terminal?: boolean;
}

/** Dependencies for {@link createCliRunner}. */
export interface CliRunnerOptions {
    output: vscode.OutputChannel;
    failures: FailureReporter;
    /** Redraw the managed-file decorations after a manifest change. */
    onManifestsChanged: () => void;
    /** Refresh the actions view after `project init*` created a project. */
    onProjectInit: () => void;
}

/** The streaming CLI runner shared by every command handler. */
export interface CliRunner {
    /** Run `dbx <args>` in `cwd`, streaming output to the channel/terminal. */
    runCli(cwd: string, args: string[], options?: RunCliOptions): Promise<number>;
    runRoots(args: string[], options?: RunCliOptions): Promise<number[]>;
    runProjects(projects: Project[], args: string[], options?: RunCliOptions): Promise<number[]>;
    /** Run a CLI command in the first workspace root and report failures. */
    runRootCli(args: string[], options?: RunCliOptions): Promise<number>;
    /** Prompt for a project name/output directory and run a `project init*` command. */
    initProject(command: string): Promise<void>;
    /** Begin a cancellable action (undefined when another action is running). */
    beginAction(commandId?: string): ActionCancellation | undefined;
    /** Detach a finished action from the runner. */
    endAction(action: ActionCancellation): void;
    /** Whether the current action has been cancelled. */
    isActionCancelled(): boolean;
    /** Kill a still-running child process. */
    dispose(): void;
}
