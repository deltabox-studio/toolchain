import type * as vscode from 'vscode';

export interface RefreshableView {
    refresh(): void | Promise<void>;
}

export interface RefreshOptions {
    output: vscode.OutputChannel;
    tree: RefreshableView;
    files: RefreshableView;
    decorations: RefreshableView;
    home: RefreshableView;
    providers: RefreshableView;
    templates: RefreshableView;
    registries: RefreshableView;
    updateContextKeys: () => void;
    rebuildWatchers: () => Promise<void>;
    runRoots: (args: string[]) => Promise<number[]>;
}

export interface Refresher {
    /** Repaint the views whose data a sync can change (files, projects, home). */
    refreshSyncViews(): void;
    refreshViews(): void;
    /**
     * Shared post-sync hook: a sync may have created/renamed generated tsconfig
     * files (and rewritten manifests), so rebuild the concrete watcher set and
     * repaint the affected views.
     */
    afterSync(): Promise<void>;
    /** Reload the project graph from the CLI, then repaint the views. */
    refreshGraph(): Promise<void>;
}

export function createRefresher(options: RefreshOptions): Refresher {
    const {
        output,
        tree,
        files,
        decorations,
        home,
        providers,
        templates,
        registries,
        updateContextKeys,
        rebuildWatchers,
        runRoots,
    } = options;

    const refreshSyncViews = (): void => {
        tree.refresh();
        files.refresh();
        decorations.refresh();
        home.refresh();
        updateContextKeys();
    };

    const refreshViews = (): void => {
        refreshSyncViews();
        void providers.refresh();
        void templates.refresh();
        void registries.refresh();
    };

    /**
     * Providers, templates and registries are intentionally not reloaded here:
     * they do not change on a sync, and reloading templates would hit the
     * network on every auto-sync. Both auto-sync and the manual sync commands go
     * through this, so neither can drift from the other.
     */
    const afterSync = async (): Promise<void> => {
        refreshSyncViews();
        try {
            await rebuildWatchers();
        } catch (error) {
            // A bad watch glob must not turn a completed sync into an error.
            output.appendLine(`dbx: failed to rebuild watchers: ${String(error)}`);
        }
    };

    const refreshGraph = async (): Promise<void> => {
        await runRoots(['projects']);
        refreshViews();
    };

    return { refreshSyncViews, refreshViews, afterSync, refreshGraph };
}
