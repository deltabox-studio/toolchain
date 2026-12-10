import type * as vscode from 'vscode';

import type { ProjectTreeProvider } from '../core/projects.js';
import type { ManagedFileDecorationProvider } from '../views/decorations.js';
import type { HomeViewProvider } from '../views/home/index.js';
import type { ProviderTreeProvider } from '../views/providers.js';
import type { RegistryTreeProvider } from '../views/registries.js';
import type { TemplateTreeProvider } from '../views/templates.js';
import type { CompanionOrigin, EnabledState } from './config.js';
import type { ProjectTreeNode, WatchInputs } from './core.js';
import type { ExtensionCommandEnablementIdShort } from './manifest/commands.js';
import type { Provider } from './views.js';

/* -------------------------------------------------------------------------- */
/* Context keys                                                               */
/* -------------------------------------------------------------------------- */

export interface ContextKeys {
    set<K extends ExtensionCommandEnablementIdShort>(key: K | (string & {}), value: boolean): void;
    update(): void;
}

export interface ContextKeysOptions {
    /** The providers currently loaded in the Providers view. */
    providers: () => Provider[];
}

/* -------------------------------------------------------------------------- */
/* Listeners                                                                  */
/* -------------------------------------------------------------------------- */

export interface ListenerDeps {
    refreshViews: () => void;
    rebuildWatchers: () => Promise<void>;
    reconcileCompanion: (origin?: CompanionOrigin) => Promise<void>;
    companionScope: string;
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

/* -------------------------------------------------------------------------- */
/* Navigation                                                                 */
/* -------------------------------------------------------------------------- */

export interface ProjectReveal {
    /** Reveal the deepest project that owns the active editor's file. */
    reveal(editor?: vscode.TextEditor): Promise<void>;
    /** Allow the next editor switch to reveal the (rebuilt) project node again. */
    reset(): void;
}

export interface ProjectRevealOptions {
    tree: ProjectTreeProvider;
    treeView: vscode.TreeView<ProjectTreeNode>;
}

/* -------------------------------------------------------------------------- */
/* Refresh                                                                    */
/* -------------------------------------------------------------------------- */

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

/* -------------------------------------------------------------------------- */
/* Scheduler / sync                                                           */
/* -------------------------------------------------------------------------- */

export type SchedulerState = 'idle' | 'queued' | 'running' | 'suppressed';

export interface SchedulerOptions {
    /** Debounce window (ms), or a getter re-read on each change. */
    debounceMs: number | (() => number);
    /** The work to run (should never throw; the scheduler swallows errors). */
    run: () => Promise<void>;
    /** Called on every state transition (for a status bar, logging, ...). */
    onStateChange?: (state: SchedulerState) => void;
    /** Multiplier applied to the debounce for the post-run suppression window. */
    suppressFactor?: number;
}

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

/* -------------------------------------------------------------------------- */
/* Status bar                                                                 */
/* -------------------------------------------------------------------------- */

export interface StatusBar {
    item: vscode.StatusBarItem;
    set(state: SchedulerState): void;
}

/* -------------------------------------------------------------------------- */
/* Watcher                                                                    */
/* -------------------------------------------------------------------------- */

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
