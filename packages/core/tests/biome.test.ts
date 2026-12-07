import { describe, expect, it } from 'vite-plus/test';

import {
    BIOME_RESET,
    biomeConfig,
    biomeSyncTask,
    removeBiomeEntry,
    renderBiomeConfig,
    renderBiomeJson,
    resolveBiomeArray,
} from '../src/fmt/biome.js';

describe('biome templates', () => {
    it('exposes the merged default config', () => {
        expect(biomeConfig.$schema).toContain('biomejs.dev');
        expect(biomeConfig.formatter).toBeDefined();
        expect(biomeConfig.linter).toBeDefined();
    });

    it('resolves replacement tokens', () => {
        const rendered = renderBiomeConfig({ name: 'myapp', scope: '@org' });
        const groups = (rendered.assist as any).actions.source.organizeImports.options.groups;
        const flat = JSON.stringify(groups);
        expect(flat).toContain('@org/**');
        expect(flat).toContain('myapp');
        expect(flat).not.toContain('{{');
    });

    it('drops scope-only import groups when no scope is set', () => {
        const rendered = renderBiomeConfig({ name: 'myapp' });
        const groups = (rendered.assist as any).actions.source.organizeImports.options.groups;
        const flat = JSON.stringify(groups);
        expect(flat).not.toContain('{{');
        expect(flat).not.toContain('!/**');
        expect(flat).not.toContain('"/**"');
        expect(flat).toContain('myapp');
    });

    it('serializes to JSON', () => {
        const json = renderBiomeJson({ name: 'myapp', scope: '@org' }, {}, 2);
        expect(() => JSON.parse(json)).not.toThrow();
        expect(json).not.toContain('{{');
    });

    it('writes biome.json from fmt.biome / lint.biome', async () => {
        const task = biomeSyncTask();
        expect(task.enabled?.({})).toBe(false);
        const config = {
            fmt: { biome: { formatter: { indentWidth: 2 } } },
            lint: {
                biome: { linter: { rules: { suspicious: { noDoubleEquals: 'error' as const } } } },
            },
        };
        expect(task.enabled?.(config)).toBe(true);
        const files = await task.run({
            cwd: '/repo',
            projectType: 'project',
            config,
            tokens: { name: 'myapp', scope: '@org' },
            log: () => {},
            warn: () => {},
        });
        const biome = JSON.parse(files?.[0]?.content ?? '{}');
        expect(biome.formatter.indentWidth).toBe(2);
        expect(biome.linter.rules.suspicious.noDoubleEquals).toBe('error');
    });

    it('honours an explicit fmt.biome / lint.biome opt-out', async () => {
        const task = biomeSyncTask();
        expect(task.enabled?.({ fmt: { biome: false } })).toBe(false);
        expect(task.enabled?.({ lint: { biome: false } })).toBe(false);
        expect(
            await task.run({
                cwd: '/repo',
                projectType: 'project',
                config: { fmt: { biome: false }, lint: { biome: false } },
                tokens: { name: 'myapp' },
                log: () => {},
                warn: () => {},
            })
        ).toEqual([]);
    });

    it('treats fmt.biome: true as the defaults', async () => {
        const task = biomeSyncTask();
        expect(task.enabled?.({ fmt: { biome: true } })).toBe(true);
        const files = await task.run({
            cwd: '/repo',
            projectType: 'project',
            config: { fmt: { biome: true } },
            tokens: { name: 'myapp' },
            log: () => {},
            warn: () => {},
        });
        const biome = JSON.parse(files?.[0]?.content ?? '{}');
        expect(biome).toHaveProperty('$schema');
        expect(biome.formatter).toBeDefined();
    });

    it('merges overrides (arrays union, objects deep-merge)', () => {
        const rendered = renderBiomeConfig(
            { name: 'myapp', scope: '@org' },
            {
                files: { includes: ['!packages/x/gen.ts'] },
                linter: { rules: { suspicious: { noExplicitAny: 'error' } } },
            }
        );
        const includes = (rendered.files as any).includes as string[];
        expect(includes).toContain('!packages/x/gen.ts');
        // default includes are preserved (union, not replace)
        expect(includes).toContain('!**/node_modules/**');
        expect((rendered.linter as any).rules.suspicious.noExplicitAny).toBe('error');
        // untouched default rule survives the deep merge
        expect((rendered.linter as any).rules.suspicious.noDoubleEquals).toBe('warn');
    });

    it('removes default array entries with the $remove directive', () => {
        const rendered = renderBiomeConfig(
            { name: 'myapp', scope: '@org' },
            { files: { includes: [removeBiomeEntry('!**/node_modules/**'), '!**/gen/**'] } }
        );
        const includes = (rendered.files as any).includes as string[];
        expect(includes).not.toContain('!**/node_modules/**');
        expect(includes).toContain('!**/gen/**');
        // unrelated defaults survive
        expect(includes).toContain('!**/dist/**');
    });

    it('replaces an array with the $reset directive', () => {
        const rendered = renderBiomeConfig(
            { name: 'myapp', scope: '@org' },
            { files: { includes: [BIOME_RESET, 'src/**'] } }
        );
        expect((rendered.files as any).includes).toEqual(['src/**']);
    });

    it('removes nested array entries with the $remove directive', () => {
        const rendered = renderBiomeConfig(
            { name: 'myapp', scope: '@org' },
            {
                assist: {
                    actions: {
                        source: {
                            organizeImports: {
                                options: {
                                    groups: [removeBiomeEntry([':BUN:', ':NODE:'])],
                                },
                            },
                        },
                    },
                },
            }
        );
        const groups = (rendered.assist as any).actions.source.organizeImports.options
            .groups as string[][];
        expect(groups).not.toContainEqual([':BUN:', ':NODE:']);
        expect(groups).toContainEqual([':ALIAS:']);
    });

    it('resolves fmt/lint override sources in order', async () => {
        const task = biomeSyncTask();
        const files = await task.run({
            cwd: '/repo',
            projectType: 'project',
            config: {
                fmt: {
                    biome: {
                        files: { includes: ['!packages/x/**'] },
                    },
                },
                lint: {
                    biome: {
                        files: { includes: [removeBiomeEntry('!packages/x/**'), '!packages/y/**'] },
                    },
                },
            },
            tokens: { name: 'myapp', scope: '@org' },
            log: () => {},
            warn: () => {},
        });
        const includes = JSON.parse(files?.[0]?.content ?? '{}').files.includes as string[];
        expect(includes).not.toContain('!packages/x/**');
        expect(includes).toContain('!packages/y/**');
        expect(includes).toContain('!**/node_modules/**');
    });

    it('resolveBiomeArray applies reset, removals and additions', () => {
        expect(resolveBiomeArray(['a', 'b'], [BIOME_RESET, 'c'])).toEqual(['c']);
        expect(resolveBiomeArray(['a', 'b'], [removeBiomeEntry('a'), 'c'])).toEqual(['b', 'c']);
        // raw (non-JSON) removal values also work
        expect(resolveBiomeArray(['a', 'b'], ['$remove:a'])).toEqual(['b']);
    });
});

it('yields to a higher-precedence formatter', async () => {
    const task = biomeSyncTask();
    const files = await task.run({
        cwd: '/repo',
        projectType: 'project',
        config: { fmt: { biome: true, oxc: true } },
        tokens: { name: 'myapp' },
        log: () => {},
        warn: () => {},
    });
    expect(files).toEqual([]);
});
