import * as vscode from 'vscode';

import { captureCli } from '../cli/index.js';
import { withBuiltinTemplates } from '../core/builtins.js';
import { extensionManifest } from '../manifest/index.js';
import type { Template } from '../types/index.js';
import { firstLoadDelay, loadingTreeItem, yieldToEventLoop } from '../utils/async.js';

/**
 * Load the templates via `dbx template list --json`, always including the
 * builtins. The builtins are the fallback when the CLI cannot be resolved or
 * fails.
 */
export async function loadTemplates(
    cwd: string,
    options: { online?: boolean } = {}
): Promise<Template[]> {
    // `--online` resolves npm/git sources too, so the picker offers *every*
    // template (builtin + local + online + Vite+), not just the offline builtins.
    const args = ['template', 'list', '--json', '--cwd', cwd];
    if (options.online !== false) args.push('--online');
    const result = await captureCli(cwd, args);
    if (result.code !== 0) return withBuiltinTemplates([]);
    try {
        const parsed = JSON.parse(result.stdout) as unknown;
        return withBuiltinTemplates(Array.isArray(parsed) ? (parsed as Template[]) : []);
    } catch {
        return withBuiltinTemplates([]);
    }
}

/** The tree data provider backing the Templates view. */
export class TemplateTreeProvider implements vscode.TreeDataProvider<Template> {
    private readonly emitter = new vscode.EventEmitter<Template | undefined>();
    readonly onDidChangeTreeData = this.emitter.event;
    private templates: Template[] = [];
    private loaded = false;
    private initial?: Promise<void>;
    private readonly firstView = firstLoadDelay();
    private firstViewDone = false;

    constructor(private readonly root: () => string | undefined) {}

    /** Reload the templates (including the builtins) and repaint. */
    async refresh(): Promise<void> {
        const root = this.root();
        this.templates = root ? await loadTemplates(root) : withBuiltinTemplates([]);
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

    async getChildren(element?: Template): Promise<Template[]> {
        if (element) return [];
        if (!this.firstViewDone) {
            void this.firstView()
                .then(() => this.ensureInitial())
                .finally(() => {
                    this.firstViewDone = true;
                    this.emitter.fire(undefined);
                });
            return [loadingTreeItem() as unknown as Template];
        }
        await this.ensureInitial();
        return this.templates;
    }

    getTreeItem(node: Template): vscode.TreeItem {
        if (!('kind' in node)) return node as unknown as vscode.TreeItem;
        const item = new vscode.TreeItem(
            node.name || node.id,
            vscode.TreeItemCollapsibleState.None
        );
        item.description = node.id;
        item.tooltip = [
            node.description,
            [node.kind, node.type, node.online ? 'online' : undefined].filter(Boolean).join(' · '),
            node.tags?.length ? `Tags: ${node.tags.join(', ')}` : '',
        ]
            .filter(Boolean)
            .join('\n');
        item.iconPath = new vscode.ThemeIcon(
            node.online ? 'cloud-download' : node.kind === 'application' ? 'rocket' : 'file-code'
        );
        item.contextValue = extensionManifest.ctx.constants.EXTENSION_CONTEXT_VALUE.template;
        item.command = {
            command: extensionManifest.getCommand('templates.create').command,
            title: 'Create',
            arguments: [node],
        };
        return item;
    }
}
