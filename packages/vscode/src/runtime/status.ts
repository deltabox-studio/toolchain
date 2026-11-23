import * as vscode from 'vscode';

import { SECTION } from '../constants.js';
import type { SchedulerState } from './scheduler.js';

export interface StatusBar {
    item: vscode.StatusBarItem;
    set(state: SchedulerState): void;
}

/** The status bar item that mirrors the sync scheduler (and the enabled state). */
export function createStatusBar(isEnabled: () => boolean): StatusBar {
    const item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
    item.command = `${SECTION}.sync`;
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
