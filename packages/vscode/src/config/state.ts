import * as vscode from 'vscode';

import { captureCli, workspaceRoots } from '../cli/index.js';
import {
    resolveEnabledState,
    type EnabledConfigValue,
    type EnabledScope,
    type EnabledSettingInspect,
    type ResolvedEnabledState,
} from './enabled.js';
import { config } from './index.js';

export interface EnabledState {
    /** The project's resolved `toolchain.enabled` value (from the CLI), when known. */
    readonly config: EnabledConfigValue | undefined;
    /** Resolve the effective auto-sync state (config wins over `.vscode/settings.json`). */
    current(): ResolvedEnabledState;
    get(): boolean;
    /** Ask the project's `dbx` for the resolved `toolchain.enabled` value. */
    refresh(): Promise<void>;
}

/**
 * The activation-scoped `toolchain.enabled` state. The CLI applies the project
 * config plus the global CLI switch, so its answer is authoritative; the VS Code
 * setting is only the fallback.
 */
export function createEnabledState(): EnabledState {
    let enabledConfig: EnabledConfigValue | undefined;

    const current = (): ResolvedEnabledState => {
        const inspected = config().inspect<boolean>('enabled');
        return resolveEnabledState(enabledConfig, {
            ...(inspected?.globalValue !== undefined ? { globalValue: inspected.globalValue } : {}),
            ...(inspected?.workspaceValue !== undefined
                ? { workspaceValue: inspected.workspaceValue }
                : {}),
            ...(inspected?.workspaceFolderValue !== undefined
                ? { workspaceFolderValue: inspected.workspaceFolderValue }
                : {}),
            ...(inspected?.defaultValue !== undefined
                ? { defaultValue: inspected.defaultValue }
                : {}),
        } satisfies EnabledSettingInspect);
    };

    const refresh = async (): Promise<void> => {
        const root = workspaceRoots()[0];
        if (!root) {
            enabledConfig = undefined;
            return;
        }
        try {
            const result = await captureCli(root, ['enabled', '--json']);
            if (result.code !== 0) return;
            const parsed = JSON.parse(result.stdout) as {
                enabled?: unknown;
                scope?: unknown;
            };
            if (typeof parsed.enabled !== 'boolean') return;
            const scope = parsed.scope === 'global' ? 'global' : 'workspace';
            enabledConfig = { enabled: { scope, disabled: !parsed.enabled } };
        } catch {
            // No config / CLI failure: fall back to the VS Code setting.
        }
    };

    return {
        get config() {
            return enabledConfig;
        },
        current,
        get: () => current().enabled,
        refresh,
    };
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

export function createEnabledToggle({
    state,
    runCli,
    rebuildWatchers,
    onChanged,
    log,
}: EnabledToggleDeps): EnabledToggle {
    const setForScope = async (scope: EnabledScope, value: boolean): Promise<void> => {
        const target =
            scope === 'global'
                ? vscode.ConfigurationTarget.Global
                : vscode.ConfigurationTarget.Workspace;
        await config().update('enabled', value, target);
        const root = workspaceRoots()[0];
        if (root) {
            await runCli(root, [value ? 'enable' : 'disable', `--${scope}`]);
        }
        // Re-resolve from the CLI/config so the project config keeps precedence.
        await state.refresh();
        await rebuildWatchers();
        onChanged();
        log(`dbx: auto-sync ${value ? 'enabled' : 'disabled'} (${scope} scope).`);
    };

    return { setForScope };
}
