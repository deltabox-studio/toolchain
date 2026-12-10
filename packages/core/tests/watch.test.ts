import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it } from 'vite-plus/test';

import type { SyncTask } from '@deltabox/toolchain/shared/types';

import { loadToolchainConfig } from '../src/loader.js';
import { resolveWatchInputFiles, runWatch } from '../src/watch.js';

const dirs: string[] = [];

function tmp(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dbx-watch-'));
    fs.mkdirSync(path.join(dir, '.git'));
    dirs.push(dir);
    return dir;
}

afterEach(() => {
    for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

const sleep = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));

async function waitFor(predicate: () => boolean, timeout = 15_000): Promise<void> {
    const start = Date.now();
    while (!predicate()) {
        if (Date.now() - start > timeout) throw new Error('timed out waiting for watch');
        await sleep(25);
    }
}

describe('resolveWatchInputFiles', () => {
    it('drops user globs that escape the project root', async () => {
        const cwd = tmp();
        const result = await resolveWatchInputFiles({
            cwd,
            config: {},
            userGlobs: ['dbx.config.*', '../repo/**/*', 'C:\\repo\\**\\*', '/abs/**/*'],
        });
        expect(result.globs).toEqual(['dbx.config.*']);
    });

    it('expands glob inputs declared by tasks', async () => {
        const cwd = tmp();
        fs.mkdirSync(path.join(cwd, 'packages', 'a'), { recursive: true });
        fs.writeFileSync(path.join(cwd, 'packages', 'a', 'x.json'), '{}');
        const task: SyncTask = {
            name: 'x',
            watch: ['packages/**/x.json', 'src/**/*.ts'],
            run: () => [],
        };
        const result = await resolveWatchInputFiles({ cwd, config: {}, tasks: [task] });
        expect(result.globs).toContain('packages/a/x.json');
    });

    it('only reports paths inside the project root', async () => {
        const cwd = tmp();
        fs.writeFileSync(path.join(cwd, 'package.json'), JSON.stringify({ name: 'x' }));
        fs.writeFileSync(path.join(cwd, 'tsconfig.default.json'), '{}');
        const result = await resolveWatchInputFiles({ cwd, config: {} });
        expect(result.globs).toContain('tsconfig.default.json');
        expect(result.globs.every(glob => !glob.split('/').includes('..'))).toBe(true);
    });
});

describe('runWatch', () => {
    it('reloads an edited code config before re-syncing', async () => {
        const cwd = tmp();
        const file = path.join(cwd, 'dbx.config.mjs');
        fs.writeFileSync(
            file,
            `export default { toolchain: { project: { name: 'one' }, watch: { debounce: 20 } } };\n`
        );
        const loaded = await loadToolchainConfig(cwd);
        const names: string[] = [];
        const task: SyncTask = {
            name: 'record-config',
            run: ctx => {
                names.push(ctx.config.project?.name ?? '');
                return [];
            },
        };

        const watching = runWatch({
            cwd,
            tasks: [task],
            config: loaded.config,
            tokens: loaded.tokens,
            projectType: loaded.projectType,
            configPath: file,
            quiet: true,
        });

        try {
            await waitFor(() => names.includes('one'));
            // Stay outside the post-sync quiet window so the edit is not ignored.
            await sleep(400);
            fs.writeFileSync(
                file,
                `export default { toolchain: { project: { name: 'two' }, watch: { debounce: 20 } } };\n`
            );
            await waitFor(() => names.includes('two'));
            expect(names).toContain('one');
        } finally {
            process.emit('SIGINT');
            await watching;
        }
    });
});
