import type * as vscode from 'vscode';

import type { RunCliOptions } from './cli.js';

/** The auto-sync/toolchain enabled state, split by scope. */
export type EnabledScope = 'global' | 'workspace';

/** The `toolchain.enabled` config value (resolved by the CLI). */
export interface EnabledConfigValue {
    enabled?: boolean | { disabled?: boolean; scope: EnabledScope };
    /** Where the value came from (project config or the global CLI config). */
    source?: 'config' | 'global';
}

/** The subset of VS Code's `inspect('enabled')` result the resolver needs. */
export interface EnabledSettingInspect {
    globalValue?: boolean;
    workspaceValue?: boolean;
    workspaceFolderValue?: boolean;
    defaultValue?: boolean;
}

export interface ResolvedEnabledState {
    /** The effective value (toolchain config wins over the VS Code setting). */
    enabled: boolean;
    /** The global-scoped VS Code setting. */
    globalEnabled: boolean;
    /** The workspace-scoped VS Code setting. */
    workspaceEnabled: boolean;
    /** Where the effective value came from. */
    source: 'config' | 'setting' | 'global' | 'default';
}

export interface EnabledState {
    /** The project's resolved `toolchain.enabled` value (from the CLI), when known. */
    readonly config: EnabledConfigValue | undefined;
    /** Resolve the effective auto-sync state (config wins over `.vscode/settings.json`). */
    current(): ResolvedEnabledState;
    get(): boolean;
    /** Ask the project's `dbx` for the resolved `toolchain.enabled` value. */
    refresh(): Promise<void>;
}

export interface EnabledToggleDeps {
    state: EnabledState;
    runCli: (cwd: string, args: string[], options?: RunCliOptions) => Promise<number>;
    rebuildWatchers: () => Promise<void>;
    /** Repaint the status bar/home view after the state changed. */
    onChanged: () => void;
    log: (line: string) => void;
}

export interface EnabledToggle {
    /**
     * Toggle auto-sync for one scope. Global updates the VS Code global setting
     * and the CLI global store; workspace updates `.vscode/settings.json`.
     */
    setForScope(scope: EnabledScope, value: boolean): Promise<void>;
}

/** The counterpart extension state cached across restarts. */
export interface CompanionCache {
    counterpartId: string;
    counterpartScope: string;
    /** The counterpart's CLI global `toolchain.enabled` value, when known. */
    cliGlobal?: boolean;
    settings: {
        globalValue?: boolean;
        workspaceValue?: boolean;
        workspaceFolderValue?: boolean;
    };
}

/** Which extension's settings changed most recently. */
export type CompanionOrigin = 'self' | 'counterpart';

export interface CompanionState {
    readonly counterpartId: string;
    readonly counterpartScope: string;
    readonly counterpartLabel: string;
    /** Whether the counterpart extension is installed/enabled. */
    available(): boolean;
    /** Persist the dev extension's default disabled state at the initial scopes. */
    ensureDefaults(): Promise<void>;
    /**
     * Keep at most one of the stable/dev extensions enabled. `origin` lets the
     * extension whose setting just changed win the tie instead of always
     * deferring to the stable build.
     */
    reconcile(origin?: CompanionOrigin): Promise<void>;
}

export interface CompanionDeps {
    context: vscode.ExtensionContext;
    state: EnabledState;
    /** Repaint the Home view/status after the counterpart or own state changes. */
    onChanged: () => void;
    log: (line: string) => void;
}

/** The four Home width breakpoints in pixels (one/two/three/four columns). */
export type HomeBreakpoints = [number, number, number, number];

/** Home dashboard layout settings (VS Code settings, not toolchain config). */
export interface HomeStyleSettings {
    /** Lay out the Home columns horizontally instead of vertically. */
    horizontal: boolean | 'auto';
    /** Width breakpoints in pixels (one, two, three and four columns). */
    breakpoints: HomeBreakpoints;
}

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
