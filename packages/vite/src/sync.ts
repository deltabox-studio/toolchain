/**
 * The `vite` sync task: manages the root `vite.config.ts` shim.
 *
 * The whole Vite+ config lives in `dbx.config.*` under `toolchain.vite`, so the
 * only hand-authored root config is `dbx.config.*`. This task writes a fixed
 * `vite.config.ts` that calls {@link resolveVite} at runtime — the file never
 * drifts, and the config itself stays in `dbx.config.*` (`vp run`/`check`/`staged`
 * do not accept `--config`, so the file has to live at the root). The task is
 * opt-in by section presence and `vite: { config: false }` leaves a hand-written
 * `vite.config.ts` alone.
 */

import fs from 'node:fs';
import path from 'node:path';

import {
    findViteConfigFile,
    OXC_FMT_CONFIG_FILE,
    OXC_LINT_CONFIG_FILE,
    renderOxcConfig,
    resolveFmtCustomGroups,
} from '@deltabox/toolchain/core';
import {
    isOxcFmtActive,
    isOxcLintActive,
    regenerateEnabled,
    resolveFmtTools,
    resolveLintTools,
    resolveOxcFmtConfig,
    resolveOxcLintConfig,
    sectionConfig,
    sectionEnabled,
} from '@deltabox/toolchain/shared/config';
import {
    applyFmtCustomGroups,
    declaresVitePlus,
    mergeFmtDefaults,
    mergeLintDefaults,
    mergeManagedJsonConfig,
    readJsonAt,
} from '@deltabox/toolchain/shared/node';
import {
    type ManagedFile,
    type PackageJson,
    type SyncTask,
    type ToolchainConfig,
    type ToolchainOxfmtConfig,
    type ToolchainViteConfig,
} from '@deltabox/toolchain/shared/types';
import { applyReplacementsDeep, isPlainObject } from '@deltabox/toolchain/shared/utils';

/**
 * The `vite` section with the toolchain opt-out (`config`) removed. `fmt` and
 * `lint` fall back to the shared defaults when opted in with `true`, and an
 * options object is merged over those defaults.
 */
export function viteConfigObject(config: ToolchainViteConfig = {}): Record<string, unknown> {
    const {
        config: _config,
        shim: _shim,
        shimImport: _shimImport,
        enabled: _enabled,
        fmt,
        lint,
        ...vite
    } = config as Record<string, unknown>;
    const out: Record<string, unknown> = { ...vite };
    if (fmt === true) out.fmt = mergeFmtDefaults();
    else if (isPlainObject(fmt)) out.fmt = mergeFmtDefaults(fmt);
    else if (fmt !== undefined) out.fmt = fmt;
    if (lint === true) out.lint = mergeLintDefaults();
    else if (isPlainObject(lint)) out.lint = mergeLintDefaults(lint);
    else if (lint !== undefined) out.lint = lint;
    return out;
}

/**
 * The `fmt` / `lint` values Vite+ should receive. Oxc is passed only when it is
 * the active formatter/linter (the precedence winner, or the implicit default
 * for a bare `fmt: true` / `lint: true`). When another tool wins, Vite+ gets
 * `false` so `vp fmt` / `vp lint` do not silently run Oxc; it never gets a
 * non-Oxc tool's settings because Vite+ only supports Oxc.
 */
export function viteToolingConfig(config: ToolchainConfig = {}): {
    fmt?: unknown;
    lint?: unknown;
} {
    const fmt = isOxcFmtActive(config)
        ? (resolveOxcFmtConfig(config) ??
          (sectionEnabled(config.fmt) && resolveFmtTools(config).length === 0 ? true : undefined))
        : sectionEnabled(config.fmt) || sectionConfig(config.vite)?.fmt !== undefined
          ? false
          : undefined;
    const lint = isOxcLintActive(config)
        ? (resolveOxcLintConfig(config) ??
          (sectionEnabled(config.lint) && resolveLintTools(config).length === 0 ? true : undefined))
        : sectionEnabled(config.lint) || sectionConfig(config.vite)?.lint !== undefined
          ? false
          : undefined;
    return { fmt, lint };
}

