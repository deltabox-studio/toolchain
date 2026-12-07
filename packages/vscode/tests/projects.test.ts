import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

const workspace = vi.hoisted(() => ({
    folders: [] as Array<{ uri: { fsPath: string } }>,
}));

vi.mock('vscode', () => ({
    workspace: {
        get workspaceFolders() {
            return workspace.folders;
        },
        asRelativePath: (value: string) => value,
    },
    EventEmitter: class {
        readonly event = () => undefined;
        fire(): void {}
    },
    TreeItem: class {
        description?: string;
        tooltip?: string;
        iconPath?: unknown;
        contextValue?: string;
        command?: unknown;
        constructor(
            public label: unknown,
            public collapsibleState?: unknown
        ) {}
    },
    ThemeIcon: class {
        constructor(public id: string) {}
    },
    TreeItemCollapsibleState: { None: 0, Collapsed: 1, Expanded: 2 },
}));

import {
    discoverProjectGroups,
    discoverProjects,
    ProjectTreeProvider,
} from '../src/core/projects.js';

const dirs: string[] = [];

function tmp(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dbx-vscode-projects-'));
    dirs.push(dir);
    return dir;
}

function writePackage(dir: string, name: string): void {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name }), 'utf-8');
}

afterEach(() => {
    workspace.folders = [];
    for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

describe('project discovery', () => {
    it('ignores child folders without a package.json instead of throwing', () => {
        const root = tmp();
        writePackage(root, 'root');
        fs.mkdirSync(path.join(root, 'apps', 'assets'), { recursive: true });
        writePackage(path.join(root, 'apps', 'docs'), '@demo/docs');

        workspace.folders = [{ uri: { fsPath: root } }];

        expect(() => discoverProjectGroups()).not.toThrow();
        expect(discoverProjects().map(project => project.label)).toEqual(
            expect.arrayContaining(['root', '@demo/docs'])
        );
    });

    it('loads the tree asynchronously so VS Code can paint its loading state', async () => {
        const root = tmp();
        writePackage(root, 'root');
        workspace.folders = [{ uri: { fsPath: root } }];

        const provider = new ProjectTreeProvider();
        const pending = provider.getChildren();
        expect(pending).toBeInstanceOf(Promise);
        const loading = await pending;
        expect(loading).toHaveLength(1);
        expect(loading[0]?.label).toBe('Loading...');

        await new Promise(resolve => setTimeout(resolve, 150));
        const groups = await provider.getChildren();
        expect(groups).toHaveLength(1);
        expect(groups[0]?.label).toBe('root');
        await expect(provider.getChildren(groups[0])).resolves.toHaveLength(1);
    });
});
