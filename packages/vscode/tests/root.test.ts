import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it } from 'vite-plus/test';

import {
    hasToolchainMarker,
    isProjectRoot,
    orderWorkspaceRoots,
    resolveProjectRoot,
    workspaceFolderOf,
} from '../src/core/root.js';

const dirs: string[] = [];

function tmp(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dbx-vscode-root-'));
    dirs.push(dir);
    return dir;
}

function project(dir: string): string {
    fs.mkdirSync(path.join(dir, '.git'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
    const file = path.join(dir, 'src', 'index.ts');
    fs.writeFileSync(file, '');
    return file;
}

afterEach(() => {
    for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

describe('project root resolution', () => {
    it('detects project roots from config, manifest and git markers', () => {
        const config = tmp();
        fs.writeFileSync(path.join(config, 'dbx.config.ts'), '');
        expect(isProjectRoot(config)).toBe(true);

        const manifest = tmp();
        fs.mkdirSync(path.join(manifest, '.dbx', 'toolchain'), { recursive: true });
        fs.writeFileSync(path.join(manifest, '.dbx', 'toolchain', 'manifest.json'), '{}');
        expect(isProjectRoot(manifest)).toBe(true);

        const git = tmp();
        fs.mkdirSync(path.join(git, '.git'));
        expect(isProjectRoot(git)).toBe(true);

        expect(isProjectRoot(tmp())).toBe(false);
    });

    it('uses the workspace folder containing the active file', () => {
        const first = tmp();
        const second = tmp();
        const file = project(second);

        expect(workspaceFolderOf([first, second], file)).toBe(path.resolve(second));
        expect(orderWorkspaceRoots([first, second], file)).toEqual([
            path.resolve(second),
            path.resolve(first),
        ]);
        expect(resolveProjectRoot([first, second], file)).toBe(path.resolve(second));
    });

    it('descends into a checkout when the workspace folder is only its parent', () => {
        const parent = tmp();
        const file = project(path.join(parent, 'toolchain'));
        const nested = path.join(parent, 'toolchain');

        expect(isProjectRoot(parent)).toBe(false);
        expect(resolveProjectRoot([parent], file)).toBe(path.resolve(nested));
    });

    it('stops at the outermost project root when packages have their own markers', () => {
        const root = tmp();
        fs.mkdirSync(path.join(root, '.git'));
        const nested = path.join(root, 'packages', 'a');
        fs.mkdirSync(path.join(nested, '.dbx', 'toolchain'), { recursive: true });
        fs.mkdirSync(path.join(nested, 'src'), { recursive: true });
        const file = path.join(nested, 'src', 'index.ts');
        fs.writeFileSync(file, '');

        expect(resolveProjectRoot([root], file)).toBe(path.resolve(root));
    });

    it('prefers a toolchain project over an unrelated git checkout', () => {
        const repo = tmp();
        fs.mkdirSync(path.join(repo, '.git'));
        const toolchain = tmp();
        fs.mkdirSync(path.join(toolchain, '.dbx', 'toolchain'), { recursive: true });
        fs.writeFileSync(path.join(toolchain, '.dbx', 'toolchain', 'manifest.json'), '{}');

        expect(hasToolchainMarker(repo)).toBe(false);
        expect(hasToolchainMarker(toolchain)).toBe(true);
        expect(orderWorkspaceRoots([repo, toolchain])).toEqual([
            path.resolve(toolchain),
            path.resolve(repo),
        ]);
        expect(resolveProjectRoot([repo, toolchain])).toBe(path.resolve(toolchain));
    });

    it('falls back to the first marked folder without an active file', () => {
        const plain = tmp();
        const marked = tmp();
        fs.mkdirSync(path.join(marked, '.git'));

        expect(orderWorkspaceRoots([plain, marked])).toEqual([
            path.resolve(marked),
            path.resolve(plain),
        ]);
        expect(resolveProjectRoot([plain, marked])).toBe(path.resolve(marked));
    });

    it('keeps the folder order when nothing is marked', () => {
        const first = tmp();
        const second = tmp();
        expect(orderWorkspaceRoots([first, second])).toEqual([
            path.resolve(first),
            path.resolve(second),
        ]);
        expect(resolveProjectRoot([first, second])).toBe(path.resolve(first));
    });
});
