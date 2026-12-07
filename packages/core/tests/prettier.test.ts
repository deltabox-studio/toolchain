import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { describe, expect, it } from 'vite-plus/test';

import { DEFAULT_FMT_RULES } from '@deltabox/toolchain/shared/node';

import { prettierSyncTask, renderPrettierConfig } from '../src/fmt/prettier.js';

describe('prettier config generation', () => {
    it('maps the shared formatter defaults', () => {
        const config = JSON.parse(renderPrettierConfig());
        expect(config.printWidth).toBe(DEFAULT_FMT_RULES.printWidth);
        expect(config.tabWidth).toBe(DEFAULT_FMT_RULES.tabWidth);
        expect(config.singleQuote).toBe(DEFAULT_FMT_RULES.singleQuote);
        expect(config.useTabs).toBe(DEFAULT_FMT_RULES.useTabs);
    });

    it('merges fmt.prettier overrides and writes both files', async () => {
        const task = prettierSyncTask();
        const files = await task.run({
            cwd: '/repo',
            projectType: 'project',
            config: { fmt: { prettier: { semi: false } } },
            tokens: {},
            log: () => {},
            warn: () => {},
        });
        expect(files?.map(file => file.path)).toEqual(['.prettierrc.json', '.prettierignore']);
        expect(JSON.parse(files?.[0]?.content ?? '{}').semi).toBe(false);
        expect(files?.[1]?.content).toContain('**/node_modules/**');
    });
});

describe('prettier manual edits', () => {
    it('keeps user values and adds missing generated keys', async () => {
        const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'dbx-prettier-'));
        try {
            const file = path.join(cwd, '.prettierrc.json');
            fs.writeFileSync(file, JSON.stringify({ semi: false, printWidth: 120 }));
            const manifest: Record<string, unknown> = {};
            const files = await prettierSyncTask().run({
                cwd,
                projectType: 'project',
                config: { fmt: { prettier: { singleQuote: false } } },
                tokens: {},
                log: () => {},
                warn: () => {},
                manifest,
            });
            const generated = JSON.parse(files?.[0]?.content ?? '{}');
            expect(generated.semi).toBe(false);
            expect(generated.printWidth).toBe(120);
            expect(generated.singleQuote).toBe(false);
            expect(manifest.managedConfigSnapshots).toBeDefined();
        } finally {
            fs.rmSync(cwd, { recursive: true, force: true });
        }
    });
});