/** The package a generated shim imports `defineConfig` from. */
export type ViteSpecifier = 'vite' | 'vite-plus';

const DEPENDENCY_FIELDS = [
    'dependencies',
    'devDependencies',
    'peerDependencies',
    'optionalDependencies',
] as const;

/** Whether a `package.json` declares `name` in any dependency field. */
function declares(pkg: PackageJson | undefined, name: string): boolean {
    if (!pkg) return false;
    return DEPENDENCY_FIELDS.some(field => pkg[field]?.[name] !== undefined);
}

/**
 * Detect which Vite package the project uses, so the generated shim imports
 * `defineConfig` from the one that is installed. `vite-plus` wins when both are
 * present (it is the toolchain's own runtime). Walks up to the repository root
 * so a workspace that hoists the dependency from the root still resolves.
 */
export function detectViteSpecifier(cwd: string): ViteSpecifier {
    let dir = path.resolve(cwd);
    let sawVite = false;
    for (;;) {
        const pkg = readJsonAt<PackageJson>(dir, 'package.json');
        if (declares(pkg, 'vite-plus')) return 'vite-plus';
        if (declares(pkg, 'vite')) sawVite = true;
        // Stop at the repository boundary (after checking its `package.json`).
        if (fs.existsSync(path.join(dir, '.git'))) break;
        const parent = path.dirname(dir);
        if (parent === dir) break;
        dir = parent;
    }
    return sawVite ? 'vite' : 'vite-plus';
}

/** The config type a specifier's `defineConfig` accepts. */
function shimTypeName(specifier: ViteSpecifier): string {
    return specifier === 'vite' ? 'UserConfig' : 'ViteUserConfig';
}

/** Walk up to the nearest repository boundary (`.git`), else `cwd`. */
function findRepoRoot(cwd: string): string {
    let dir = path.resolve(cwd);
    for (;;) {
        if (fs.existsSync(path.join(dir, '.git'))) return dir;
        const parent = path.dirname(dir);
        if (parent === dir) return path.resolve(cwd);
        dir = parent;
    }
}

/**
 * Resolve the `resolveVite` import specifier for a generated shim. Bare
 * specifiers are used as-is; relative/absolute ones are resolved from the repo
 * root and rewritten relative to the shim's directory.
 */
export function resolveShimImport(configured: string | undefined, cwd: string): string {
    if (!configured) return DEFAULT_RESOLVE_IMPORT;
    if (!configured.startsWith('.') && !path.isAbsolute(configured)) return configured;
    const absolute = path.resolve(findRepoRoot(cwd), configured);
    let relative = path.relative(path.resolve(cwd), absolute).replace(/\\/g, '/');
    if (!relative.startsWith('.')) relative = `./${relative}`;
    return relative;
}

/** A parsed `import ... from '...'` statement. */
interface ParsedImport {
    /** The raw statement text (may span lines). */
    raw: string;
    /** The module specifier. */
    from: string;
    /** The clause between `import` and `from` (empty for a side-effect import). */
    clause: string;
}

/** One line/statement in a config file's leading comment+import block. */
type HeaderEntry = { kind: 'text'; text: string } | { kind: 'import'; parsed: ParsedImport };

/** Split a comma-separated list at the top level (ignores commas inside `{}`). */
function splitSpecifiers(value: string): string[] {
    const out: string[] = [];
    let depth = 0;
    let start = 0;
    for (let i = 0; i < value.length; i++) {
        const ch = value[i];
        if (ch === '{' || ch === '[' || ch === '(') depth++;
        else if (ch === '}' || ch === ']' || ch === ')') depth--;
        else if (ch === ',' && depth === 0) {
            out.push(value.slice(start, i).trim());
            start = i + 1;
        }
    }
    const last = value.slice(start).trim();
    if (last) out.push(last);
    return out.filter(Boolean);
}

