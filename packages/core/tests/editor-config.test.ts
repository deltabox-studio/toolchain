import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it } from 'vite-plus/test';

import { readJsoncFile } from '@deltabox/toolchain/shared/node';
import { type SyncContext } from '@deltabox/toolchain/shared/types';

import { editorConfigSyncTask, toolingConfigTask } from '../src/index.js';

const tmpDirs: string[] = [];

function makeTmp(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dbx-editor-'));
    tmpDirs.push(dir);
    return dir;
}

afterEach(() => {
    for (const dir of tmpDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

function context(cwd: string, config: SyncContext['config']): SyncContext {
    return {
        cwd,
        projectType: 'project',
        config,
        tokens: {},
        log: () => {},
        warn: () => {},
    };
}

describe('editorConfigSyncTask', () => {
    it('adds missing VS Code defaults without overriding existing settings', async () => {
        const cwd = makeTmp();
        fs.mkdirSync(path.join(cwd, '.vscode'));
        fs.writeFileSync(
            path.join(cwd, '.vscode/settings.json'),
            JSON.stringify(
                {
                    'editor.defaultFormatter': 'esbenp.prettier-vscode',
                    'editor.codeActionsOnSave': { 'source.fixAll.eslint': 'explicit' },
                },
                null,
                4
            )
        );

        const files = await editorConfigSyncTask().run(
            context(cwd, {
                fmt: { oxc: {}, vscode: true },
                lint: { oxc: {}, vscode: true },
            })
        );
        expect(files).toEqual([]);
        const settings = JSON.parse(
            fs.readFileSync(path.join(cwd, '.vscode/settings.json'), 'utf-8')
        );
        expect(settings['editor.defaultFormatter']).toBe('esbenp.prettier-vscode');
        expect(settings['[typescript]']['editor.defaultFormatter']).toBe('oxc.oxc-vscode');
        expect(settings['editor.codeActionsOnSave']).toEqual({
            'source.fixAll.eslint': 'explicit',
            'source.fixAll.oxc': 'explicit',
        });
    });

    it('adds defaults to a JSONC settings file with comments and trailing commas', async () => {
        const cwd = makeTmp();
        fs.mkdirSync(path.join(cwd, '.vscode'));
        fs.writeFileSync(
            path.join(cwd, '.vscode/settings.json'),
            '{\n    // keep this\n    "editor.formatOnSave": true,\n}\n'
        );

        await editorConfigSyncTask().run(
            context(cwd, { fmt: { oxc: {}, vscode: true }, lint: { oxc: {}, vscode: true } })
        );
        const written = fs.readFileSync(path.join(cwd, '.vscode/settings.json'), 'utf-8');
        expect(written).toContain('// keep this');
        const settings = readJsoncFile<Record<string, unknown>>(
            path.join(cwd, '.vscode/settings.json')
        )!;
        expect(settings['editor.formatOnSave']).toBe(true);
        expect(settings['editor.defaultFormatter']).toBe('oxc.oxc-vscode');
        expect(settings['editor.codeActionsOnSave']).toEqual({
            'source.fixAll.oxc': 'explicit',
        });
    });

    it('creates .vscode/settings.json when enabled and absent', async () => {
        const cwd = makeTmp();
        await editorConfigSyncTask().run(context(cwd, { fmt: { biome: {}, vscode: true } }));
        const settings = JSON.parse(
            fs.readFileSync(path.join(cwd, '.vscode/settings.json'), 'utf-8')
        );
        expect(settings['editor.defaultFormatter']).toBe('biomejs.biome');
        // The formatter selection + language blocks and format-on-save are added.
        expect(settings['editor.formatOnSave']).toBe(true);
        expect(settings['editor.formatOnSaveMode']).toBeUndefined();
        expect(settings['oxc.disableNestedConfig']).toBeUndefined();
        expect(settings['oxc.fmt.disableNestedConfig']).toBeUndefined();
        // `editor.formatOnSave` lives only at the root, not in every language block.
        expect(settings['[typescript]']?.['editor.formatOnSave']).toBeUndefined();
        expect(settings['[markdown]']?.['editor.formatOnSave']).toBeUndefined();
    });

    it('does not write in check mode', async () => {
        const cwd = makeTmp();
        await editorConfigSyncTask().run({
            ...context(cwd, { fmt: { oxc: {}, vscode: true } }),
            check: true,
        });
        expect(fs.existsSync(path.join(cwd, '.vscode/settings.json'))).toBe(false);
    });

    it('supports overrides and exclusions on an options object', async () => {
        const cwd = makeTmp();
        await editorConfigSyncTask().run(
            context(cwd, {
                fmt: {
                    biome: {},
                    vscode: {
                        overrides: {
                            'editor.defaultFormatter': 'custom.formatter',
                            '[typescript]': { 'editor.defaultFormatter': 'custom.ts' },
                        },
                        exclude: ['[javascript]'],
                    },
                },
                lint: { oxc: {}, vscode: { exclude: ['editor.codeActionsOnSave'] } },
            })
        );
        const settings = JSON.parse(
            fs.readFileSync(path.join(cwd, '.vscode/settings.json'), 'utf-8')
        );
        expect(settings['editor.defaultFormatter']).toBe('custom.formatter');
        expect(settings['[typescript]']['editor.defaultFormatter']).toBe('custom.ts');
        expect(settings['[javascript]']).toBeUndefined();
        expect(settings['editor.codeActionsOnSave']).toBeUndefined();
    });

    it('supports dotted-path exclusions', async () => {
        const cwd = makeTmp();
        await editorConfigSyncTask().run(
            context(cwd, {
                fmt: {
                    oxc: {},
                    vscode: { exclude: ['[typescript].editor.defaultFormatter'] },
                },
            })
        );
        const settings = JSON.parse(
            fs.readFileSync(path.join(cwd, '.vscode/settings.json'), 'utf-8')
        );
        expect(settings['[typescript]']).toBeUndefined();
        expect(settings['[javascript]']['editor.defaultFormatter']).toBe('oxc.oxc-vscode');
        expect(settings['oxc.fmt.disableNestedConfig']).toBe(true);
    });

    it('supports glob exclusions for language blocks', async () => {
        const cwd = makeTmp();
        await editorConfigSyncTask().run(
            context(cwd, {
                fmt: { oxc: {}, vscode: { exclude: ['[typescript*]'] } },
            })
        );
        const settings = JSON.parse(
            fs.readFileSync(path.join(cwd, '.vscode/settings.json'), 'utf-8')
        );
        expect(settings['[typescript]']).toBeUndefined();
        expect(settings['[typescriptreact]']).toBeUndefined();
        expect(settings['[javascript]']).toBeDefined();
        expect(settings['[javascriptreact]']).toBeDefined();
        expect(settings['editor.defaultFormatter']).toBe('oxc.oxc-vscode');
    });

    it('supports nested glob exclusions', async () => {
        const cwd = makeTmp();
        await editorConfigSyncTask().run(
            context(cwd, {
                fmt: {
                    oxc: {},
                    vscode: { exclude: ['[typescript*].editor.defaultFormatter'] },
                },
            })
        );
        const settings = JSON.parse(
            fs.readFileSync(path.join(cwd, '.vscode/settings.json'), 'utf-8')
        );
        expect(settings['[typescript]']).toBeUndefined();
        expect(settings['[typescriptreact]']).toBeUndefined();
        expect(settings['[javascript]']['editor.defaultFormatter']).toBe('oxc.oxc-vscode');
    });

    it('matches glob exclusions against nested setting paths', async () => {
        const cwd = makeTmp();
        await editorConfigSyncTask().run(
            context(cwd, {
                fmt: {
                    oxc: {},
                    vscode: { exclude: ['*.fixAll', '*.formatOnSave', '*.formatOnSaveMode'] },
                },
                lint: {
                    oxc: {},
                    vscode: { exclude: ['*.fixAll', '*.formatOnSave', '*.formatOnSaveMode'] },
                },
            })
        );
        const settings = JSON.parse(
            fs.readFileSync(path.join(cwd, '.vscode/settings.json'), 'utf-8')
        );
        expect(settings['editor.codeActionsOnSave']).toBeUndefined();
        expect(settings['editor.formatOnSave']).toBeUndefined();
        expect(settings['editor.formatOnSaveMode']).toBeUndefined();
        // A different nested key still needs its own pattern.
        expect(settings['oxc.fmt.disableNestedConfig']).toBe(true);
    });

    it('matches glob exclusions against nested dotted keys', async () => {
        const cwd = makeTmp();
        await editorConfigSyncTask().run(
            context(cwd, {
                fmt: { oxc: {}, vscode: { exclude: ['*.disableNestedConfig'] } },
            })
        );
        const settings = JSON.parse(
            fs.readFileSync(path.join(cwd, '.vscode/settings.json'), 'utf-8')
        );
        expect(settings['oxc.fmt.disableNestedConfig']).toBeUndefined();
    });

    it('supports ordered negated exclusions', async () => {
        const cwd = makeTmp();
        await editorConfigSyncTask().run(
            context(cwd, {
                fmt: { oxc: {} },
                lint: {
                    oxc: {},
                    vscode: {
                        exclude: [
                            'editor.codeActionsOnSave',
                            '!editor.codeActionsOnSave.source.fixAll.oxc',
                        ],
                    },
                },
            })
        );
        const settings = JSON.parse(
            fs.readFileSync(path.join(cwd, '.vscode/settings.json'), 'utf-8')
        );
        expect(settings['editor.codeActionsOnSave']).toEqual({
            'source.fixAll.oxc': 'explicit',
        });
    });

    it('supports ordered negated inclusions', async () => {
        const cwd = makeTmp();
        await editorConfigSyncTask().run(
            context(cwd, {
                fmt: {
                    oxc: {},
                    vscode: { include: ['editor.*', '!editor.formatOnSave'] },
                },
            })
        );
        const settings = JSON.parse(
            fs.readFileSync(path.join(cwd, '.vscode/settings.json'), 'utf-8')
        );
        expect(settings['editor.defaultFormatter']).toBe('oxc.oxc-vscode');
        expect(settings['editor.formatOnSave']).toBeUndefined();
        expect(settings['[javascript]']).toEqual({ 'editor.defaultFormatter': 'oxc.oxc-vscode' });
    });

    it('supports ? glob exclusions', async () => {
        const cwd = makeTmp();
        await editorConfigSyncTask().run(
            context(cwd, {
                fmt: { oxc: {}, vscode: { exclude: ['editor.?ormatOnSave'] } },
            })
        );
        const settings = JSON.parse(
            fs.readFileSync(path.join(cwd, '.vscode/settings.json'), 'utf-8')
        );
        expect(settings['editor.formatOnSave']).toBeUndefined();
        expect(settings['editor.defaultFormatter']).toBe('oxc.oxc-vscode');
    });

    it('supports glob inclusions for language blocks', async () => {
        const cwd = makeTmp();
        await editorConfigSyncTask().run(
            context(cwd, {
                fmt: { oxc: {}, vscode: { include: ['[typescript*]'] } },
            })
        );
        const settings = JSON.parse(
            fs.readFileSync(path.join(cwd, '.vscode/settings.json'), 'utf-8')
        );
        expect(settings['[typescript]']).toEqual({ 'editor.defaultFormatter': 'oxc.oxc-vscode' });
        expect(settings['[typescriptreact]']).toEqual({
            'editor.defaultFormatter': 'oxc.oxc-vscode',
        });
        expect(settings['[javascript]']).toBeUndefined();
        expect(settings['editor.defaultFormatter']).toBeUndefined();
        expect(settings['editor.formatOnSave']).toBeUndefined();
    });

    it('combines includes, overrides and excludes in order', async () => {
        const cwd = makeTmp();
        await editorConfigSyncTask().run(
            context(cwd, {
                fmt: {
                    oxc: {},
                    vscode: {
                        include: ['editor.*'],
                        overrides: {
                            'editor.defaultFormatter': 'custom.formatter',
                            '[typescript]': { 'editor.defaultFormatter': 'custom.ts' },
                        },
                        exclude: ['editor.?ormatOnSave'],
                    },
                },
            })
        );
        const settings = JSON.parse(
            fs.readFileSync(path.join(cwd, '.vscode/settings.json'), 'utf-8')
        );
        // `editor.*` matches the nested formatter inside language blocks too.
        expect(settings['editor.defaultFormatter']).toBe('custom.formatter');
        expect(settings['editor.formatOnSave']).toBeUndefined();
        expect(settings['[javascript]']).toEqual({ 'editor.defaultFormatter': 'oxc.oxc-vscode' });
        // Overrides always apply, even when their key was not included.
        expect(settings['[typescript]']).toEqual({ 'editor.defaultFormatter': 'custom.ts' });
    });
});

describe('toolingConfigTask', () => {
    it('warns when multiple formatters/linters are configured', async () => {
        const warnings: { message: string; id?: string }[] = [];
        const ctx = {
            ...context(makeTmp(), {
                fmt: { oxc: {}, biome: {}, prettier: {} },
                lint: { oxc: {}, eslint: {} },
            }),
            warn: (message: string, id?: string) => warnings.push({ message, id }),
        };
        await toolingConfigTask().run(ctx);
        expect(warnings.map(warning => warning.id)).toEqual(['fmt.conflict', 'lint.conflict']);
        expect(warnings[0]?.message).toContain('oxc, biome, prettier');
        expect(warnings[1]?.message).toContain('oxc, eslint');
    });
});
