import * as vscode from 'vscode';

import { captureCli, projectRoot } from '../cli/index.js';
import type {
    EnabledConfigValue,
    EnabledScope,
    EnabledSettingInspect,
    EnabledState,
    EnabledToggle,
    EnabledToggleDeps,
    ResolvedEnabledState,
} from '../types/index.js';
import { resolveEnabledState } from './enabled.js';
import { config } from './index.js';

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
        const root = projectRoot();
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
                source?: unknown;
            };
            if (typeof parsed.enabled !== 'boolean') return;
            // A workspace setting is read directly by the extension, so the CLI
            // does not need to duplicate it here.
            if (parsed.source === 'default' || parsed.source === 'setting') {
                enabledConfig = undefined;
                return;
            }
            const scope = parsed.scope === 'global' ? 'global' : 'workspace';
            enabledConfig = {
                enabled: { scope, disabled: !parsed.enabled },
                source: parsed.source === 'global' ? 'global' : 'config',
            };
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
        const root = projectRoot();
        if (root) {
            // Enabling/toggling is a setting change, not a long-running action:
            // keep it out of the reusable terminal.
            await runCli(root, [value ? 'enable' : 'disable', `--${scope}`], {
                terminal: false,
            });
        }
        // Re-resolve from the CLI/config so the project config keeps precedence.
        await state.refresh();
        await rebuildWatchers();
        onChanged();
        log(`dbx: auto-sync ${value ? 'enabled' : 'disabled'} (${scope} scope).`);
    };

    return { setForScope };
}
