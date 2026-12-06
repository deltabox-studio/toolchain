/** ESLint -> Oxlint config discovery and rule mapping used by sync + migration. */

import fs from 'node:fs';
import path from 'node:path';

type Json = Record<string, any>;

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
        if (fs.existsSync(file)) return { file, json: true };
    }
    for (const name of JS_CONFIG_FILES) {
        const file = path.join(cwd, name);
        if (fs.existsSync(file)) return { file, json: false };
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
    let raw: Json;
    try {
        raw = JSON.parse(fs.readFileSync(found.file, 'utf-8').replace(/^\uFEFF/, '')) as Json;
    } catch {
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
