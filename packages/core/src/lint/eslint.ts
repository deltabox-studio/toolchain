/** ESLint -> Oxlint config discovery/mapping + managed ESLint config generation. */

import fs from 'node:fs';
import path from 'node:path';

import {
    regenerateEnabled,
    sectionConfig,
    sectionEnabled,
} from '@deltabox/toolchain/shared/config';
import {
    DEFAULT_LINT_IGNORE_PATTERNS,
    DEFAULT_LINT_RULES,
    mergeManagedJsonConfig,
    readJsonFile,
} from '@deltabox/toolchain/shared/node';
import {
    type SyncTask,
    type ToolchainConfig,
    type ToolchainLintConfig,
} from '@deltabox/toolchain/shared/types';
import { deepMerge, isPlainObject } from '@deltabox/toolchain/shared/utils';

import { isManagedFile } from '../manifest.js';

type Json = Record<string, any>;

/** The managed ESLint config file name. */
export const ESLINT_CONFIG_FILE = '.eslintrc.json';

const JSON_CONFIG_FILES = ['.eslintrc.json', '.eslintrc'] as const;
const JS_CONFIG_FILES = [
    'eslint.config.js',
    'eslint.config.mjs',
    'eslint.config.cjs',
    'eslint.config.ts',
    '.eslintrc.js',
    '.eslintrc.cjs',
] as const;

/** The ESLint config in `cwd`, preferring JSON (parseable) then JS. */
export function findEslintConfig(cwd: string): { file: string; json: boolean } | undefined {
    for (const name of JSON_CONFIG_FILES) {
        const file = path.join(cwd, name);
        if (fs.existsSync(file) && !isManagedFile(cwd, name)) return { file, json: true };
    }
    for (const name of JS_CONFIG_FILES) {
        const file = path.join(cwd, name);
        if (fs.existsSync(file) && !isManagedFile(cwd, name)) return { file, json: false };
    }
    return undefined;
}

/** Normalize an ESLint severity value to an Oxlint level. */
function severity(value: unknown): 'off' | 'warn' | 'error' {
    const level = Array.isArray(value) ? value[0] : value;
    if (level === 2 || level === 'error') return 'error';
    if (level === 1 || level === 'warn') return 'warn';
    return 'off';
}

/** Map an ESLint rule name to an Oxlint rule name. */
export function mapRuleName(name: string): { name: string; mapped: boolean } {
    if (name.startsWith('@typescript-eslint/'))
        return { name: `typescript/${name.slice('@typescript-eslint/'.length)}`, mapped: true };
    // Core + import/react/unicorn/jsx-a11y/... keep their names in Oxlint.
    return { name, mapped: true };
}

/** Copy ESLint rules into an Oxlint `rules` map, collecting unmapped ones. */
export function collectRules(
    source: Json | undefined,
    rules: Json,
    unmapped: { source: string; reason: string }[]
): void {
    for (const [name, value] of Object.entries((source ?? {}) as Json)) {
        const mapped = mapRuleName(name);
        rules[mapped.name] = severity(value);
        if (!mapped.mapped) unmapped.push({ source: name, reason: 'unknown plugin prefix' });
    }
}

/** Read a JSON ESLint config and map its rules to Oxlint. */
export function deriveEslintOxlint(
    cwd: string
): { oxlint: Json; unmapped: { source: string; reason: string }[]; file: string } | undefined {
    const found = findEslintConfig(cwd);
    if (!found || !found.json) return undefined;
    const raw = readJsonFile<Json>(found.file);
    if (!raw) {
        throw new Error(
            `cannot parse ${path.basename(found.file)}: only JSON ESLint configs are supported; use --online for JS/flat configs.`
        );
    }
    const rules: Json = {};
    const unmapped: { source: string; reason: string }[] = [];
    collectRules(raw.rules, rules, unmapped);
    return {
        oxlint: { $schema: './node_modules/oxlint/configuration_schema.json', rules },
        unmapped,
        file: found.file,
    };
}

/** Map an Oxlint rule name back to ESLint's rule name. */
export function mapOxlintRuleToEslint(name: string): string {
    if (name.startsWith('typescript/')) {
        return `@typescript-eslint/${name.slice('typescript/'.length)}`;
    }
    return name;
}

/** Project the shared Oxlint defaults onto a legacy ESLint JSON config. */
export function mapOxlintToEslint(lint: Json): Json {
    const rules: Json = {};
    for (const [name, value] of Object.entries(lint.rules ?? {})) {
        rules[mapOxlintRuleToEslint(name)] = value;
    }
    return {
        root: true,
        rules,
        ignorePatterns: [...(lint.ignorePatterns ?? DEFAULT_LINT_IGNORE_PATTERNS)],
    };
}

/** Render the managed ESLint config (shared defaults + `lint.eslint`). */
export function renderEslintConfig(overrides: Json = {}): string {
    const config = deepMerge<Json>(mapOxlintToEslint(DEFAULT_LINT_RULES as Json), overrides);
    return `${JSON.stringify(config, null, 4)}\n`;
}

/** Whether `lint.eslint` is opted in. */
export function eslintLintEnabled(config: ToolchainConfig): boolean {
    const lint = sectionEnabled(config.lint) ? sectionConfig(config.lint) : undefined;
    return lint?.eslint !== undefined && lint.eslint !== false;
}

/** Whether `lint.eslint` should regenerate managed files. */
export function eslintLintRegenerate(config: ToolchainConfig): boolean {
    return (
        sectionEnabled(config.lint) &&
        regenerateEnabled(config.lint) &&
        sectionConfig(config.lint)?.eslint !== undefined &&
        sectionConfig(config.lint)?.eslint !== false
    );
}

/** The eslint sync task: writes `.eslintrc.json`. */
export function eslintSyncTask(): SyncTask {
    return {
        name: 'eslint',
        projectTypes: ['monorepo-root', 'monorepo-workspace', 'project'],
        enabled: eslintLintEnabled,
        regenerate: eslintLintRegenerate,
        run: ctx => {
            const lint = sectionConfig(ctx.config.lint) as ToolchainLintConfig | undefined;
            const overrides = isPlainObject(lint?.eslint) ? lint.eslint : {};
            const generated = JSON.parse(renderEslintConfig(overrides as Json)) as Json;
            return [
                {
                    path: ESLINT_CONFIG_FILE,
                    content: mergeManagedJsonConfig(ctx, ESLINT_CONFIG_FILE, generated),
                },
            ];
        },
    };
}
