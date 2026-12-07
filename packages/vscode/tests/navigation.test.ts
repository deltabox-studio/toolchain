import path from 'node:path';

import { describe, expect, it, vi } from 'vite-plus/test';

vi.mock('vscode', () => ({
    commands: { executeCommand: vi.fn() },
    Uri: { file: (fsPath: string) => ({ fsPath }) },
}));

vi.mock('../src/cli/index.js', () => ({
    cliInvocation: () => 'dbx',
}));

import { createProjectReveal } from '../src/runtime/navigation.js';

const root = path.resolve('repo', 'packages', 'app');

function editor(file = path.join(root, 'src', 'index.ts')): {
    document: { uri: { scheme: string; fsPath: string } };
} {
    return { document: { uri: { scheme: 'file', fsPath: file } } };
}

function fakeTreeView(visible: boolean) {
    return {
        visible,
        reveal: vi.fn(async () => undefined),
    };
}

function fakeTree() {
    const node = { kind: 'project' as const, dir: root };
    return {
        projects: () => [{ dir: root }],
        findProject: vi.fn(() => node),
    };
}

describe('active-editor project reveal', () => {
    it('does not reveal (or open) the view while the Projects view is hidden', async () => {
        const tree = fakeTree();
        const treeView = fakeTreeView(false);
        const reveal = createProjectReveal({
            tree: tree as never,
            treeView: treeView as never,
        });

        await reveal.reveal(editor() as never);

        expect(treeView.reveal).not.toHaveBeenCalled();
    });

    it('selects the deepest project while the Projects view is visible', async () => {
        const tree = fakeTree();
        const treeView = fakeTreeView(true);
        const reveal = createProjectReveal({
            tree: tree as never,
            treeView: treeView as never,
        });

        await reveal.reveal(editor() as never);

        expect(treeView.reveal).toHaveBeenCalledWith(
            { kind: 'project', dir: root },
            { select: true, focus: false, expand: true }
        );
    });

    it('re-reveals the same project after a reset', async () => {
        const tree = fakeTree();
        const treeView = fakeTreeView(true);
        const reveal = createProjectReveal({
            tree: tree as never,
            treeView: treeView as never,
        });

        await reveal.reveal(editor() as never);
        await reveal.reveal(editor() as never);
        expect(treeView.reveal).toHaveBeenCalledTimes(1);

        reveal.reset();
        await reveal.reveal(editor() as never);
        expect(treeView.reveal).toHaveBeenCalledTimes(2);
    });

    it('ignores non-file documents', async () => {
        const tree = fakeTree();
        const treeView = fakeTreeView(true);
        const reveal = createProjectReveal({
            tree: tree as never,
            treeView: treeView as never,
        });

        await reveal.reveal({
            document: { uri: { scheme: 'untitled', fsPath: '' } },
        } as never);

        expect(treeView.reveal).not.toHaveBeenCalled();
    });
});
