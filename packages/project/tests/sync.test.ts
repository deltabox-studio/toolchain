import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { describe, expect, it } from 'vite-plus/test';

import { loadToolchainConfig } from '@deltabox/toolchain/core';
import type { SyncContext, ToolchainConfig } from '@deltabox/toolchain/shared/types';

import { projectSyncTask } from '../src/index.js';

function tmp(): string {
    return fs.mkdtempSync(path.join(os.tmpdir(), 'dbx-project-'));
}

function writeJson(file: string, value: unknown): void {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(value, null, 4));
}

function ctx(cwd: string, config: ToolchainConfig): SyncContext {
    return {
        cwd,
        projectType: 'project',
        config,
        tokens: {},
        log: () => {},
        warn: () => {},
    };
}

describe('projectSyncTask', () => {
    it('is disabled without a project section', () => {
        const task = projectSyncTask();
        expect(task.enabled?.({})).toBe(false);
        expect(task.enabled?.({ project: {} })).toBe(true);
    });

    it('writes the defined fields into package.json, keeping the rest', async () => {
        const cwd = tmp();
        fs.mkdirSync(path.join(cwd, '.git'));
        writeJson(path.join(cwd, 'package.json'), {
            name: 'old',
            version: '1.2.3',
            scripts: { test: 'vitest' },
        });

        const files = await projectSyncTask().run(
            ctx(cwd, {
                project: {
                    name: 'toolchain',
                    scope: '@deltabox',
                    description: 'A toolchain',
                    license: 'MPL-2.0',
                    repo: 'https://github.com/deltabox-studio/toolchain',
                    packageManager: 'yarn',
                    packageManagerVersion: '4.17.1',
                },
            })
        );
        const file = files?.find(f => f.path === 'package.json');
        expect(file).toBeDefined();
        expect(file!.track).toBe(false);
        const pkg = JSON.parse(file!.content);
        expect(pkg.name).toBe('@deltabox/toolchain');
        expect(pkg.description).toBe('A toolchain');
        expect(pkg.license).toBe('MPL-2.0');
        expect(pkg.repository).toEqual({
            type: 'git',
            url: 'git+https://github.com/deltabox-studio/toolchain.git',
        });
        expect(pkg.packageManager).toBe('yarn@4.17.1');
        // Preserved.
        expect(pkg.version).toBe('1.2.3');
        expect(pkg.scripts).toEqual({ test: 'vitest' });
    });

    it('resolves repo to the workspace path via repository.directory', async () => {
        const root = tmp();
        fs.mkdirSync(path.join(root, '.git'));
        const ws = path.join(root, 'packages', 'app');
        writeJson(path.join(ws, 'package.json'), { name: '@org/app' });

        const files = await projectSyncTask().run(
            ctx(ws, { project: { repo: 'https://github.com/myapp/app' } })
        );
        const pkg = JSON.parse(files!.find(f => f.path === 'package.json')!.content);
        expect(pkg.repository.directory).toBe('packages/app');
    });

    it('falls back to the nearest config root for repository.directory without .git', async () => {
        const root = tmp();
        fs.writeFileSync(path.join(root, 'dbx.config.ts'), 'export default {};\n');
        const ws = path.join(root, 'packages', 'app');
        writeJson(path.join(ws, 'package.json'), { name: '@org/app' });

        const files = await projectSyncTask().run(
            ctx(ws, { project: { repo: 'https://github.com/myapp/app' } })
        );
        const pkg = JSON.parse(files!.find(f => f.path === 'package.json')!.content);
        expect(pkg.repository.directory).toBe('packages/app');
    });

    it('falls back to the workspace root for repository.directory without .git or config', async () => {
        for (const marker of ['workspaces', 'pnpm'] as const) {
            const root = tmp();
            if (marker === 'pnpm') {
                fs.writeFileSync(path.join(root, 'pnpm-workspace.yaml'), 'packages:\n  - docs\n');
            } else {
                writeJson(path.join(root, 'package.json'), { private: true, workspaces: ['docs'] });
            }
            const ws = path.join(root, 'docs');
            writeJson(path.join(ws, 'package.json'), { name: 'docs' });

            const files = await projectSyncTask().run(
                ctx(ws, { project: { repo: 'https://github.com/myapp/app' } })
            );
            const pkg = JSON.parse(files!.find(f => f.path === 'package.json')!.content);
            expect(pkg.repository.directory).toBe('docs');
        }
    });

    it('keeps the committed repository.directory when no repo root can be found', async () => {
        // A deploy platform's copy of the source: no `.git`, no root config,
        // no workspaces.
        const root = tmp();
        writeJson(path.join(root, 'package.json'), { name: 'app', private: true });
        const ws = path.join(root, 'docs');
        writeJson(path.join(ws, 'package.json'), {
            name: 'docs',
            repository: {
                type: 'git',
                url: 'git+https://github.com/myapp/app.git',
                directory: 'docs',
            },
        });

        const files = await projectSyncTask().run(
            ctx(ws, { project: { repo: 'https://github.com/myapp/app' } })
        );
        const pkg = JSON.parse(files!.find(f => f.path === 'package.json')!.content);
        expect(pkg.repository).toEqual({
            type: 'git',
            url: 'git+https://github.com/myapp/app.git',
            directory: 'docs',
        });
    });

    it('keeps a configless workspace identity while inheriting shared metadata', async () => {
        const root = tmp();
        fs.mkdirSync(path.join(root, '.git'));
        writeJson(path.join(root, 'dbx.config.json'), {
            toolchain: {
                project: {
                    name: 'myapp',
                    scope: '@org',
                    description: 'The root app',
                    type: 'monorepo-root',
                    author: 'Myapp',
                    repo: 'https://github.com/myapp/app',
                },
            },
        });
        const ws = path.join(root, 'packages', 'web');
        writeJson(path.join(ws, 'package.json'), {
            name: '@org/web',
            description: 'The web package',
        });

        const loaded = await loadToolchainConfig(ws, { manageConfigless: true });
        const files = await projectSyncTask().run({
            ...ctx(ws, loaded.config),
            projectType: loaded.projectType,
        });
        const pkg = JSON.parse(files!.find(f => f.path === 'package.json')!.content);

        expect(loaded.projectType).toBe('project');
        // The workspace keeps its own identity...
        expect(pkg.name).toBe('@org/web');
        expect(pkg.description).toBe('The web package');
        // ...but still inherits the root's shared metadata.
        expect(pkg.author).toBe('Myapp');
        expect(pkg.repository).toEqual({
            type: 'git',
            url: 'git+https://github.com/myapp/app.git',
            directory: 'packages/web',
        });
    });

    it('does not scope a monorepo root package name', async () => {
        const cwd = tmp();
        fs.mkdirSync(path.join(cwd, '.git'));
        writeJson(path.join(cwd, 'package.json'), { name: 'myapp' });

        const files = await projectSyncTask().run({
            ...ctx(cwd, {
                project: { name: 'myapp', scope: '@org', type: 'monorepo-root' },
            }),
            projectType: 'monorepo-root',
        });

        const pkg = JSON.parse(files!.find(f => f.path === 'package.json')!.content);
        expect(pkg.name).toBe('myapp');
    });

    it('keeps an already-scoped monorepo root name', async () => {
        const cwd = tmp();
        fs.mkdirSync(path.join(cwd, '.git'));
        writeJson(path.join(cwd, 'package.json'), { name: '@org/toolchain' });

        const files = await projectSyncTask().run({
            ...ctx(cwd, {
                project: { name: 'toolchain', scope: '@org', type: 'monorepo-root' },
            }),
            projectType: 'monorepo-root',
        });

        const pkg = JSON.parse(files!.find(f => f.path === 'package.json')!.content);
        expect(pkg.name).toBe('@org/toolchain');
    });

    it('returns nothing when no field is defined', async () => {
        const cwd = tmp();
        writeJson(path.join(cwd, 'package.json'), { name: 'x' });
        expect(await projectSyncTask().run(ctx(cwd, { project: {} }))).toEqual([]);
    });
});
