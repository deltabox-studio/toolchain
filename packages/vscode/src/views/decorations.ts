import * as vscode from 'vscode';

import { ManagedFileIndex } from '../core/managed-files.js';
import { discoverProjects } from '../core/projects.js';
import { extensionManifest } from '../manifest/index.js';
import type { ManagedFileDecorationProviderOptions } from '../types/index.js';

/** The theme color contributed in `package.json` for managed files. */
export const MANAGED_FILE_COLOR_ID = extensionManifest.getColor('managedFileForeground').id;
/**
 * The explorer badge shown on managed files. VS Code caps a file decoration
 * badge at two grapheme clusters, so the three-letter `dbx` is rejected, and
 * `db` is widely read as "database", so the single-letter `d` (deltabox) is the
 * clearest short badge.
 */
export const MANAGED_FILE_BADGE = 'd';
/** The hover text for a managed file. */
export const MANAGED_FILE_TOOLTIP = 'Managed by deltabox toolchain';

/**
 * Decorates every file recorded in a `.dbx/toolchain/manifest.json` with a
 * `d` badge and the contributed blue label color. VS Code does not allow a
 * contribution point to override a single file's icon, so the badge + color is
 * the supported way to mark managed files in the default File Explorer.
 */
export class ManagedFileDecorationProvider
    implements vscode.FileDecorationProvider, vscode.Disposable
{
    private readonly emitter = new vscode.EventEmitter<vscode.Uri | vscode.Uri[] | undefined>();
    readonly onDidChangeFileDecorations = this.emitter.event;
    private readonly index = new ManagedFileIndex();
    private readonly sources: () => Iterable<{ dir: string }>;
    private readonly enabled: () => boolean;
    private readonly decoration = new vscode.FileDecoration(
        MANAGED_FILE_BADGE,
        MANAGED_FILE_TOOLTIP,
        new vscode.ThemeColor(MANAGED_FILE_COLOR_ID)
    );

    constructor(options: ManagedFileDecorationProviderOptions = {}) {
        this.sources = options.sources ?? (() => discoverProjects());
        this.enabled = options.enabled ?? (() => true);
        this.refresh();
    }

    /** Re-read the manifests and ask VS Code to redraw every decoration. */
    refresh(): void {
        this.index.refresh(this.sources());
        this.emitter.fire(undefined);
    }

    provideFileDecoration(uri: vscode.Uri): vscode.FileDecoration | undefined {
        if (!this.enabled()) return undefined;
        if (uri.scheme !== 'file') return undefined;
        return this.index.has(uri.fsPath) ? this.decoration : undefined;
    }

    dispose(): void {
        this.emitter.dispose();
    }
}
