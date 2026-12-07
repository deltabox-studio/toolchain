import { describe, expect, it } from 'vite-plus/test';

import { DEFAULT_LINT_RULES } from '@deltabox/toolchain/shared/node';

import { eslintSyncTask, renderEslintConfig } from '../src/lint/eslint.js';

describe('eslint config generation', () => {
    it('maps the shared linter defaults', () => {
        const config = JSON.parse(renderEslintConfig());
        expect(config.root).toBe(true);
        expect(config.rules.eqeqeq).toBe(DEFAULT_LINT_RULES.rules.eqeqeq);
        expect(config.rules['@typescript-eslint/no-explicit-any']).toBe(
            DEFAULT_LINT_RULES.rules['typescript/no-explicit-any']
        );
        expect(config.ignorePatterns).toContain('**/node_modules/**');
    });

    it('merges lint.eslint overrides and writes .eslintrc.json', async () => {
        const task = eslintSyncTask();
        const files = await task.run({
            cwd: '/repo',
            projectType: 'project',
            config: { lint: { eslint: { rules: { eqeqeq: 'error' } } } },
            tokens: {},
            log: () => {},
            warn: () => {},
        });
        expect(files?.map(file => file.path)).toEqual(['.eslintrc.json']);
        expect(JSON.parse(files?.[0]?.content ?? '{}').rules.eqeqeq).toBe('error');
    });
});

it('yields to a higher-precedence linter', async () => {
    const task = eslintSyncTask();
    const files = await task.run({
        cwd: '/repo',
        projectType: 'project',
        config: { lint: { eslint: {}, biome: true } },
        tokens: {},
        log: () => {},
        warn: () => {},
    });
    expect(files).toEqual([]);
});
