import * as vscode from 'vscode';

import { captureCli } from '../cli/index.js';
import { WATCH_INPUTS_TIMEOUT_MS } from '../constants/index.js';
import { defaultWatchInputs, parseWatchInputs } from '../core/watch-inputs.js';
import { extensionManifest } from '../manifest/index.js';
import type { HomeBreakpoints, HomeStyleSettings, WatchInputs } from '../types/index.js';

/** The default Home breakpoints (pixels). */
export const DEFAULT_STYLE_BREAKPOINTS: HomeBreakpoints = [270, 450, 854, 1000];

/** The `deltabox.toolchain` workspace configuration. */
export function config(): vscode.WorkspaceConfiguration {
    return vscode.workspace.getConfiguration(
        extensionManifest.ctx.constants.EXTENSION_CONFIGURATION_SECTION
    );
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
