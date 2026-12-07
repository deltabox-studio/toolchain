import path from 'node:path';

import * as vscode from 'vscode';

import { captureCli, workspaceRoots } from '../cli/index.js';
import { extensionManifest } from '../manifest/index.js';
import type { GlobalSettings, GlobalSettingsDeps } from '../types/index.js';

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
            .getConfiguration(extensionManifest.ctx.constants.EXTENSION_SCOPE)
            .get<string[]>('registrySearchPaths', [])
            .filter(Boolean);
        const args = ['template', 'registry', '--vscode-dir', vscodeDir];
        if (paths.length > 0) args.push('--set', ...paths);
        else if (!initial) args.push('--clear');
        await captureCli(root(), args);
    };

    const syncProviderPaths = async (initial = false): Promise<void> => {
        const paths = vscode.workspace
            .getConfiguration(extensionManifest.ctx.constants.EXTENSION_SCOPE)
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
