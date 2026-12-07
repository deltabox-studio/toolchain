import * as vscode from 'vscode';

import { extensionManifest } from '../manifest/index.js';
import type { SchedulerState, StatusBar } from '../types/index.js';

/** The status bar item that mirrors the sync scheduler (and the enabled state). */
export function createStatusBar(isEnabled: () => boolean): StatusBar {
    const item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
    item.command = extensionManifest.getCommand('sync').command;
    item.show();

    // Both extensions are installed side by side; the dev build needs a
    // distinct label so the two status items are not indistinguishable.
    const { EXTENSION_PUBLISHER, EXTENSION_SCOPE } = extensionManifest.ctx.constants;
    const label = EXTENSION_SCOPE === EXTENSION_PUBLISHER ? 'dbx' : 'dbx-dev';

    const set = (state: SchedulerState): void => {
        if (!isEnabled()) {
            item.text = `$(circle-slash) ${label}`;
            item.tooltip = `${label}: auto-sync disabled`;
            return;
        }
        item.text = state === 'running' ? `$(sync~spin) ${label}` : `$(check) ${label}`;
        item.tooltip = `${label}: ${state}`;
    };

    return { item, set };
}
