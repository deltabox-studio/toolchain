import * as vscode from 'vscode';

/** A tree row shown while a view's first async load is pending. */
export function loadingTreeItem(): vscode.TreeItem {
    const item = new vscode.TreeItem('Loading...', vscode.TreeItemCollapsibleState.None);
    item.iconPath = new vscode.ThemeIcon('sync~spin');
    item.contextValue = 'dbx.loading';
    return item;
}

/**
 * Yield to the event loop so VS Code can paint a tree view's built-in loading
 * state. A small minimum delay keeps fast local discovery from resolving before
 * the spinner has had a chance to render.
 */
export function yieldToEventLoop(minimumMs = 0): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, minimumMs));
}

/**
 * A lazily-started delay for a tree's first `getChildren()` call, so the native
 * loading state is visible even when the data is already cached.
 */
export function firstLoadDelay(minimumMs = 100): () => Promise<void> {
    let pending: Promise<void> | undefined;
    return () => (pending ??= yieldToEventLoop(minimumMs));
}
