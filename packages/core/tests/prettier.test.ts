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

it('yields to a higher-precedence formatter', async () => {
    const task = prettierSyncTask();
    const files = await task.run({
        cwd: '/repo',
        projectType: 'project',
        config: { fmt: { prettier: {}, biome: true } },
        tokens: {},
        log: () => {},
        warn: () => {},
    });
    expect(files).toEqual([]);
});