/** Parse `default, * as ns, { a, type B }` into its specifier parts. */
function parseImportClause(clause: string): {
    default?: string;
    namespace?: string;
    named: string[];
} {
    const result: { default?: string; namespace?: string; named: string[] } = { named: [] };
    for (const part of splitSpecifiers(clause)) {
        if (part.startsWith('{') && part.endsWith('}')) {
            result.named = splitSpecifiers(part.slice(1, -1));
        } else if (part.startsWith('*')) {
            const match = part.match(/^\*\s*as\s+([\w$]+)$/);
            if (match?.[1]) result.namespace = match[1];
        } else if (/^[\w$]+$/.test(part)) {
            result.default = part;
        }
    }
    return result;
}

/** Format specifier parts back into an import clause. */
function formatImportClause(parts: {
    default?: string;
    namespace?: string;
    named: string[];
}): string {
    const out: string[] = [];
    if (parts.default) out.push(parts.default);
    if (parts.namespace) out.push(`* as ${parts.namespace}`);
    if (parts.named.length > 0) out.push(`{ ${parts.named.join(', ')} }`);
    return out.join(', ');
}

/** Whether a line is blank or part of a comment. */
function isCommentLine(line: string): boolean {
    const trimmed = line.trim();
    return (
        trimmed === '' ||
        trimmed.startsWith('//') ||
        trimmed.startsWith('/*') ||
        trimmed.startsWith('*') ||
        trimmed.startsWith('*/')
    );
}

/**
 * Collect a config file's leading comment+import block (stopping at the first
 * code line, ie. the old `export default`). Import statements may span lines.
 */
