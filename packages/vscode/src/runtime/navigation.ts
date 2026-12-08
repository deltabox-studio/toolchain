import * as vscode from 'vscode';

import { cliInvocation } from '../cli/index.js';
import { deepestProjectDir } from '../core/managed-files.js';
import type { ProjectReveal, ProjectRevealOptions } from '../types/index.js';

/** Reveal a project directory in the Explorer. */
export function goToProject(dir: string): void {
    void vscode.commands.executeCommand('revealInExplorer', vscode.Uri.file(dir));
}

/** The reusable terminal used for shell commands opened by the extension. */
const terminals = new Map<string, vscode.Terminal>();

/** Open (or reuse) the dbx terminal at `root` and run a CLI command. */
export function openTerminalCommand(root: string, command: string): void {
    let terminal = terminals.get(root);
    if (!terminal || terminal.exitStatus) {
        terminal = vscode.window.createTerminal({
            name: 'deltabox toolchain (shell)',
            cwd: root,
        });
        terminals.set(root, terminal);
    }
    terminal.show();
    terminal.sendText(`${cliInvocation(root)} ${command}`);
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
        // `TreeView.reveal` opens/reveals the view container when the view is
        // hidden, so an ordinary Explorer file click would switch the sidebar
        // to the extension. Update the selected project only while the Projects
        // view is already visible.
        if (!treeView.visible) return;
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
