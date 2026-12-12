/**
 * Unmanaged editor defaults for the configured formatter/linter.
 *
 * Unlike {@link vscodeSyncTask}, this task never adds `.vscode/settings.json` to
 * the manifest and never overrides existing keys: it only fills in missing
 * defaults, so consumers can freely edit/remove them. The winning tool follows
 * `FORMATTER_PRECEDENCE` / `LINTER_PRECEDENCE`.
 */

import fs from 'node:fs';
import path from 'node:path';

import { warningMessage } from '@deltabox/toolchain/shared/cli';
import {
    regenerateEnabled,
    resolveFmtTool,
    resolveFmtTools,
    resolveLintTool,
    resolveLintTools,
    sectionConfig,
    sectionEnabled,
} from '@deltabox/toolchain/shared/config';
import { insertMissingJsonc, readJsoncFile } from '@deltabox/toolchain/shared/node';
import {
    type SyncTask,
    type ToolchainConfig,
    type ToolchainVscodeSettings,
} from '@deltabox/toolchain/shared/types';
import { deepMerge, isPlainObject } from '@deltabox/toolchain/shared/utils';

const FORMATTER_EXTENSIONS: Record<string, string> = {
    oxc: 'oxc.oxc-vscode',
    biome: 'biomejs.biome',
    prettier: 'esbenp.prettier-vscode',
    dprint: 'dprint.dprint',
};

const LINTER_ACTIONS: Record<string, Record<string, string>> = {
    oxc: { 'source.fixAll.oxc': 'explicit' },
    // `quickfix.biome` is only for lightbulb quick fixes; on-save fix-all is
    // `source.fixAll.biome`, and import sorting is `source.organizeImports.biome`.
    biome: {
        'source.fixAll.biome': 'explicit',
        'source.organizeImports.biome': 'explicit',
    },
    eslint: { 'source.fixAll.eslint': 'explicit' },
};

/** Languages each formatter can handle; the per-language key is what makes
 * `Alt+Shift+F` use the dbx-selected formatter instead of the user's global one. */
const FORMATTER_LANGUAGES: Record<string, string[]> = {
    oxc: [
        'javascript',
        'javascriptreact',
        'typescript',
        'typescriptreact',
        'json',
        'jsonc',
        'json5',
        'css',
        'scss',
        'less',
        'vue',
        'svelte',
        'markdown',
        'mdx',
        'yaml',
        'graphql',
        'handlebars',
        'html',
    ],
    biome: [
        'javascript',
        'javascriptreact',
        'typescript',
        'typescriptreact',
        'json',
        'jsonc',
        'css',
        'graphql',
    ],
    prettier: [
        'javascript',
        'javascriptreact',
        'typescript',
        'typescriptreact',
        'json',
        'jsonc',
        'json5',
        'css',
        'scss',
        'less',
        'vue',
        'svelte',
        'markdown',
        'mdx',
        'yaml',
        'graphql',
        'handlebars',
        'html',
    ],
    dprint: [
        'javascript',
        'javascriptreact',
        'typescript',
        'typescriptreact',
        'json',
        'jsonc',
        'markdown',
        'toml',
    ],
};

function formatterSettings(tool: string): Record<string, unknown> {
    const extension = FORMATTER_EXTENSIONS[tool];
    if (!extension) return {};
    const languages = FORMATTER_LANGUAGES[tool] ?? FORMATTER_LANGUAGES.prettier ?? [];
    return {
        'editor.defaultFormatter': extension,
        // One project-wide save hook; the per-language blocks only pick the
        // formatter, so `editor.formatOnSave` is not duplicated everywhere.
        'editor.formatOnSave': true,
        ...(tool === 'oxc'
            ? {
                  'editor.formatOnSaveMode': 'file',
                  // Vite+ disables nested Oxfmt configs; tell the Oxc extension too.
                  'oxc.fmt.disableNestedConfig': true,
              }
            : {}),
        ...Object.fromEntries(
            languages.map(language => [
                `[${language}]`,
                {
                    'editor.defaultFormatter': extension,
                },
            ])
        ),
    };
}

