import fs from 'node:fs';
import path from 'node:path';

import * as vscode from 'vscode';

import { captureCli, projectRoot } from '../cli/index.js';
import { extensionManifest } from '../manifest/index.js';
import type {
    CompanionCache,
    CompanionDeps,
    CompanionOrigin,
    CompanionState,
} from '../types/index.js';

const CACHE_KEY = 'toolchain.companion';
const SELF_KEY = 'toolchain.self';
const SCOPE_ENV = 'DBX_VSCODE_SCOPE';

/** The stable and dev extensions are mutually exclusive. */
export function createCompanionState({
    context,
    state,
    onChanged,
    log,
}: CompanionDeps): CompanionState {
    const { EXTENSION_NAME, EXTENSION_PUBLISHER, EXTENSION_SCOPE } =
        extensionManifest.ctx.constants;
    const stable = EXTENSION_SCOPE === EXTENSION_PUBLISHER;
    const counterpartName = stable ? `${EXTENSION_NAME}-dev` : EXTENSION_NAME.replace(/-dev$/, '');
    const counterpartId = `${EXTENSION_PUBLISHER}.${counterpartName}`;
    const counterpartScope = stable ? `${EXTENSION_PUBLISHER}.dev` : EXTENSION_PUBLISHER;
    const counterpartLabel = stable ? 'dev' : 'stable';

    let busy = false;
    let configErrorShown = false;

    const available = (): boolean => Boolean(vscode.extensions.getExtension(counterpartId));

    const section = (scope: string): vscode.WorkspaceConfiguration =>
        vscode.workspace.getConfiguration(`${scope}.toolchain`);

    const inspected = (scope: string) => section(scope).inspect<boolean>('enabled');

    /** The explicit setting value for a scope (undefined when never set). */
    const explicitSetting = (scope: string): boolean | undefined => {
        const value = inspected(scope);
        const workspace = value?.workspaceFolderValue ?? value?.workspaceValue;
        if (workspace !== undefined) return workspace;
        return value?.globalValue;
    };

    /** The setting/default enabled state for a scope (without the CLI store). */
    const settingEnabled = (scope: string): boolean =>
        explicitSetting(scope) ?? scope === EXTENSION_PUBLISHER;

    const readCliGlobal = async (scope: string): Promise<boolean | undefined> => {
        const root = projectRoot();
        if (!root) return undefined;
        const result = await captureCli(root, ['enabled', '--json'], undefined, {
            [SCOPE_ENV]: scope,
        });
        if (result.code !== 0) return undefined;
        try {
            const parsed = JSON.parse(result.stdout) as { global?: unknown };
            return typeof parsed.global === 'boolean' ? parsed.global : undefined;
        } catch {
            return undefined;
        }
    };

    const setCliGlobal = async (scope: string, value: boolean): Promise<void> => {
        const root = projectRoot();
        if (!root) return;
        await captureCli(root, [value ? 'enable' : 'disable', '--global'], undefined, {
            [SCOPE_ENV]: scope,
        });
    };

    /** Only write workspace scopes when a `.vscode` directory already exists. */
    const workspaceFolders = (): readonly vscode.WorkspaceFolder[] =>
        (vscode.workspace.workspaceFolders ?? []).filter(folder => {
            try {
                return fs.statSync(path.join(folder.uri.fsPath, '.vscode')).isDirectory();
            } catch {
                return false;
            }
        });

    const applySetting = async (scope: string, value: boolean): Promise<void> => {
        const target = section(scope);
        await target.update('enabled', value, vscode.ConfigurationTarget.Global);
        const folders = workspaceFolders();
        if (folders.length === 0) return;
        await target.update('enabled', value, vscode.ConfigurationTarget.Workspace);
        for (const folder of folders) {
            await vscode.workspace
                .getConfiguration(`${scope}.toolchain`, folder.uri)
                .update('enabled', value, vscode.ConfigurationTarget.WorkspaceFolder);
        }
    };

    const snapshot = (scope: string): CompanionCache['settings'] => {
        const value = inspected(scope);
        return {
            ...(value?.globalValue !== undefined ? { globalValue: value.globalValue } : {}),
            ...(value?.workspaceValue !== undefined
                ? { workspaceValue: value.workspaceValue }
                : {}),
            ...(value?.workspaceFolderValue !== undefined
                ? { workspaceFolderValue: value.workspaceFolderValue }
                : {}),
        };
    };

    const restoreSetting = async (
        scope: string,
        value: CompanionCache['settings']
    ): Promise<void> => {
        const target = section(scope);
        await target.update('enabled', value.globalValue, vscode.ConfigurationTarget.Global);
        const folders = workspaceFolders();
        if (folders.length === 0) return;
        await target.update('enabled', value.workspaceValue, vscode.ConfigurationTarget.Workspace);
        for (const folder of folders) {
            await vscode.workspace
                .getConfiguration(`${scope}.toolchain`, folder.uri)
                .update(
                    'enabled',
                    value.workspaceFolderValue,
                    vscode.ConfigurationTarget.WorkspaceFolder
                );
        }
    };

    const counterpartEnabled = async (): Promise<{
        enabled: boolean;
        explicit: boolean | undefined;
    }> => {
        const setting = explicitSetting(counterpartScope);
        const cli = await readCliGlobal(counterpartScope);
        const explicit =
            setting === true || cli === true
                ? true
                : setting === false || cli === false
                  ? false
                  : undefined;
        return {
            enabled: explicit ?? settingEnabled(counterpartScope),
            explicit,
        };
    };

    const showConfigError = (): void => {
        if (configErrorShown) return;
        configErrorShown = true;
        void vscode.window.showErrorMessage(
            'Only one of the stable and dev deltabox toolchain extensions can be enabled at once. This project config sets `toolchain.enabled`, which has the highest precedence; change it there.'
        );
    };

    const disableCounterpart = async (): Promise<void> => {
        const settings = snapshot(counterpartScope);
        const cliGlobal = await readCliGlobal(counterpartScope);
        await context.globalState.update(CACHE_KEY, {
            counterpartId,
            counterpartScope,
            ...(cliGlobal !== undefined ? { cliGlobal } : {}),
            settings,
        } satisfies CompanionCache);
        await applySetting(counterpartScope, false);
        if (cliGlobal === true) await setCliGlobal(counterpartScope, false);
        log(`dbx: disabled the ${counterpartLabel} extension (only one can run).`);
        onChanged();
    };

    const restoreCounterpart = async (): Promise<void> => {
        const cached = context.globalState.get<CompanionCache>(CACHE_KEY);
        if (!cached || cached.counterpartId !== counterpartId) return;
        if ((await counterpartEnabled()).enabled) {
            await context.globalState.update(CACHE_KEY, undefined);
            return;
        }
        await restoreSetting(counterpartScope, cached.settings);
        if (cached.cliGlobal !== undefined) {
            await setCliGlobal(counterpartScope, cached.cliGlobal);
        }
        await context.globalState.update(CACHE_KEY, undefined);
        log(`dbx: restored the ${counterpartLabel} extension setting.`);
        onChanged();
    };

    const ensureDefaults = async (): Promise<void> => {
        if (stable) return;
        const value = inspected(EXTENSION_SCOPE);
        if (
            value?.globalValue !== undefined ||
            value?.workspaceValue !== undefined ||
            value?.workspaceFolderValue !== undefined
        ) {
            return;
        }
        await applySetting(EXTENSION_SCOPE, false);
    };

    const reconcile = async (origin?: CompanionOrigin): Promise<void> => {
        if (busy) return;
        busy = true;
        try {
            if (!available()) {
                // The counterpart was uninstalled: restore a scope this
                // extension had before the counterpart disabled it.
                const own = context.globalState.get<CompanionCache['settings']>(SELF_KEY);
                if (own && !state.current().enabled) {
                    await restoreSetting(EXTENSION_SCOPE, own);
                    log('dbx: restored this extension after its counterpart was removed.');
                    onChanged();
                }
                await context.globalState.update(SELF_KEY, undefined);
                await context.globalState.update(CACHE_KEY, undefined);
                return;
            }
            const current = state.current();
            if (current.source === 'config') {
                if (current.enabled) showConfigError();
                return;
            }
            if (current.enabled) {
                await context.globalState.update(SELF_KEY, snapshot(EXTENSION_SCOPE));
            }
            const other = await counterpartEnabled();
            if (current.enabled && other.enabled) {
                // The counterpart's listener owns the conflict when its scope
                // changed: it will disable this extension.
                if (origin === 'counterpart') return;
                // The user just enabled this extension, so it wins even when
                // the counterpart was already explicitly enabled. Without the
                // origin (activation), keep the stable build as the tie-breaker.
                const ownExplicit = explicitSetting(EXTENSION_SCOPE) === true;
                if (origin === 'self' || (ownExplicit && (!other.explicit || stable))) {
                    await disableCounterpart();
                }
                return;
            }
            if (!current.enabled) await restoreCounterpart();
        } finally {
            busy = false;
        }
    };

    return {
        counterpartId,
        counterpartScope,
        counterpartLabel,
        available,
        ensureDefaults,
        reconcile,
    };
}
