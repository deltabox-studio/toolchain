/** Prettier -> Oxfmt config discovery and mapping used by sync + migration. */

import fs from 'node:fs';
import path from 'node:path';

import { readJsonFile } from '@deltabox/toolchain/shared/node';

type Json = Record<string, any>;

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
] as const;

/** Whether a Prettier config file/field exists (without parsing it). */
export function hasPrettierConfig(cwd: string): boolean {
    if (PRETTIER_FILES.some(name => fs.existsSync(path.join(cwd, name)))) return true;
    const pkgFile = path.join(cwd, 'package.json');
    if (!fs.existsSync(pkgFile)) return false;
    const pkg = readJsonFile<Json>(pkgFile);
    return Boolean(pkg?.prettier && typeof pkg.prettier === 'object');
}

/** Locate a Prettier config (JSON files or the `prettier` package.json field). */
export function findPrettierConfig(cwd: string): { file: string; config: Json } | undefined {
    for (const name of PRETTIER_FILES) {
        const file = path.join(cwd, name);
        if (fs.existsSync(file)) {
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
    if (!fs.existsSync(file)) return [];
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