/** Add only keys the target does not already have (recursing into objects). */
function addMissing(target: Record<string, unknown>, patch: Record<string, unknown>): void {
    for (const [key, value] of Object.entries(patch)) {
        const current = target[key];
        if (current === undefined) target[key] = value;
        else if (isPlainObject(current) && isPlainObject(value)) addMissing(current, value);
    }
}

/** Remove a setting by exact key or dotted path (`[typescript].editor...`). */
function removeSetting(target: Record<string, unknown>, key: string): void {
    if (Object.prototype.hasOwnProperty.call(target, key)) {
        delete target[key];
        return;
    }
    // Language keys (`[typescript]`) contain dots in their values, so try each
    // split from the right until a nested object owns the remainder.
    for (let index = key.length - 1; index > 0; index--) {
        if (key[index] !== '.') continue;
        const head = key.slice(0, index);
        const tail = key.slice(index + 1);
        const value = target[head];
        if (isPlainObject(value)) {
            removeSetting(value, tail);
            return;
        }
    }
}

/** Whether a setting path contains glob syntax. */
function hasGlob(pattern: string): boolean {
    return /[*?]/.test(pattern);
}

/**
 * Convert a setting-path glob to an anchored RegExp.
 *
 * `[` and `]` are literal (VS Code language keys use them), `*` matches within
 * one path segment, `**` matches across segments, and `?` matches one
 * non-dot character.
 */
function settingGlob(pattern: string): RegExp {
    let source = '';
    for (let index = 0; index < pattern.length; index++) {
        const char = pattern[index]!;
        if (char === '*') {
            if (pattern[index + 1] === '*') {
                source += '.*';
                index += 1;
            } else {
                source += '[^.]*';
            }
        } else if (char === '?') {
            source += '[^.]';
        } else {
            source += char.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');
        }
    }
    return new RegExp(`^${source}$`);
}

/** Remove every setting path matching a glob (a matching parent removes its children). */
function removeGlobSetting(target: Record<string, unknown>, pattern: RegExp, prefix = ''): void {
    for (const key of Object.keys(target)) {
        const full = prefix ? `${prefix}.${key}` : key;
        if (pattern.test(full)) {
            delete target[key];
            continue;
        }
        const value = target[key];
        if (isPlainObject(value)) removeGlobSetting(value, pattern, full);
    }
}

/** Keep only setting paths matching an include glob (or ancestors of a match). */
function includeGlobSetting(
    target: Record<string, unknown>,
    patterns: RegExp[],
    prefix = ''
): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(target)) {
        const full = prefix ? `${prefix}.${key}` : key;
        if (patterns.some(pattern => pattern.test(full))) {
            out[key] = value;
            continue;
        }
        if (isPlainObject(value)) {
            const nested = includeGlobSetting(value, patterns, full);
            if (Object.keys(nested).length > 0) out[key] = nested;
        }
    }
    return out;
}

/** Whether `fmt.vscode` / `lint.vscode` is enabled (`true` or an options object). */
function vscodeEnabled(value: unknown): boolean {
    return value === true || isPlainObject(value);
}

/** Remove empty objects left behind after excluding their only remaining keys. */
function pruneEmptyObjects(target: Record<string, unknown>): void {
    for (const [key, value] of Object.entries(target)) {
        if (!isPlainObject(value)) continue;
        pruneEmptyObjects(value);
        if (Object.keys(value).length === 0) delete target[key];
    }
}

/**
 * Apply the `vscode` section's overrides/inclusions/exclusions to the generated
 * defaults.
 *
 * `include` filters the generated defaults down to matching setting paths (or
 * globs); `overrides` are applied after it and always win; `exclude` removes
 * matching keys last. Patterns support `*` (one path segment), `**` (across
 * segments) and `?` (one character); brackets in language keys are literal.
 */
function applyVscodeOptions(
    patch: Record<string, unknown>,
    value: unknown
): Record<string, unknown> {
    if (!isPlainObject(value)) return patch;
    const options = value as ToolchainVscodeSettings;
    let out = patch;
    const include = (options.include ?? []).filter(pattern => pattern.length > 0);
    if (include.length > 0) {
        out = includeGlobSetting(out, include.map(settingGlob));
    }
    if (options.overrides) out = deepMerge(out, options.overrides);
    for (const key of options.exclude ?? []) {
        if (hasGlob(key)) removeGlobSetting(out, settingGlob(key));
        else removeSetting(out, key);
    }
    pruneEmptyObjects(out);
    return out;
}