function leadingHeader(source: string): HeaderEntry[] {
    const lines = source.replace(/^\uFEFF/, '').split(/\r?\n/);
    const entries: HeaderEntry[] = [];
    let i = 0;
    while (i < lines.length) {
        const line = lines[i] as string;
        if (isCommentLine(line)) {
            entries.push({ kind: 'text', text: line });
            i++;
            continue;
        }
        if (!line.trimStart().startsWith('import ')) break;
        let raw = line;
        while (
            !/\bfrom\s*['"][^'"]+['"]\s*;?\s*$/.test(raw.trim()) &&
            !/^import\s*['"][^'"]+['"]\s*;?\s*$/.test(raw.trim()) &&
            i + 1 < lines.length
        ) {
            i++;
            raw += `\n${lines[i]}`;
        }
        const from =
            raw.match(/\bfrom\s*['"]([^'"]+)['"]/)?.[1] ??
            raw.match(/^import\s*['"]([^'"]+)['"]/)?.[1];
        if (!from) break;
        const clause = raw.match(/^import\s+([\s\S]*?)\s+from\s*['"]/)?.[1] ?? '';
        entries.push({ kind: 'import', parsed: { raw, from, clause } });
        i++;
    }
    return entries;
}

/** The default module the runtime shim imports `resolveVite` from. */
export const DEFAULT_RESOLVE_IMPORT = '@deltabox/toolchain/vite';

/**
 * Merge the required `defineConfig` + config-type specifiers into an existing
 * `vite`/`vite-plus` import, preserving its default/namespace/other named
 * imports. Other imports and comments are kept; only the `resolveVite` specifier
 * is dropped (the shim re-adds it) so regeneration is idempotent. A
 * `defineConfig`/config-type import from the *other* Vite package is removed so
 * the regenerated shim cannot declare the same binding twice.
 */
function mergeHeader(
    entries: HeaderEntry[],
    specifier: ViteSpecifier,
    type: string,
    resolveImport: string = DEFAULT_RESOLVE_IMPORT
): string[] {
    const out: string[] = [];
    const bare = (name: string): string => name.replace(/^type\s+/, '');
    let merged = false;
    for (const entry of entries) {
        if (entry.kind === 'text') {
            out.push(entry.text);
            continue;
        }
        const { from, clause } = entry.parsed;
        const parts = parseImportClause(clause);
        const isResolveImport = from === DEFAULT_RESOLVE_IMPORT || from === resolveImport;
        const isVitePackage = from === 'vite' || from === 'vite-plus';
        let named = isResolveImport
            ? parts.named.filter(name => bare(name) !== 'resolveVite')
            : [...parts.named];
        if (isVitePackage && from !== specifier) {
            named = named.filter(
                name =>
                    bare(name) !== 'defineConfig' &&
                    bare(name) !== 'UserConfig' &&
                    bare(name) !== 'ViteUserConfig'
            );
        }
        if (from === specifier && !merged) {
            const mergedNamed = named.filter(
                name =>
                    bare(name) !== 'defineConfig' &&
                    bare(name) !== 'UserConfig' &&
                    bare(name) !== 'ViteUserConfig'
            );
            mergedNamed.unshift('defineConfig');
            mergedNamed.push(`type ${type}`);
            out.push(
                `import ${formatImportClause({ ...parts, named: mergedNamed })} from '${specifier}';`
            );
            merged = true;
            continue;
        }
        if (named.length !== parts.named.length) {
            const next = { ...parts, named };
            if (next.default || next.namespace || next.named.length > 0) {
                out.push(`import ${formatImportClause(next)} from '${from}';`);
            }
            continue;
        }
        out.push(entry.parsed.raw);
    }
    if (!merged) {
        let index = 0;
        while (index < out.length && isCommentLine(out[index] as string)) index++;
        out.splice(index, 0, `import { defineConfig, type ${type} } from '${specifier}';`);
    }
    return out;
}

/**
 * The managed `vite.config.ts`: a header, the imports and a one-line shim that
 * resolves the real config from `dbx.config.*` at load time. `defineConfig` and
 * its config type are imported from the project's Vite package (`vite` or
 * `vite-plus`), and `resolveVite` is typed accordingly.
 *
 * When `existing` is given, its leading comments and imports are preserved and
 * the `defineConfig` import is merged into them (keeping default/other named/
 * type specifiers), so regenerating the shim never drops custom imports/comments.
 */
export function renderViteConfig(
    specifier: ViteSpecifier = 'vite-plus',
    existing?: string,
    resolveImport: string = DEFAULT_RESOLVE_IMPORT
): string {
    const type = shimTypeName(specifier);
    const header = existing
        ? mergeHeader(leadingHeader(existing), specifier, type, resolveImport)
        : [];
    if (header.length > 0) {
        while (header.length > 0 && (header[header.length - 1] as string).trim() === '')
            header.pop();
        return [
            ...header,
            `import { resolveVite } from '${resolveImport}';`,
            '',
            `export default defineConfig(resolveVite<${type}>({ cwd: import.meta.dirname }));`,
            '',
        ].join('\n');
    }
    return [
        '// Generated by @deltabox/toolchain.',
        `import { defineConfig, type ${type} } from '${specifier}';`,
        `import { resolveVite } from '${resolveImport}';`,
        '',
        `export default defineConfig(resolveVite<${type}>({ cwd: import.meta.dirname }));`,
        '',
    ].join('\n');
}

/** The default managed `vite.config.ts` (imports `defineConfig` from `vite-plus`). */
export const VITE_CONFIG_SHIM = renderViteConfig('vite-plus');

/** Reject values that `JSON.stringify` would silently drop or mangle. */
function assertSerializable(value: unknown, at: string): void {
    if (value === null || value === undefined) return;
    if (typeof value === 'function') {
        throw new Error(
            `vite.shim "static" cannot serialize a function (${at}). Use ` +
                '`vite.shim: "runtime"` for dynamic configs.'
        );
    }
    if (value instanceof RegExp) {
        throw new Error(
            `vite.shim "static" cannot serialize a RegExp (${at}). Use a string ` +
                'alias or `vite.shim: "runtime"` for regex aliases.'
        );
    }
    if (typeof value === 'symbol' || typeof value === 'bigint') {
        throw new Error(
            `vite.shim "static" cannot serialize ${typeof value} (${at}). Use ` +
                '`vite.shim: "runtime"` for dynamic configs.'
        );
    }
    if (Array.isArray(value)) {
        value.forEach((item, index) => assertSerializable(item, `${at}[${index}]`));
        return;
    }
    if (typeof value === 'object') {
        if (!isPlainObject(value)) {
            throw new Error(
                `vite.shim "static" cannot serialize a non-plain object (${at}). Use ` +
                    '`vite.shim: "runtime"` for dynamic configs.'
            );
        }
        for (const [key, item] of Object.entries(value)) {
            assertSerializable(item, at ? `${at}.${key}` : key);
        }
    }
}

/**
 * Render a fully static `vite.config.ts` from the resolved `dbx.config.*`
 * object. Unlike {@link renderViteConfig} it does not import
 * `@deltabox/toolchain`, so Vite+ can load the config without a built `dist`.
 * Dynamic values (functions, regexps, class instances) are rejected.
 */
export function renderStaticViteConfig(
    specifier: ViteSpecifier,
    config: Record<string, unknown>,
    existing?: string,
    resolveImport: string = DEFAULT_RESOLVE_IMPORT
): string {
    const type = shimTypeName(specifier);
    assertSerializable(config, 'vite');
    const body = `export default defineConfig<${type}>(${JSON.stringify(config, null, 4)});`;
    const header = existing
        ? mergeHeader(leadingHeader(existing), specifier, type, resolveImport)
        : [];
    if (header.length > 0) {
        while (header.length > 0 && (header[header.length - 1] as string).trim() === '')
            header.pop();
        return [...header, '', body, ''].join('\n');
    }
    return [
        '// Generated by @deltabox/toolchain.',
        `import { defineConfig, type ${type} } from '${specifier}';`,
        '',
        body,
        '',
    ].join('\n');
}

/** The managed Oxc config files, re-exported for the sync task's consumers. */
export { OXC_FMT_CONFIG_FILE, OXC_LINT_CONFIG_FILE };

/**
 * The vite sync task: writes the `vite.config.ts` shim when the project's **own**
 * `vite` section is enabled (and `config` is not `false`), plus the root
 * `.oxfmtrc.json` / `.oxlintrc.json` files the Oxc VS Code extension reads. A
 * nested config only gets its own shim/Oxc files when it defines `vite` itself;
 * a project with no `vite` section keeps its hand-written `vite.config.*`
 * untouched even though the shared `vite` config is inherited.
 */
export function viteSyncTask(): SyncTask {
    return {
        name: 'vite',
        projectTypes: ['monorepo-root', 'monorepo-workspace', 'project'],
        enabled: config =>
            sectionEnabled(config.vite) ||
            sectionEnabled(config.fmt) ||
            sectionEnabled(config.lint),
        regenerate: config =>
            regenerateEnabled(config.vite) ||
            regenerateEnabled(config.fmt) ||
            regenerateEnabled(config.lint),
        run: async ctx => {
            const section = sectionConfig(ctx.config.vite) ?? {};
            const ownConfig = ctx.ownConfig ?? ctx.config;
            const ownViteEnabled = sectionEnabled(ownConfig.vite);
            const ownVite = ownViteEnabled ? (sectionConfig(ownConfig.vite) ?? {}) : {};
            const effective: Record<string, unknown> = { ...section };
            const { fmt, lint } = viteToolingConfig(ctx.config);
            if (fmt !== undefined) effective.fmt = fmt;
            if (lint !== undefined) effective.lint = lint;
            const resolved = viteConfigObject(effective as ToolchainViteConfig) as {
                fmt?: unknown;
                lint?: unknown;
            };
            if (isPlainObject(resolved.fmt)) {
                const customGroups = await resolveFmtCustomGroups({ cwd: ctx.cwd });
                resolved.fmt = applyFmtCustomGroups(
                    resolved.fmt as ToolchainOxfmtConfig,
                    customGroups
                );
            }
            const files: ManagedFile[] = [];

            // Plugin mode: the `dbx()` plugin lives in `vite.config.*`, which is
            // now user-owned. Return it untracked so the previous managed shim is
            // not pruned (and drop it from the manifest) without rewriting it.
            if (ctx.plugin) {
                const pluginFile = findViteConfigFile(ctx.cwd);
                if (pluginFile) {
                    files.push({
                        path: path.relative(ctx.cwd, pluginFile).replace(/\\/g, '/'),
                        content: fs.readFileSync(pluginFile, 'utf-8'),
                        track: false,
                    });
                }
            }

            const configuredPath = section.config;
            const shimPath =
                configuredPath === false
                    ? undefined
                    : typeof configuredPath === 'string' && configuredPath.trim()
                      ? configuredPath
                      : 'vite.config.ts';
            // Only a project with its own `vite` section manages a shim, and
            // never in plugin mode: the `dbx()` plugin lives in that file. An
            // inherited section must never overwrite a hand-written
            // `vite.config.*` either.
            if (ownViteEnabled && shimPath && !ctx.plugin) {
                let existing: string | undefined;
                try {
                    const target = path.isAbsolute(shimPath)
                        ? shimPath
                        : path.resolve(ctx.cwd, shimPath);
                    existing = fs.readFileSync(target, 'utf-8');
                } catch {
                    existing = undefined;
                }
                const specifier = detectViteSpecifier(ctx.cwd);
                const resolveImport = resolveShimImport(section.shimImport, ctx.cwd);
                files.push({
                    path: shimPath,
                    content:
                        section.shim === 'static'
                            ? renderStaticViteConfig(
                                  specifier,
                                  applyReplacementsDeep(resolved, ctx.tokens) as Record<
                                      string,
                                      unknown
                                  >,
                                  existing,
                                  resolveImport
                              )
                            : renderViteConfig(specifier, existing, resolveImport),
                });
            }
            // Vite+ reads `fmt`/`lint` from `vite.config.*` and disables nested
            // Oxfmt/Oxlint configs, so do not emit the standalone files there.
            const vitePlus =
                declaresVitePlus(ctx.cwd) ||
                section.fmt !== undefined ||
                section.lint !== undefined;
            const hasFmt =
                !vitePlus &&
                (sectionEnabled(ownConfig.fmt) || ownVite.fmt !== undefined) &&
                resolved.fmt !== undefined &&
                resolved.fmt !== false;
            const hasLint =
                !vitePlus &&
                (sectionEnabled(ownConfig.lint) || ownVite.lint !== undefined) &&
                resolved.lint !== undefined &&
                resolved.lint !== false;
            if (hasFmt) {
                const generated = JSON.parse(
                    renderOxcConfig('./node_modules/oxfmt/configuration_schema.json', resolved.fmt)
                ) as Record<string, unknown>;
                files.push({
                    path: OXC_FMT_CONFIG_FILE,
                    content: mergeManagedJsonConfig(ctx, OXC_FMT_CONFIG_FILE, generated),
                });
            }
            if (hasLint) {
                const generated = JSON.parse(
                    renderOxcConfig(
                        './node_modules/oxlint/configuration_schema.json',
                        resolved.lint
                    )
                ) as Record<string, unknown>;
                files.push({
                    path: OXC_LINT_CONFIG_FILE,
                    content: mergeManagedJsonConfig(ctx, OXC_LINT_CONFIG_FILE, generated),
                });
            }
            return files;
        },
    };
}
