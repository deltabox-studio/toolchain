import * as vscode from 'vscode';

import { extensionManifest } from '../manifest/index.js';
import type { SchedulerState, StatusBar } from '../types/index.js';

/** The status bar item that mirrors the sync scheduler (and the enabled state). */
export function createStatusBar(isEnabled: () => boolean): StatusBar {
    const item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
    item.command = `${extensionManifest.ctx.constants.EXTENSION_CONFIGURATION_SECTION}.sync`;
    item.show();

    const set = (state: SchedulerState): void => {
        if (!isEnabled()) {
            item.text = '$(circle-slash) dbx';
            item.tooltip = 'dbx: auto-sync disabled';
            return;
        }
        item.text = state === 'running' ? '$(sync~spin) dbx' : '$(check) dbx';
        item.tooltip = `dbx: ${state}`;
    };

    return { item, set };
}
