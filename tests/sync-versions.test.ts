import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test';

import { SKIP_MANIFEST_VERSIONS_ENV } from '@deltabox/toolchain/shared/cli';
import type { SyncContext } from '@deltabox/toolchain/shared/types';

import { versionSyncTask } from '../src/sync.js';

function context(): SyncContext {
    return {
        cwd: process.cwd(),
        projectType: 'monorepo-root',
        config: {},
        tokens: {},
        log: () => {},
        warn: () => {},
        manifest: {},
    };
}

beforeEach(() => {
    delete process.env[SKIP_MANIFEST_VERSIONS_ENV];
});

afterEach(() => {
    delete process.env[SKIP_MANIFEST_VERSIONS_ENV];
});

describe('versionSyncTask', () => {
    it('records the toolchain versions during a normal sync', async () => {
        const ctx = context();
        await versionSyncTask().run(ctx);
        expect(ctx.manifest?.versions).toMatchObject({
            dbx: expect.any(String),
            vscode: expect.any(String),
        });
    });

    it('leaves the manifest versions to a project-owned dbx', async () => {
        process.env[SKIP_MANIFEST_VERSIONS_ENV] = '1';
        const ctx = context();
        await versionSyncTask().run(ctx);
        expect(ctx.manifest?.versions).toBeUndefined();
    });
});