/**
 * Emit centralized config warnings for tool precedence conflicts. Runs even
 * when editor defaults are off so CLI/extension users still see the notices.
 */
export function toolingConfigTask(): SyncTask {
    return {
        name: 'tooling',
        enabled: config => sectionEnabled(config.fmt) || sectionEnabled(config.lint),
        run: ctx => {
            const fmt = resolveFmtTools(ctx.config);
            const lint = resolveLintTools(ctx.config);
            if (fmt.length > 1) {
                ctx.warn(
                    warningMessage('fmt.conflict', {
                        tools: fmt.join(', '),
                        winner: fmt[0] as string,
                    }),
                    'fmt.conflict'
                );
            }
            if (lint.length > 1) {
                ctx.warn(
                    warningMessage('lint.conflict', {
                        tools: lint.join(', '),
                        winner: lint[0] as string,
                    }),
                    'lint.conflict'
                );
            }
            return [];
        },
    };
}

/** Add project-scoped VS Code defaults when `fmt.vscode` / `lint.vscode` is on. */
export function editorConfigSyncTask(): SyncTask {
    return {
        name: 'editor-config',
        projectTypes: ['monorepo-root', 'project'],
        enabled: (config: ToolchainConfig) =>
            vscodeEnabled(
                sectionEnabled(config.fmt) ? sectionConfig(config.fmt)?.vscode : undefined
            ) ||
            vscodeEnabled(
                sectionEnabled(config.lint) ? sectionConfig(config.lint)?.vscode : undefined
            ),
        regenerate: (config: ToolchainConfig) =>
            regenerateEnabled(config.fmt) || regenerateEnabled(config.lint),
        run: ctx => {
            const fmt = resolveFmtTool(ctx.config);
            const lint = resolveLintTool(ctx.config);
            const fmtVscode = sectionEnabled(ctx.config.fmt)
                ? sectionConfig(ctx.config.fmt)?.vscode
                : undefined;
            const lintVscode = sectionEnabled(ctx.config.lint)
                ? sectionConfig(ctx.config.lint)?.vscode
                : undefined;
            const patch: Record<string, unknown> = {};
            if (vscodeEnabled(fmtVscode) && fmt) {
                Object.assign(patch, applyVscodeOptions(formatterSettings(fmt), fmtVscode));
            }
            if (vscodeEnabled(lintVscode) && lint) {
                Object.assign(
                    patch,
                    applyVscodeOptions(
                        { 'editor.codeActionsOnSave': LINTER_ACTIONS[lint] ?? {} },
                        lintVscode
                    )
                );
            }
            if (Object.keys(patch).length === 0) return [];

            const file = path.join(ctx.cwd, '.vscode', 'settings.json');
            let original: string | undefined;
            let settings: Record<string, unknown> = {};
            if (fs.existsSync(file)) {
                original = fs.readFileSync(file, 'utf-8');
                const parsed = readJsoncFile(file);
                if (!isPlainObject(parsed)) {
                    ctx.warn(
                        `cannot add editor defaults: ${file} is not a JSON object.`,
                        'vscode.settings-invalid'
                    );
                    return [];
                }
                settings = parsed;
            }

            // `--check` is read-only: report nothing (the file is intentionally
            // unmanaged) and never write the generated defaults.
            if (ctx.check) return [];

            // Insert the missing keys in place so the consumer's comments and
            // layout survive; rewrite only when the patch is not purely additive.
            let next =
                original === undefined
                    ? undefined
                    : insertMissingJsonc(original, settings, patch, { ignoreExisting: true });
            if (next === undefined) {
                const before = JSON.stringify(settings);
                addMissing(settings, patch);
                if (JSON.stringify(settings) === before) return [];
                next = `${JSON.stringify(settings, null, 4)}\n`;
            }
            if (next !== original) {
                fs.mkdirSync(path.dirname(file), { recursive: true });
                fs.writeFileSync(file, next, 'utf-8');
            }
            return [];
        },
    };
}
