import path from 'node:path';

import * as vscode from 'vscode';

import { planWatchTargets, type WatchInputs } from '../core/watch-inputs.js';

export interface WatcherManagerOptions {
    /** Whether auto-sync is enabled (re-read on every rebuild). */
    enabled: () => boolean;
    /** The user's explicit `deltabox.toolchain.watch` globs, if any. */
    userGlobs: () => string[] | undefined;
    /** The workspace roots to resolve inputs for. */
    roots: () => string[];
    /** Resolve one root's inputs via `dbx watch --list --json`. */
    resolveInputs: (root: string) => Promise<WatchInputs>;
    /** Called with each resolved root (tsconfig names/project detection). */
    onResolved: (root: string, inputs: WatchInputs) => void;
    /**
     * Called when an input file changed (debounced by the caller's scheduler).
     * Receives the owning root, or `undefined` for a user glob that can match
     * files in any workspace folder.
     */
    onChange: (root: string | undefined) => void;
    /** Called after a `dbx.config.*` change so the caller can re-resolve inputs. */
    onConfigChange?: () => void;
    /** Optional log sink. */
    log?: (message: string) => void;
}

/**
 * Owns the auto-sync file watchers.
 *
 * The CLI resolves the exact config/tsconfig files from the project graph (and
 * each project's nested config). Each resolved pattern is scoped to its own
 * root with a `RelativePattern`, so a file with the same name in another
 * workspace folder (or an ancestor of the root) can never trigger this root's
 * auto-sync. The patterns are concrete files, so this does not install a
 * recursive watcher (which is what can hold `node_modules` handles during a
 * package-manager link step on Windows).
 */
export class WatcherManager {
    private watchers: vscode.FileSystemWatcher[] = [];
    private generation = 0;
    private timer?: NodeJS.Timeout;
    private disposed = false;

    constructor(private readonly options: WatcherManagerOptions) {}

    /** Stop all watchers and ignore any in-flight rebuild. */
    dispose(): void {
        this.disposed = true;
        clearTimeout(this.timer);
        this.disposeWatchers();
    }

    private disposeWatchers(): void {
        for (const watcher of this.watchers) watcher.dispose();
        this.watchers = [];
    }

    /** Recompute the watcher set from the current config/project graph. */
    async rebuild(): Promise<void> {
        if (this.disposed) return;
        const generation = ++this.generation;
        if (!this.options.enabled()) {
            this.disposeWatchers();
            return;
        }

        const userGlobs = this.options.userGlobs();
        const roots = this.options.roots();
        let resolved: Array<{ root: string; inputs: WatchInputs }>;
        try {
            resolved = await Promise.all(
                roots.map(async root => ({ root, inputs: await this.options.resolveInputs(root) }))
            );
        } catch (error) {
            // Keep the previous watcher set intact: a transient CLI/config failure
            // must not leave auto-sync with no watchers at all. The next successful
            // rebuild (or config change) replaces them.
            if (!this.disposed && generation === this.generation) {
                const message = error instanceof Error ? error.message : String(error);
                this.options.log?.(`dbx: failed to resolve watch inputs: ${message}`);
            }
            return;
        }
        if (this.disposed || generation !== this.generation) return;
        this.disposeWatchers();
        for (const { root, inputs } of resolved) this.options.onResolved(root, inputs);

        for (const target of planWatchTargets(userGlobs, resolved)) {
            const pattern = target.base
                ? new vscode.RelativePattern(target.base, target.glob)
                : target.glob;
            const watcher = vscode.workspace.createFileSystemWatcher(pattern);
            const onEvent = (uri: vscode.Uri): void => {
                this.options.onChange(target.root);
                if (path.basename(uri.fsPath).startsWith('dbx.config.')) {
                    this.options.onConfigChange?.();
                    clearTimeout(this.timer);
                    this.timer = setTimeout(() => void this.rebuild(), 500);
                }
            };
            watcher.onDidChange(onEvent);
            watcher.onDidCreate(onEvent);
            watcher.onDidDelete(onEvent);
            this.watchers.push(watcher);
        }
        this.options.log?.(`dbx: watching ${this.watchers.length} input pattern(s).`);
    }
}
