import type * as vscode from 'vscode';

/** The auto-sync/toolchain enabled state, split by scope. */
export type EnabledScope = 'global' | 'workspace';

/** The `toolchain.enabled` config value (resolved by the CLI). */
export interface EnabledConfigValue {
    enabled?: boolean | { disabled?: boolean; scope: EnabledScope };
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
    source: 'config' | 'setting' | 'default';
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
    runCli: (cwd: string, args: string[]) => Promise<number>;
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
