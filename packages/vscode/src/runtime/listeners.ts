import * as vscode from 'vscode';

import { extensionManifest } from '../manifest/index.js';
import type { ListenerDeps } from '../types/index.js';

/** The workspace/config listeners that keep the views and watchers in sync. */
export function registerListeners(deps: ListenerDeps): vscode.Disposable[] {
    return [
        vscode.workspace.onDidChangeWorkspaceFolders(() => {
            // New roots need watchers (and removed roots must drop theirs), and
            // every view derives its contents from the discovered projects.
            deps.refreshViews();
            void deps.rebuildWatchers();
        }),
        vscode.workspace.onDidChangeConfiguration(e => {
            if (
                e.affectsConfiguration(
                    extensionManifest.ctx.constants.EXTENSION_CONFIGURATION_SECTION
                ) ||
                e.affectsConfiguration(`${deps.companionScope}.toolchain`)
            ) {
                void deps.reconcileCompanion();
            }
            if (
                e.affectsConfiguration(
                    `${extensionManifest.ctx.constants.EXTENSION_SCOPE}.registrySearchPaths`
                )
            ) {
                void deps.syncTemplatePaths().then(() => deps.templates.refresh());
            }
            if (
                e.affectsConfiguration(
                    `${extensionManifest.ctx.constants.EXTENSION_SCOPE}.providerRegistrySearchPaths`
                )
            ) {
                void deps.syncProviderPaths().then(() => {
                    void deps.providers.refresh();
                    void deps.registries.refresh();
                });
            }
            if (
                !e.affectsConfiguration(
                    extensionManifest.ctx.constants.EXTENSION_CONFIGURATION_SECTION
                )
            )
                return;
            deps.decorations.refresh();
            void deps.enabled.refresh().then(() => {
                void deps.rebuildWatchers();
                deps.setStatus('idle');
                deps.home.refresh();
            });
        }),
        // The provider list is loaded asynchronously (a CLI spawn), but both the
        // Home model (`hasVite`) and the `deltabox.hasVite` context key depend on
        // it. Recompute them whenever it reloads, otherwise a Home view rendered
        // before the list resolves would leave the "Run Vite+" action disabled
        // from a cold start.
        deps.providers.onDidChangeTreeData(() => {
            deps.updateContextKeys();
            deps.home.refresh();
        }),
    ];
}
