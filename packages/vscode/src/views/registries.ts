import * as vscode from 'vscode';

import { captureCli } from '../cli/index.js';
import { extensionManifest } from '../manifest/index.js';
import type { RegistryEntry, RegistryRootNode, RegistryTreeNode } from '../types/index.js';
import { firstLoadDelay, loadingTreeItem, yieldToEventLoop } from '../utils/async.js';
import { sanitizePathForDisplay } from '../utils/paths.js';

/** The tree behind the Registries view (Providers + Templates roots). */
export class RegistryTreeProvider implements vscode.TreeDataProvider<RegistryTreeNode> {
    private readonly emitter = new vscode.EventEmitter<RegistryTreeNode | undefined>();
    readonly onDidChangeTreeData = this.emitter.event;
    private roots: RegistryRootNode[] = [];
    private loaded = false;
    private initial?: Promise<void>;
    private readonly firstView = firstLoadDelay();
    private firstViewDone = false;

    constructor(private readonly root: () => string | undefined) {}

    async refresh(): Promise<void> {
        const root = this.root();
        let model: { templates?: RegistryEntry[]; providers?: RegistryEntry[] } = {};
        if (root) {
            const result = await captureCli(root, ['registry', '--json', '--cwd', root]);
            if (result.code === 0) {
                try {
                    model = JSON.parse(result.stdout) as typeof model;
                } catch {
                    model = {};
                }
            }
        }
        this.roots = [
            {
                kind: 'root',
                category: 'providers',
                label: 'Providers',
                entries: model.providers ?? [],
            },
            {
                kind: 'root',
                category: 'templates',
                label: 'Templates',
                entries: model.templates ?? [],
            },
        ];
        this.loaded = true;
        this.emitter.fire(undefined);
    }

    /** Show VS Code's native loading state until the first refresh completes. */
    private ensureInitial(): Promise<void> {
        if (this.loaded) return Promise.resolve();
        if (!this.initial) {
            this.initial = yieldToEventLoop()
                .then(() => this.refresh())
                .finally(() => {
                    this.initial = undefined;
                });
        }
        return this.initial;
    }

    async getChildren(element?: RegistryTreeNode): Promise<RegistryTreeNode[]> {
        if (!element) {
            if (!this.firstViewDone) {
                void this.firstView()
                    .then(() => this.ensureInitial())
                    .finally(() => {
                        this.firstViewDone = true;
                        this.emitter.fire(undefined);
                    });
                return [loadingTreeItem() as unknown as RegistryTreeNode];
            }
            await this.ensureInitial();
            return this.roots;
        }
        if (element.kind === 'root') {
            return element.entries.map(entry => ({
                kind: 'registry',
                category: element.category,
                entry,
            }));
        }
        return [];
    }

    getTreeItem(node: RegistryTreeNode): vscode.TreeItem {
        if (!('kind' in node)) return node as unknown as vscode.TreeItem;
        if (node.kind === 'root') {
            const item = new vscode.TreeItem(
                node.label,
                node.entries.length
                    ? vscode.TreeItemCollapsibleState.Expanded
                    : vscode.TreeItemCollapsibleState.None
            );
            item.description = String(node.entries.length);
            item.contextValue =
                extensionManifest.ctx.constants.EXTENSION_CONTEXT_VALUE.registryRoot;
            item.iconPath = new vscode.ThemeIcon(
                node.category === 'providers' ? 'extensions' : 'library'
            );
            return item;
        }

        const entry = node.entry;
        const displayPath = sanitizePathForDisplay(entry.path);
        const item = new vscode.TreeItem(displayPath, vscode.TreeItemCollapsibleState.None);
        item.description = entry.scope;
        item.tooltip = `${displayPath}\n${entry.kind} · ${entry.scope}${entry.remote ? ' · remote' : ''}`;
        item.iconPath = new vscode.ThemeIcon(
            entry.remote ? 'globe' : entry.scope === 'project' ? 'folder' : 'folder-library'
        );
        item.contextValue = extensionManifest.ctx.constants.EXTENSION_CONTEXT_VALUE.registry;
        item.command = {
            command: extensionManifest.getCommand('registry.open').command,
            title: 'Open registry',
            arguments: [node],
        };
        return item;
    }
}
