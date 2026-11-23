import * as vscode from 'vscode';

import { workspaceRoots } from '../cli/index.js';
import { openTerminalCommand } from '../runtime/navigation.js';
import { loadProviders } from '../views/providers.js';

export interface ViteCommandsDeps {
    /** Scaffold a new Vite+ project (the interactive `vp create`). */
    createViteProject: (cwd?: string) => Promise<void>;
}

/** Pick a Vite+ command from the provider and run it in a terminal. */
export function createViteRunner({ createViteProject }: ViteCommandsDeps): {
    runVite(cwd?: string): Promise<void>;
} {
    const runVite = async (cwd?: string): Promise<void> => {
        const root = cwd ?? workspaceRoots()[0];
        if (!root) {
            vscode.window.showWarningMessage('deltabox: no workspace folder open.');
            return;
        }
        const providers = await loadProviders(root);
        const vite = providers.find(provider => provider.id === 'vite-plus');
        if (!vite || vite.commands.length === 0 || vite.available === false) {
            vscode.window.showWarningMessage(
                'deltabox: the Vite+ provider is unavailable. Install `vite-plus` in this project to enable it.'
            );
            return;
        }
        const choice = await vscode.window.showQuickPick(
            vite.commands.map(command => ({
                label: command.description,
                description: `vp ${command.subcommand}`,
                detail: `dbx ${command.name}`,
                command,
            })),
            { placeHolder: 'Which Vite+ command should run?', matchOnDetail: true }
        );
        if (!choice) return;
        // `vite:create` is the interactive `vp create`; drive it through the
        // extension instead of dropping into the CLI menu.
        if (choice.command.name === 'vite:create') {
            await createViteProject(root);
            return;
        }
        openTerminalCommand(root, choice.command.name, `vp ${choice.command.subcommand}`);
    };

    return { runVite };
}
