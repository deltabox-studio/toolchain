import path from 'node:path';

import * as vscode from 'vscode';

import { captureCli, workspaceRoots } from '../cli/index.js';

export interface GlobalSettingsDeps {
    /** `context.globalStorageUri`: used to locate the VS Code user directory. */
    globalStorageUri: vscode.Uri;
}

export interface GlobalSettings {
    /** Mirror `deltabox.registrySearchPaths` into the global CLI config. */
    syncTemplatePaths(initial?: boolean): Promise<void>;
    /** Mirror `deltabox.providerRegistrySearchPaths` into the global CLI config. */
    syncProviderPaths(initial?: boolean): Promise<void>;
}

/**
 * Mirror the extension's global registry settings into
 * `~/.dbx/toolchain/cli/config.json`, and record the VS Code user dir there so
 * the CLI can find the global `settings.json`.
 */
export function createGlobalSettings({ globalStorageUri }: GlobalSettingsDeps): GlobalSettings {
    const root = (): string => workspaceRoots()[0] ?? process.cwd();

    const syncTemplatePaths = async (initial = false): Promise<void> => {
        const vscodeDir = path.dirname(path.dirname(globalStorageUri.fsPath));
        const paths = vscode.workspace
            .getConfiguration('deltabox')
            .get<string[]>('registrySearchPaths', [])
            .filter(Boolean);
        const args = ['template:registry', '--vscode-dir', vscodeDir];
        if (paths.length > 0) args.push('--set', ...paths);
        else if (!initial) args.push('--clear');
        await captureCli(root(), args);
    };

    const syncProviderPaths = async (initial = false): Promise<void> => {
        const paths = vscode.workspace
            .getConfiguration('deltabox')
            .get<string[]>('providerRegistrySearchPaths', [])
            .filter(Boolean);
        const args = ['registry', '--kind', 'providers', '--scope', 'global'];
        if (paths.length > 0) args.push('--set', ...paths);
        else if (!initial) args.push('--clear');
        else return;
        await captureCli(root(), args);
    };

    return { syncTemplatePaths, syncProviderPaths };
}
