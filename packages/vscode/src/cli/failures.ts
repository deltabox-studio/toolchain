import path from 'node:path';

import * as vscode from 'vscode';

import type { FailureReporter, RemovedFile } from '../types/index.js';

// Commands whose failure is expected to be silent (metadata refreshes) or is
// already reported by the caller (`--check`, or the command handler itself).
const SILENT_FAILURE_COMMANDS = new Set(['projects', 'watch', 'registry']);
const HANDLED_FAILURE_COMMANDS = new Set(['project config', 'migrate', 'workflow']);

/** The stable key for a command (eg. `sync`, `project config`). */
const commandKey = (args: string[]): string => {
    const first = args[0] ?? 'dbx';
    const second = args[1];
    return second && !second.startsWith('-') ? `${first} ${second}` : first;
};

export function createFailureReporter(output: vscode.OutputChannel): FailureReporter {
    const notifiedFailures = new Set<string>();

    const clear = (cwd: string, args: string[]): void => {
        const prefix = `${cwd}:${commandKey(args)}:`;
        for (const key of notifiedFailures) {
            if (key.startsWith(prefix)) notifiedFailures.delete(key);
        }
    };

    /**
     * Failures are deduplicated per project/command/error so an auto-sync loop
     * does not spam the user; the output channel still has every run.
     */
    const notify = (cwd: string, args: string[], detail: string): void => {
        if (
            args.includes('--check') ||
            SILENT_FAILURE_COMMANDS.has(commandKey(args)) ||
            HANDLED_FAILURE_COMMANDS.has(commandKey(args))
        )
            return;
        const firstLine =
            detail
                .split(/\r?\n/)
                .map(line => line.trim())
                .find(line => line.length > 0) ?? 'command failed';
        const key = `${cwd}:${commandKey(args)}:${firstLine}`;
        if (notifiedFailures.has(key)) return;
        notifiedFailures.add(key);
        const label = path.basename(cwd) || cwd;
        void vscode.window
            .showErrorMessage(`deltabox: ${commandKey(args)} failed in ${label}.`, 'Show output')
            .then(choice => {
                if (choice === 'Show output') output.show();
            });
    };

    const notifyRemoved = async (cwd: string, files: RemovedFile[]): Promise<void> => {
        if (files.length === 0) return;
        const choice = await vscode.window.showInformationMessage(
            `deltabox: removed ${files.length} managed file(s).`,
            {
                modal: true,
                detail: files.map(file => file.path).join('\n'),
            },
            'Restore',
            'Close'
        );
        if (choice !== 'Restore') return;
        for (const file of files) {
            const uri = vscode.Uri.file(path.join(cwd, file.path));
            await vscode.workspace.fs.createDirectory(vscode.Uri.file(path.dirname(uri.fsPath)));
            await vscode.workspace.fs.writeFile(uri, new Uint8Array(Buffer.from(file.content)));
        }
        vscode.window.showInformationMessage(`deltabox: restored ${files.length} file(s).`);
    };

    return { notify, clear, notifyRemoved };
}
