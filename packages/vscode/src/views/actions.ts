import * as vscode from 'vscode';

import { extensionManifest } from '../manifest/index.js';
import type { PromptAction } from '../types/index.js';
import { firstLoadDelay, loadingTreeItem } from '../utils/async.js';
import { actionGroups, groupedActions } from './actions-catalog.js';
import { executePromptAction, vscodePromptHost } from './prompt.js';

const RUN_COMMAND = extensionManifest.getCommand('actions.run').command;

/** The Actions tree: groups collapsed by default, actions sorted by label. */
export class ActionsTreeProvider implements vscode.TreeDataProvider<vscode.TreeItem> {
    private readonly changeEmitter = new vscode.EventEmitter<void>();
    readonly onDidChangeTreeData = this.changeEmitter.event;
    private readonly firstView = firstLoadDelay();
    private firstViewDone = false;

    refresh(): void {
        this.changeEmitter.fire();
    }

    getTreeItem(element: vscode.TreeItem): vscode.TreeItem {
        return element;
    }

    async getChildren(element?: vscode.TreeItem): Promise<vscode.TreeItem[]> {
        if (!element) {
            if (!this.firstViewDone) {
                void this.firstView().finally(() => {
                    this.firstViewDone = true;
                    this.changeEmitter.fire();
                });
                return [loadingTreeItem()];
            }
            return groupedActions().map(
                entry =>
                    new GroupItem(
                        entry.group,
                        entry.actions.length,
                        vscode.TreeItemCollapsibleState.Collapsed
                    )
            );
        }
        if (element instanceof GroupItem) {
            const group = groupedActions().find(entry => entry.group === element.group);
            return (group?.actions ?? []).map(action => new ActionItem(action));
        }
        return [];
    }
}

export class GroupItem extends vscode.TreeItem {
    constructor(
        readonly group: string,
        count: number,
        state: vscode.TreeItemCollapsibleState
    ) {
        super(`${group} (${count})`, state);
        this.contextValue = extensionManifest.ctx.constants.EXTENSION_CONTEXT_VALUE.actionGroup;
        this.iconPath = new vscode.ThemeIcon('folder');
    }
}

export class ActionItem extends vscode.TreeItem {
    constructor(readonly action: PromptAction) {
        super(action.label, vscode.TreeItemCollapsibleState.None);
        this.contextValue = extensionManifest.ctx.constants.EXTENSION_CONTEXT_VALUE.action;
        this.description = action.group;
        if (action.description) this.tooltip = action.description;
        this.iconPath = new vscode.ThemeIcon('play');
        this.command = {
            command: RUN_COMMAND,
            title: action.label,
            arguments: [action.id],
        };
    }
}

/** Find and execute an action by id. */
export async function runActionById(id: string): Promise<void> {
    const action = actionGroups().find(entry => entry.id === id);
    if (!action) {
        await vscode.window.showWarningMessage(`deltabox: unknown action "${id}".`);
        return;
    }
    await executePromptAction(vscodePromptHost(), action);
}

/** Open the searchable, paged action palette. */
export async function showActionPalette(): Promise<void> {
    const { pickPaged, vscodePromptHost: host } = await import('./prompt.js');
    const items = actionGroups().map(action => ({
        label: action.label,
        description: action.group,
        ...(action.description ? { detail: action.description } : {}),
        value: action,
    }));
    const picked = await pickPaged(host(), 'deltabox actions', items, 0, 8);
    if (!picked) return;
    await executePromptAction(host(), picked);
}
