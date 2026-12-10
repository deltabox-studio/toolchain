import * as vscode from 'vscode';

import { captureCli } from '../cli/index.js';
import { WATCH_INPUTS_TIMEOUT_MS } from '../constants/index.js';
import { defaultWatchInputs, parseWatchInputs } from '../core/watch-inputs.js';
import { extensionManifest } from '../manifest/index.js';
import type { HomeBreakpoints, HomeStyleSettings, WatchInputs } from '../types/index.js';

/** The default Home breakpoints (pixels). */
export const DEFAULT_STYLE_BREAKPOINTS: HomeBreakpoints = [300, 450, 854, 1000];

/** The `deltabox.toolchain` workspace configuration. */
export function config(): vscode.WorkspaceConfiguration {
    return vscode.workspace.getConfiguration(
        extensionManifest.ctx.constants.EXTENSION_CONFIGURATION_SECTION
    );
}

/** Read a setting, falling back when the extension host has no workspace. */
function setting<T>(key: string, fallback: T): T {
    try {
        return config().get<T>(key, fallback) ?? fallback;
    } catch {
        return fallback;
    }
}

/** The action shorthands whose output should open the terminal. */
function selectedTerminalActions(): string[] {
    try {
        const value = vscode.workspace
            .getConfiguration(extensionManifest.ctx.constants.EXTENSION_CONFIGURATION_SECTION)
            .get<string[]>('openTerminalOnSelectedActions');
        return Array.isArray(value)
            ? value.filter((item): item is string => typeof item === 'string')
            : [];
    } catch {
        return [];
    }
}

/** The shorthand a full command id maps to (eg. `version` for `...toolchain.version`). */
function commandShorthand(commandId: string): string | undefined {
    for (const [short, full] of Object.entries(extensionManifest.ctx.meta.commandMappedIds)) {
        if (full === commandId) return short;
    }
    return undefined;
}

/**
 * Whether an action's CLI output should be shown in the terminal. `openTerminalOnAction`
 * is the master switch; otherwise only actions listed in
 * `openTerminalOnSelectedActions` use the terminal. Calls without a command id
 * (background work or command-palette commands) follow the master switch.
 */
export function shouldOpenTerminal(commandId?: string): boolean {
    if (!setting<boolean>('openTerminalOnAction', true)) return false;
    if (!commandId) return true;
    const selected = selectedTerminalActions();
    if (selected.includes(commandId)) return true;
    const short = commandShorthand(commandId);
    return short !== undefined && selected.includes(short);
}

/**
 * Whether a successful action should show its captured output as a notification.
 * Only actions that do not use the terminal are eligible (the short-output
 * actions by default).
 */
export function shouldNotifyResult(commandId?: string): boolean {
    if (!commandId) return false;
    const selected = selectedTerminalActions();
    if (selected.includes(commandId)) return false;
    const short = commandShorthand(commandId);
    return short === undefined || !selected.includes(short);
}

/** Read the Home layout settings, tolerating malformed breakpoint values. */
export function homeStyleSettings(): HomeStyleSettings {
    const value = config().get<boolean | string>('style.horizontal', 'auto');
    const horizontal = value === true || value === false ? value : 'auto';
    const raw = config().get<number[]>('style.breakpoints', [...DEFAULT_STYLE_BREAKPOINTS]);
    const values = (Array.isArray(raw) ? raw : []).map(value => Number(value));
    const valid = values.length === 4 && values.every(value => Number.isFinite(value) && value > 0);
    const breakpoints = (valid ? [...values] : [...DEFAULT_STYLE_BREAKPOINTS]).sort(
        (a, b) => a - b
    ) as HomeBreakpoints;
    return { horizontal, breakpoints };
}

/**
 * The `deltabox.toolchain.watch` globs the user set explicitly (any scope), or
 * `undefined` to watch the inputs resolved from each project's config.
 */
export function userWatchGlobs(): string[] | undefined {
    const inspected = config().inspect<string[]>('watch');
    return inspected?.workspaceFolderValue ?? inspected?.workspaceValue ?? inspected?.globalValue;
}

/** Ask the CLI which inputs a root syncs from (custom tsconfig names resolved). */
export async function resolveWatchInputs(root: string): Promise<WatchInputs> {
    const result = await captureCli(root, ['watch', '--list', '--json'], WATCH_INPUTS_TIMEOUT_MS);
    return (result.code === 0 && parseWatchInputs(result.stdout)) || defaultWatchInputs();
}
