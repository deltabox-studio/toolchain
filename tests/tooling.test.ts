import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it } from 'vite-plus/test';

import {
    DEFAULT_FMT_RULES,
    DEFAULT_LINT_RULES,
    runSync,
    sectionConfig,
    type SyncContext,
    type ToolchainConfig,
} from '../src/index.js';
import { discoverTooling, normalizeToolingConfig, toolingDefaultsTask } from '../src/tooling.js';

const tmpDirs: string[] = [];

function tmp(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dbx-tooling-'));
    fs.mkdirSync(path.join(dir, '.git'));
    tmpDirs.push(dir);
    return dir;
}

afterEach(() => {
    for (const dir of tmpDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

function writeJson(file: string, value: unknown): void {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, `${JSON.stringify(value, null, 4)}\n`, 'utf-8');
}

function packageJson(cwd: string, deps: Record<string, string>): void {
    writeJson(path.join(cwd, 'package.json'), { devDependencies: deps });
}

function missingSettings(cwd: string): string {
    return path.join(cwd, 'missing-settings.json');
}

function fmtOf(config: ToolchainConfig): Record<string, unknown> | undefined {
    return sectionConfig(config.fmt) as Record<string, unknown> | undefined;
}

function lintOf(config: ToolchainConfig): Record<string, unknown> | undefined {
    return sectionConfig(config.lint) as Record<string, unknown> | undefined;
}

describe('normalizeToolingConfig', () => {
    it('uses an installed formatter/linter', async () => {
        const cwd = tmp();
        packageJson(cwd, { prettier: '^3', eslint: '^9' });
        const { config, warnings } = await normalizeToolingConfig(
            { fmt: true, lint: true },
            { cwd, vscodeSettingsPath: missingSettings(cwd) }
        );
        expect(fmtOf(config)?.oxc).toEqual(DEFAULT_FMT_RULES);
        expect(fmtOf(config)?.prettier).toBeUndefined();
        expect(lintOf(config)?.oxc).toEqual(DEFAULT_LINT_RULES);
        expect(lintOf(config)?.eslint).toBeUndefined();
        expect(warnings).toEqual([]);
    });

    it('maps discovered non-Oxc tools to Oxc defaults', async () => {
        const cwd = tmp();
        packageJson(cwd, { '@biomejs/biome': '^2', prettier: '^3' });
        const { config } = await normalizeToolingConfig(
            { fmt: true },
            { cwd, vscodeSettingsPath: missingSettings(cwd) }
        );
        expect(fmtOf(config)?.oxc).toEqual(DEFAULT_FMT_RULES);
        expect(fmtOf(config)?.biome).toBeUndefined();
        expect(fmtOf(config)?.prettier).toBeUndefined();
    });

    it('uses Oxc defaults for an installed Vite+ toolchain', async () => {
        const cwd = tmp();
        packageJson(cwd, { 'vite-plus': '^1' });
        const { config } = await normalizeToolingConfig(
            { fmt: true, lint: true },
            { cwd, vscodeSettingsPath: missingSettings(cwd) }
        );
        expect(fmtOf(config)?.oxc).toEqual(DEFAULT_FMT_RULES);
        expect(lintOf(config)?.oxc).toEqual(DEFAULT_LINT_RULES);
    });

    it('keeps vscode options when normalizing shorthand sections', async () => {
        const cwd = tmp();
        packageJson(cwd, { 'vite-plus': '^1' });
        const { config } = await normalizeToolingConfig(
            { fmt: { vscode: false }, lint: { vscode: true } },
            { cwd, vscodeSettingsPath: missingSettings(cwd) }
        );
        expect(fmtOf(config)?.vscode).toBe(false);
        expect(lintOf(config)?.vscode).toBe(true);
        expect(fmtOf(config)?.oxc).toEqual(DEFAULT_FMT_RULES);
    });

    it('falls back to Oxc defaults and warns when nothing is available', async () => {
        const cwd = tmp();
        const { config, warnings } = await normalizeToolingConfig(
            { fmt: true, lint: true },
            { cwd, vscodeSettingsPath: missingSettings(cwd) }
        );
        expect(fmtOf(config)?.oxc).toEqual(DEFAULT_FMT_RULES);
        expect(lintOf(config)?.oxc).toEqual(DEFAULT_LINT_RULES);
        expect(warnings).toEqual(['fmt.no-tool', 'lint.no-tool']);
    });

    it('maps a user-owned Prettier config into Oxc', async () => {
        const cwd = tmp();
        writeJson(path.join(cwd, '.prettierrc'), { singleQuote: false, printWidth: 90 });
        const { config, warnings } = await normalizeToolingConfig(
            { fmt: true },
            { cwd, vscodeSettingsPath: missingSettings(cwd) }
        );
        expect(fmtOf(config)?.oxc).toMatchObject({ singleQuote: false, printWidth: 90 });
        expect(fmtOf(config)?.prettier).toBeUndefined();
        expect(warnings).toEqual([]);
    });

    it('keeps the nearest discovered tool mapped to Oxc', async () => {
        const root = tmp();
        packageJson(root, { 'vite-plus': '^1' });
        const cwd = path.join(root, 'packages/app');
        fs.mkdirSync(cwd, { recursive: true });
        packageJson(cwd, { prettier: '^3' });
        const { config } = await normalizeToolingConfig(
            { fmt: true },
            { cwd, vscodeSettingsPath: missingSettings(cwd) }
        );
        expect(fmtOf(config)?.oxc).toEqual(DEFAULT_FMT_RULES);
        expect(fmtOf(config)?.prettier).toBeUndefined();
    });

    it('maps editor-discovered tools to Oxc', async () => {
        const cwd = tmp();
        packageJson(cwd, { 'vite-plus': '^1' });
        writeJson(path.join(cwd, '.vscode/settings.json'), {
            'editor.defaultFormatter': 'esbenp.prettier-vscode',
            'editor.codeActionsOnSave': { 'source.fixAll.eslint': 'explicit' },
        });
        const { config } = await normalizeToolingConfig(
            { fmt: true, lint: true },
            { cwd, vscodeSettingsPath: missingSettings(cwd) }
        );
        expect(fmtOf(config)?.oxc).toEqual(DEFAULT_FMT_RULES);
        expect(lintOf(config)?.oxc).toEqual(DEFAULT_LINT_RULES);
        expect(fmtOf(config)?.prettier).toBeUndefined();
        expect(lintOf(config)?.eslint).toBeUndefined();
    });

    it('maps an ancestor config into Oxc', async () => {
        const root = tmp();
        writeJson(path.join(root, '.prettierrc'), { singleQuote: true });
        const cwd = path.join(root, 'packages/app');
        fs.mkdirSync(cwd, { recursive: true });
        const { config } = await normalizeToolingConfig(
            { fmt: true },
            { cwd, vscodeSettingsPath: missingSettings(cwd) }
        );
        expect(fmtOf(config)?.oxc).toMatchObject({ singleQuote: true });
    });

    it('maps a linter config into Oxc', async () => {
        const cwd = tmp();
        writeJson(path.join(cwd, '.eslintrc.json'), { rules: { eqeqeq: 'warn' } });
        const { config } = await normalizeToolingConfig(
            { lint: true },
            { cwd, vscodeSettingsPath: missingSettings(cwd) }
        );
        expect(lintOf(config)?.oxc).toMatchObject({ rules: { eqeqeq: 'warn' } });
        expect(lintOf(config)?.eslint).toBeUndefined();
    });

    it('folds a user-owned Oxc config into the defaults', async () => {
        const cwd = tmp();
        writeJson(path.join(cwd, '.oxfmtrc.json'), { printWidth: 80 });
        const { config } = await normalizeToolingConfig(
            { fmt: true },
            { cwd, vscodeSettingsPath: missingSettings(cwd) }
        );
        expect(fmtOf(config)?.oxc).toMatchObject({ printWidth: 80 });
        expect(fmtOf(config)?.oxc).toMatchObject({
            tabWidth: DEFAULT_FMT_RULES.tabWidth,
        });
    });

    it('maps a tool from the VS Code user settings language blocks into Oxc', async () => {
        const cwd = tmp();
        const settings = path.join(cwd, 'settings.json');
        writeJson(settings, {
            '[typescript]': { 'editor.defaultFormatter': 'esbenp.prettier-vscode' },
            'editor.codeActionsOnSave': { 'source.fixAll.eslint': 'explicit' },
        });
        const { config, warnings } = await normalizeToolingConfig(
            { fmt: true, lint: true },
            { cwd, vscodeSettingsPath: settings }
        );
        expect(fmtOf(config)?.oxc).toEqual(DEFAULT_FMT_RULES);
        expect(lintOf(config)?.oxc).toEqual(DEFAULT_LINT_RULES);
        expect(warnings).toEqual([]);
    });
});

describe('discoverTooling', () => {
    it('selects an explicitly configured tool by precedence', () => {
        const cwd = tmp();
        const result = discoverTooling(
            { fmt: { prettier: true, biome: true }, lint: { eslint: true, biome: true } },
            { cwd, vscodeSettingsPath: missingSettings(cwd) }
        );
        expect(result.fmt).toEqual({ tool: 'biome', source: 'config' });
        expect(result.lint).toEqual({ tool: 'biome', source: 'config' });
    });

    it('keeps the full precedence for fmt/lint APIs', () => {
        const cwd = tmp();
        const options = { cwd, vscodeSettingsPath: missingSettings(cwd) };
        expect(
            discoverTooling(
                {
                    fmt: { dprint: true, prettier: true, biome: true, oxc: true },
                    lint: { eslint: true, biome: true, oxc: true },
                },
                options
            )
        ).toMatchObject({
            fmt: { tool: 'oxc' },
            lint: { tool: 'oxc' },
        });
        expect(
            discoverTooling(
                {
                    fmt: { dprint: true, prettier: true, biome: true },
                    lint: { eslint: true, biome: true },
                },
                options
            )
        ).toMatchObject({
            fmt: { tool: 'biome' },
            lint: { tool: 'biome' },
        });
    });

    it('discovers config files in precedence order', () => {
        const cwd = tmp();
        writeJson(path.join(cwd, '.prettierrc'), {});
        writeJson(path.join(cwd, 'biome.json'), {});
        const result = discoverTooling({}, { cwd, vscodeSettingsPath: missingSettings(cwd) });
        expect(result.fmt).toEqual({ tool: 'biome', source: 'workspace' });
    });

    it('prefers Oxc over another formatter config file', () => {
        const cwd = tmp();
        writeJson(path.join(cwd, '.oxfmtrc.json'), {});
        writeJson(path.join(cwd, 'biome.json'), {});
        const result = discoverTooling({}, { cwd, vscodeSettingsPath: missingSettings(cwd) });
        expect(result.fmt.tool).toBe('oxc');
    });

    it('falls back to Oxc when nothing is configured or installed', () => {
        const cwd = tmp();
        const result = discoverTooling({}, { cwd, vscodeSettingsPath: missingSettings(cwd) });
        expect(result.fmt).toEqual({ tool: 'oxc', source: 'default' });
        expect(result.lint).toEqual({ tool: 'oxc', source: 'default' });
    });

    it('opts out of discovery when the section is explicitly disabled', () => {
        const cwd = tmp();
        writeJson(path.join(cwd, '.prettierrc'), {});
        const result = discoverTooling(
            { fmt: false },
            { cwd, vscodeSettingsPath: missingSettings(cwd) }
        );
        expect(result.fmt).toEqual({ tool: 'oxc', source: 'default' });
    });

    it('uses the project VS Code settings before config files', () => {
        const cwd = tmp();
        writeJson(path.join(cwd, '.prettierrc'), {});
        writeJson(path.join(cwd, '.vscode/settings.json'), {
            'editor.defaultFormatter': 'oxc.oxc-vscode',
        });
        const result = discoverTooling({}, { cwd, vscodeSettingsPath: missingSettings(cwd) });
        expect(result.fmt).toEqual({ tool: 'oxc', source: 'project-settings' });
    });

    it('uses the VS Code user settings when the project has nothing', () => {
        const cwd = tmp();
        const settings = path.join(cwd, 'settings.json');
        writeJson(settings, { 'editor.defaultFormatter': 'esbenp.prettier-vscode' });
        const result = discoverTooling({}, { cwd, vscodeSettingsPath: settings });
        expect(result.fmt).toEqual({ tool: 'prettier', source: 'user-settings' });
    });
});

describe('toolingDefaultsTask', () => {
    it('replaces the config and emits the shared no-tool warnings', async () => {
        const cwd = tmp();
        const config: ToolchainConfig = { fmt: true, lint: true };
        const warnings: { message: string; id?: string }[] = [];
        const ctx: SyncContext = {
            cwd,
            projectType: 'project',
            config,
            ownConfig: config,
            tokens: {},
            log: () => {},
            warn: (message, id) => warnings.push({ message, id }),
        };
        await toolingDefaultsTask({ vscodeSettingsPath: missingSettings(cwd) }).run(ctx);
        expect(fmtOf(ctx.config)?.oxc).toEqual(DEFAULT_FMT_RULES);
        expect(lintOf(ctx.config)?.oxc).toEqual(DEFAULT_LINT_RULES);
        // The caller's object stays untouched so watch mode keeps the raw config.
        expect(fmtOf(config)?.oxc).toBeUndefined();
        expect(warnings.map(warning => warning.id)).toEqual(['fmt.no-tool', 'lint.no-tool']);
        expect(warnings[0]?.message).toContain('falling back to Oxc');
    });

    it('throws when a configured formatter has no dependency', async () => {
        const cwd = tmp();
        const ctx: SyncContext = {
            cwd,
            projectType: 'project',
            config: { fmt: { biome: true } },
            tokens: {},
            log: () => {},
            warn: () => {},
        };
        await expect(toolingDefaultsTask().run(ctx)).rejects.toThrow(/@biomejs\/biome/);
    });

    it('throws when a configured linter has no dependency', async () => {
        const cwd = tmp();
        const ctx: SyncContext = {
            cwd,
            projectType: 'project',
            config: { lint: { eslint: true } },
            tokens: {},
            log: () => {},
            warn: () => {},
        };
        await expect(toolingDefaultsTask().run(ctx)).rejects.toThrow(/eslint/);
    });

    it('accepts a configured tool whose dependency is installed', async () => {
        const cwd = tmp();
        packageJson(cwd, { '@biomejs/biome': '^2' });
        const ctx: SyncContext = {
            cwd,
            projectType: 'project',
            config: { fmt: { biome: true } },
            tokens: {},
            log: () => {},
            warn: () => {},
        };
        await expect(toolingDefaultsTask().run(ctx)).resolves.toEqual([]);
    });

    it('checks an explicit Vite+ Oxc section too', async () => {
        const cwd = tmp();
        const config: ToolchainConfig = { vite: { fmt: true } };
        const task = toolingDefaultsTask({ vscodeSettingsPath: missingSettings(cwd) });
        expect(task.enabled?.(config)).toBe(true);
        await expect(
            task.run({
                cwd,
                projectType: 'project',
                config,
                tokens: {},
                log: () => {},
                warn: () => {},
            })
        ).rejects.toThrow(/oxfmt/);
    });

    it('propagates the missing dependency through runSync', async () => {
        const cwd = tmp();
        await expect(
            runSync({
                tasks: [toolingDefaultsTask({ vscodeSettingsPath: missingSettings(cwd) })],
                cwd,
                config: { fmt: { prettier: true } },
                tokens: {},
                quiet: true,
            })
        ).rejects.toThrow(/prettier/);
    });
});
