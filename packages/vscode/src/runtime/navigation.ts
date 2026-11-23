import * as vscode from 'vscode';

import { cliInvocation } from '../cli/index.js';
import { deepestProjectDir } from '../core/managed-files.js';
import type { ProjectTreeProvider, ProjectTreeNode } from '../core/projects.js';

/** Reveal a project directory in the Explorer. */
export function goToProject(dir: string): void {
    void vscode.commands.executeCommand('revealInExplorer', vscode.Uri.file(dir));
}

/** Open an integrated terminal at `root` and run a `dbx` command. */
export function openTerminalCommand(root: string, command: string, name: string): void {
    const terminal = vscode.window.createTerminal({ name: `dbx: ${name}`, cwd: root });
    terminal.show();
    terminal.sendText(`${cliInvocation(root)} ${command}`);
}

export interface ProjectReveal {
    /** Reveal the deepest project that owns the active editor's file. */
    reveal(editor?: vscode.TextEditor): Promise<void>;
    /** Allow the next editor switch to reveal the (rebuilt) project node again. */
    reset(): void;
}

export interface ProjectRevealOptions {
    tree: ProjectTreeProvider;
    treeView: vscode.TreeView<ProjectTreeNode>;
}

/**
 * The last project revealed from the active editor. Resetting it on a tree
 * refresh makes the next editor switch reveal the (rebuilt) project node without
 * re-revealing the same node on every keystroke/focus change.
 */
export function createProjectReveal({ tree, treeView }: ProjectRevealOptions): ProjectReveal {
    let revealedProject: string | undefined;

    const reveal = async (editor?: vscode.TextEditor): Promise<void> => {
        if (!editor || editor.document.uri.scheme !== 'file') return;
        const dir = deepestProjectDir(editor.document.uri.fsPath, tree.projects());
        if (!dir || dir === revealedProject) return;
        const node = tree.findProject(dir);
        if (!node) return;
        revealedProject = dir;
        try {
            await treeView.reveal(node, { select: true, focus: false, expand: true });
        } catch {
            // The view can be disposed or the tree refreshed mid-reveal.
        }
    };

    return { reveal, reset: () => (revealedProject = undefined) };
}
