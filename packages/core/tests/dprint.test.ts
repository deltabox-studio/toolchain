import { describe, expect, it } from 'vite-plus/test';

import { DEFAULT_FMT_RULES } from '@deltabox/toolchain/shared/node';

import { dprintSyncTask, renderDprintConfig } from '../src/fmt/dprint.js';

describe('dprint config generation', () => {
    it('maps the shared formatter defaults', () => {
        const config = JSON.parse(renderDprintConfig());
        expect(config.lineWidth).toBe(DEFAULT_FMT_RULES.printWidth);
        expect(config.indentWidth).toBe(DEFAULT_FMT_RULES.tabWidth);
        expect(config.useTabs).toBe(DEFAULT_FMT_RULES.useTabs);
        expect(config.newLineKind).toBe(DEFAULT_FMT_RULES.endOfLine);
        expect(config.excludes).toContain('**/node_modules/**');
        expect(config.typescript.quoteStyle).toBe('preferSingle');
    });

    it('merges fmt.dprint overrides and writes dprint.json', async () => {
        const task = dprintSyncTask();
        const files = await task.run({
            cwd: '/repo',
            projectType: 'project',
            config: { fmt: { dprint: { lineWidth: 80 } } },
            tokens: {},
            log: () => {},
            warn: () => {},
        });
        expect(files?.map(file => file.path)).toEqual(['dprint.json']);
        expect(JSON.parse(files?.[0]?.content ?? '{}').lineWidth).toBe(80);
    });
});

it('yields to a higher-precedence formatter', async () => {
    const task = dprintSyncTask();
    const files = await task.run({
        cwd: '/repo',
        projectType: 'project',
        config: { fmt: { dprint: {}, prettier: true } },
        tokens: {},
        log: () => {},
        warn: () => {},
    });
    expect(files).toEqual([]);
});
