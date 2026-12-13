/**
 * Workspace-scoped `toolchain.enabled` resolution.
 *
 * `dbx enable` / `dbx disable` write the workspace value to
 * `.vscode/settings.json` (and the VS Code extension toggles the same setting),
 * so the CLI must read it when deciding whether to run. The setting is looked up
 * from the project directory up to the repository root (the nearest `.git`), so
 * a command run inside a nested workspace still honours the root setting.
 */

import fs from 'node:fs';
import path from 'node:path';

import { DEFAULT_VSCODE_SCOPE, vscodeToolchainSetting } from '@deltabox/toolchain/shared/config';
import { readJsoncAt } from '@deltabox/toolchain/shared/node';

/**
 * The workspace setting keys to check, most specific first: the running
 * extension's scope (explicit or `DBX_VSCODE_SCOPE`), then the stable and dev
 * scopes so direct CLI runs also honour a development extension's setting.
 */
export function workspaceEnabledSettingKeys(scope?: string): string[] {
    return [
        ...new Set([
            vscodeToolchainSetting(scope, 'enabled'),
            vscodeToolchainSetting(DEFAULT_VSCODE_SCOPE, 'enabled'),
            vscodeToolchainSetting(`${DEFAULT_VSCODE_SCOPE}.dev`, 'enabled'),
        ]),
    ];
}

/** Read a boolean setting from a directory's `.vscode/settings.json`. */
function settingAt(dir: string, keys: string[]): boolean | undefined {
    try {
        const settings = readJsoncAt<Record<string, unknown>>(dir, '.vscode/settings.json');
        for (const key of keys) {
            const value = settings?.[key];
            if (typeof value === 'boolean') return value;
        }
        return undefined;
    } catch {
        return undefined;
    }
}

/**
 * Read the workspace-scoped `toolchain.enabled` value (`undefined` when unset).
 *
 * Walks from `cwd` up to the repository root (inclusive). Without a `.git`
 * boundary only `cwd` is checked, so an unrelated ancestor settings file is
 * never picked up.
 */
export function readWorkspaceEnabled(cwd: string, scope?: string): boolean | undefined {
    const keys = workspaceEnabledSettingKeys(scope);
    let dir = path.resolve(cwd);
    for (;;) {
        const value = settingAt(dir, keys);
        if (value !== undefined) return value;
        // Stop after checking the repository root; walking further could pick up
        // a parent folder that merely happens to contain a `.vscode` directory.
        if (fs.existsSync(path.join(dir, '.git'))) return undefined;
        const parent = path.dirname(dir);
        if (parent === dir) return undefined;
        dir = parent;
    }
}
