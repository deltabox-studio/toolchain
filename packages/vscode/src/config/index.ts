import * as vscode from 'vscode';

import { captureCli } from '../cli/index.js';
import { WATCH_INPUTS_TIMEOUT_MS } from '../constants/index.js';
import { defaultWatchInputs, parseWatchInputs } from '../core/watch-inputs.js';
import { extensionManifest } from '../manifest/index.js';
import type { HomeStyleSettings, WatchInputs } from '../types/index.js';

/** The default Home breakpoints (pixels). */
export const DEFAULT_STYLE_BREAKPOINTS = [270, 450, 854] as const;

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
    const raw = config().get<number[]>('style.breakpoints', Array.from(DEFAULT_STYLE_BREAKPOINTS));
    const breakpoints = [
        ...new Set(
            (Array.isArray(raw) ? raw : [])
                .map(value => Number(value))
                .filter(value => Number.isFinite(value) && value > 0)
        ),
    ].sort((a, b) => a - b);
    return {
        horizontal,
        breakpoints: breakpoints.length === 3 ? breakpoints : Array.from(DEFAULT_STYLE_BREAKPOINTS),
    };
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
