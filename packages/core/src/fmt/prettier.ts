/** Prettier -> Oxfmt config discovery/mapping + managed Prettier config generation. */

import fs from 'node:fs';
import path from 'node:path';

import {
    regenerateEnabled,
    sectionConfig,
    sectionEnabled,
} from '@deltabox/toolchain/shared/config';
import {
    DEFAULT_FMT_IGNORE_PATTERNS,
    DEFAULT_FMT_RULES,
    keepExistingTextFile,
    mergeManagedJsonConfig,
    readJsonFile,
} from '@deltabox/toolchain/shared/node';
import {
    type SyncTask,
    type ToolchainConfig,
    type ToolchainFmtConfig,
} from '@deltabox/toolchain/shared/types';
import { deepMerge, isPlainObject } from '@deltabox/toolchain/shared/utils';

import { isManagedFile } from '../manifest.js';

type Json = Record<string, any>;

/** The managed Prettier config/ignore file names. */
export const PRETTIER_CONFIG_FILE = '.prettierrc.json';
export const PRETTIER_IGNORE_FILE = '.prettierignore';

const PRETTIER_FILES = [
    '.prettierrc',
    '.prettierrc.json',
    '.prettierrc.jsonc',
    'prettier.config.json',
] as const;

/** Prettier option -> Oxfmt option (same name, same behaviour). */
const OPTION_MAP = [
    'printWidth',
    'tabWidth',
    'useTabs',
    'semi',
    'singleQuote',
    'jsxSingleQuote',
    'quoteProps',
    'trailingComma',
    'bracketSpacing',
    'bracketSameLine',
    'arrowParens',
    'endOfLine',
    'singleAttributePerLine',
    'htmlWhitespaceSensitivity',
    'vueIndentScriptAndStyle',
    'objectWrap',
    'proseWrap',
    'embeddedLanguageFormatting',
] as const;

/** Whether a Prettier config file/field exists (without parsing it). */
export function hasPrettierConfig(cwd: string): boolean {
    if (
        PRETTIER_FILES.some(
            name => fs.existsSync(path.join(cwd, name)) && !isManagedFile(cwd, name)
        )
    ) {
        return true;
    }
    const pkgFile = path.join(cwd, 'package.json');
    if (!fs.existsSync(pkgFile)) return false;
    const pkg = readJsonFile<Json>(pkgFile);
    return Boolean(pkg?.prettier && typeof pkg.prettier === 'object');
}

/** Locate a Prettier config (JSON files or the `prettier` package.json field). */
export function findPrettierConfig(cwd: string): { file: string; config: Json } | undefined {
    for (const name of PRETTIER_FILES) {
        const file = path.join(cwd, name);
        if (fs.existsSync(file) && !isManagedFile(cwd, name)) {
            const raw = fs.readFileSync(file, 'utf-8').replace(/^\uFEFF/, '');
            try {
                return { file, config: JSON.parse(raw) as Json };
            } catch {
                throw new Error(
                    `cannot parse ${path.basename(file)}: only JSON Prettier configs are supported.`
                );
            }
        }
    }
    const pkgFile = path.join(cwd, 'package.json');
    if (fs.existsSync(pkgFile)) {
        const pkg = readJsonFile<Json>(pkgFile);
        if (pkg?.prettier && typeof pkg.prettier === 'object') {
            return { file: pkgFile, config: pkg.prettier as Json };
        }
    }
    return undefined;
}

/** `.prettierignore` globs. */
export function readPrettierIgnore(cwd: string): string[] {
    const file = path.join(cwd, '.prettierignore');
    if (!fs.existsSync(file) || isManagedFile(cwd, PRETTIER_IGNORE_FILE)) return [];
    return fs
        .readFileSync(file, 'utf-8')
        .split('\n')
        .map(line => line.trim())
        .filter(line => line && !line.startsWith('#'));
}

