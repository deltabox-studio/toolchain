import * as vscode from 'vscode';

import { workspaceRoots } from '../cli/index.js';
import { config, resolveWatchInputs, userWatchGlobs } from '../config/index.js';
import { setTsconfigFileNames } from '../core/projects.js';
import { SyncScheduler, type SchedulerState } from './scheduler.js';
import { WatcherManager } from './watcher.js';

export interface SyncServiceOptions {
    output: vscode.OutputChannel;
    isEnabled: () => boolean;
    onStateChange: (state: SchedulerState) => void;
    runCli: (cwd: string, args: string[]) => Promise<number>;
    /** Shared post-sync hook (rebuild watchers + repaint every view). */
    afterSync: () => Promise<void>;
    /** Repaint the project tree when the resolved tsconfig names change. */
    onResolvedInputs: () => void;
}

export interface SyncService {
    /** Rebuild the concrete watcher set (after a sync or a workspace change). */
    rebuild(): Promise<void>;
    dispose(): void;
}

/**
 * The debounced auto-sync loop plus the file watchers that feed it. A user glob
 * has no owning root and means "every root"; otherwise only the root whose
 * input changed is synced, so a file in one workspace folder never resyncs an
 * unrelated one.
 */
export function createSyncService({
    output,
    isEnabled,
    onStateChange,
    runCli,
    afterSync,
    onResolvedInputs,
}: SyncServiceOptions): SyncService {
    const pendingRoots = new Set<string>();
    let pendingAll = false;

    const scheduler = new SyncScheduler({
        debounceMs: () => config().get<number>('debounce', 300),
        run: async () => {
            const all = workspaceRoots();
            if (all.length === 0) {
                output.appendLine('dbx: no workspace folder open.');
                return;
            }
            const roots =
                pendingAll || pendingRoots.size === 0
                    ? all
                    : all.filter(root => pendingRoots.has(root));
            pendingRoots.clear();
            pendingAll = false;
            if (roots.length === 0) return;
            const command = config().get<string>('command', 'sync');
            for (const root of roots) await runCli(root, [command]);
            await afterSync();
        },
        onStateChange,
    });

    const watcherManager = new WatcherManager({
        enabled: isEnabled,
        userGlobs: userWatchGlobs,
        roots: workspaceRoots,
        resolveInputs: resolveWatchInputs,
        onResolved: (root, inputs) => {
            setTsconfigFileNames(root, inputs.tsconfig);
            onResolvedInputs();
        },
        onChange: root => {
            if (root) pendingRoots.add(root);
            else pendingAll = true;
            scheduler.notify();
        },
        log: message => output.appendLine(message),
    });

    return {
        rebuild: () => watcherManager.rebuild(),
        dispose: () => {
            watcherManager.dispose();
            scheduler.dispose();
        },
    };
}
