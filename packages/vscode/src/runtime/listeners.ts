import * as vscode from 'vscode';

import type { EnabledState } from '../config/state.js';
import { SECTION } from '../constants.js';
import type { ManagedFileDecorationProvider } from '../views/decorations.js';
import type { HomeViewProvider } from '../views/home.js';
import type { ProviderTreeProvider } from '../views/providers.js';
import type { RegistryTreeProvider } from '../views/registries.js';
import type { TemplateTreeProvider } from '../views/templates.js';
import type { SchedulerState } from './scheduler.js';

export interface ListenerDeps {
    refreshViews: () => void;
    rebuildWatchers: () => Promise<void>;
    syncTemplatePaths: (initial?: boolean) => Promise<void>;
    syncProviderPaths: (initial?: boolean) => Promise<void>;
    templates: TemplateTreeProvider;
    providers: ProviderTreeProvider;
    registries: RegistryTreeProvider;
    decorations: ManagedFileDecorationProvider;
    home: HomeViewProvider;
    enabled: EnabledState;
    setStatus: (state: SchedulerState) => void;
    updateContextKeys: () => void;
}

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
            if (e.affectsConfiguration('deltabox.registrySearchPaths')) {
                void deps.syncTemplatePaths().then(() => deps.templates.refresh());
            }
            if (e.affectsConfiguration('deltabox.providerRegistrySearchPaths')) {
                void deps.syncProviderPaths().then(() => {
                    void deps.providers.refresh();
                    void deps.registries.refresh();
                });
            }
            if (!e.affectsConfiguration(SECTION)) return;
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