/** Map a Prettier config to Oxfmt options. */
export function mapPrettierToOxfmt(prettier: Json): { oxfmt: Json; unmapped: string[] } {
    const oxfmt: Json = {};
    const unmapped: string[] = [];
    for (const key of OPTION_MAP) {
        if (key in prettier) oxfmt[key] = prettier[key];
    }
    const plugins: string[] = Array.isArray(prettier.plugins) ? prettier.plugins : [];
    for (const plugin of plugins) {
        if (plugin.includes('tailwindcss')) oxfmt.sortTailwindcss = true;
        else if (plugin.includes('packagejson')) oxfmt.sortPackageJson = true;
        else unmapped.push(`plugin: ${plugin}`);
    }
    for (const key of Object.keys(prettier)) {
        if (
            !(OPTION_MAP as readonly string[]).includes(key) &&
            key !== 'plugins' &&
            key !== 'overrides'
        )
            unmapped.push(`option: ${key}`);
        if (key === 'overrides')
            unmapped.push('option: overrides (convert to Oxfmt `overrides` manually)');
    }
    return { oxfmt, unmapped };
}

/** Read a Prettier config (and its ignore file) and map it to Oxfmt options. */
export function derivePrettierOxfmt(
    cwd: string
): { oxfmt: Json; unmapped: string[]; file: string } | undefined {
    const found = findPrettierConfig(cwd);
    if (!found) return undefined;
    const mapped = mapPrettierToOxfmt(found.config);
    const ignore = readPrettierIgnore(cwd);
    if (ignore.length) mapped.oxfmt.ignorePatterns = ignore;
    return { ...mapped, file: found.file };
}

/** Project the shared Oxfmt defaults onto Prettier options. */
export function mapOxfmtToPrettier(fmt: Json): Json {
    const prettier: Json = {};
    for (const key of OPTION_MAP) {
        if (key in fmt) prettier[key] = fmt[key];
    }
    return prettier;
}

/** Render the managed Prettier config (shared defaults + `fmt.prettier`). */
export function renderPrettierConfig(overrides: Json = {}): string {
    const config = deepMerge<Json>(mapOxfmtToPrettier(DEFAULT_FMT_RULES as Json), overrides);
    return `${JSON.stringify(config, null, 4)}\n`;
}

/** Render the managed `.prettierignore` from the shared formatter ignores. */
export function renderPrettierIgnore(): string {
    return `${DEFAULT_FMT_IGNORE_PATTERNS.join('\n')}\n`;
}

/** Whether `fmt.prettier` is opted in. */
export function prettierFmtEnabled(config: ToolchainConfig): boolean {
    const fmt = sectionEnabled(config.fmt) ? sectionConfig(config.fmt) : undefined;
    return fmt?.prettier !== undefined && fmt.prettier !== false;
}

/** Whether `fmt.prettier` should regenerate managed files. */
export function prettierFmtRegenerate(config: ToolchainConfig): boolean {
    return (
        sectionEnabled(config.fmt) &&
        regenerateEnabled(config.fmt) &&
        sectionConfig(config.fmt)?.prettier !== undefined &&
        sectionConfig(config.fmt)?.prettier !== false
    );
}

/** The prettier sync task: writes `.prettierrc.json` + `.prettierignore`. */
export function prettierSyncTask(): SyncTask {
    return {
        name: 'prettier',
        projectTypes: ['monorepo-root', 'monorepo-workspace', 'project'],
        enabled: prettierFmtEnabled,
        regenerate: prettierFmtRegenerate,
        run: ctx => {
            const fmt = sectionConfig(ctx.config.fmt) as ToolchainFmtConfig | undefined;
            const overrides = isPlainObject(fmt?.prettier) ? fmt.prettier : {};
            const generated = JSON.parse(renderPrettierConfig(overrides as Json)) as Json;
            return [
                {
                    path: PRETTIER_CONFIG_FILE,
                    content: mergeManagedJsonConfig(ctx, PRETTIER_CONFIG_FILE, generated),
                },
                {
                    path: PRETTIER_IGNORE_FILE,
                    content: keepExistingTextFile(
                        path.join(ctx.cwd, PRETTIER_IGNORE_FILE),
                        renderPrettierIgnore()
                    ),
                },
            ];
        },
    };
}
