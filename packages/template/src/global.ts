/**
 * The global (user-level) template registry.
 *
 * Templates registered with `dbx template add`/`template init --add` are also
 * stored under `~/.dbx/toolchain/.registry/templates` by default, so they are
 * available in every project (and show up in the VS Code extension). The search
 * paths are configurable from the CLI config
 * (`~/.dbx/toolchain/cli/config.json`) and the scoped VS Code setting
 * (`deltabox.registrySearchPaths`, or `deltabox.dev.registrySearchPaths` for a
 * development extension); the two are kept in sync.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { providerRegistryPaths } from '@deltabox/toolchain/core';
import {
    DEFAULT_VSCODE_SCOPE,
    registrySourceAllowed,
    vscodeExtensionSetting,
} from '@deltabox/toolchain/shared/config';
import {
    globalCliConfigFilePath,
    globalRegistryDir,
    globalToolchainDir as sharedGlobalToolchainDir,
} from '@deltabox/toolchain/shared/node';
import {
    type RegistryPolicy,
    type ToolchainTemplateSource,
} from '@deltabox/toolchain/shared/types';

import { BUILTIN_TEMPLATES } from './builtin.js';
import { loadLocalTemplates } from './local.js';
import type { Template } from './types/index.js';

/** The stable VS Code setting that lists the template search paths. */
export const VSCODE_REGISTRY_SEARCH_PATHS = vscodeExtensionSetting(
    DEFAULT_VSCODE_SCOPE,
    'registrySearchPaths'
);

/** The VS Code setting key for a scope (`deltabox.dev.registrySearchPaths`). */
export function vscodeRegistrySearchPathsKey(scope?: string): string {
    return vscodeExtensionSetting(scope, 'registrySearchPaths');
}

/** `~/.dbx/toolchain` (or the isolated directory for the running scope). */
export function globalToolchainDir(): string {
    return sharedGlobalToolchainDir();
}

/** `~/.dbx/toolchain/cli/config.json` (scoped to the running extension). */
export function cliConfigPath(scope?: string): string {
    return globalCliConfigFilePath(scope);
}

/** `<global dir>/.registry/templates` (the default global templates dir). */
export function defaultGlobalTemplatesDir(scope?: string): string {
    return path.join(globalRegistryDir(scope), 'templates');
}

/** `<global dir>/.registry/sources.json` (non-local global sources). */
export function globalSourcesPath(scope?: string): string {
    return path.join(globalRegistryDir(scope), 'sources.json');
}

/** `<global dir>/.registry/providers.json`. */
export function globalProvidersPath(scope?: string): string {
    return path.join(globalRegistryDir(scope), 'providers.json');
}

/** The default project-scoped template registry (`<cwd>/.dbx/toolchain/.registry/templates`). */
export function defaultProjectTemplatesRegistry(cwd: string): string {
    return path.join(cwd, '.dbx', 'toolchain', '.registry', 'templates');
}

/** `<cwd>/.dbx/toolchain/registries.json` (the project-scoped search paths). */
export function projectRegistriesPath(cwd: string): string {
    return path.join(cwd, '.dbx', 'toolchain', 'registries.json');
}

/** The project-scoped registry search paths. */
export function readProjectRegistries(cwd: string): {
    templates: string[];
    providers: string[];
} {
    try {
        const raw = fs.readFileSync(projectRegistriesPath(cwd), 'utf-8').replace(/^\uFEFF/, '');
        const parsed = JSON.parse(raw) as { templates?: unknown; providers?: unknown };
        return {
            templates: Array.isArray(parsed.templates)
                ? parsed.templates.map(String).filter(Boolean)
                : [],
            providers: Array.isArray(parsed.providers)
                ? parsed.providers.map(String).filter(Boolean)
                : [],
        };
    } catch {
        return { templates: [], providers: [] };
    }
}

/** Write the project-scoped registry search paths (preserving provider paths). */
export function writeProjectRegistries(cwd: string, templates: string[]): void {
    const file = projectRegistriesPath(cwd);
    const providers = readProjectRegistries(cwd).providers;
    const next = {
        ...(templates.length > 0 ? { templates } : {}),
        ...(providers.length > 0 ? { providers } : {}),
    };
    if (Object.keys(next).length === 0) {
        fs.rmSync(file, { force: true });
        return;
    }
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, `${JSON.stringify(next, null, 4)}\n`, 'utf-8');
}

/** Add a project-scoped template registry directory (or remote URL). */
export function addProjectRegistry(cwd: string, entry: string): void {
    const remote = isRemoteRegistry(entry);
    const resolved = remote ? entry : path.resolve(cwd, expandHome(entry));
    if (!remote) fs.mkdirSync(resolved, { recursive: true });
    const registries = readProjectRegistries(cwd);
    const same = (existing: string): boolean =>
        (isRemoteRegistry(existing) ? existing : path.resolve(cwd, expandHome(existing))) ===
        resolved;
    if (!registries.templates.some(same))
        writeProjectRegistries(cwd, [...registries.templates, entry]);
}

/** Remove a project-scoped template registry directory (never the implicit default). */
export function removeProjectRegistry(cwd: string, entry: string): void {
    const remote = isRemoteRegistry(entry);
    const resolved = remote ? entry : path.resolve(cwd, expandHome(entry));
    const registries = readProjectRegistries(cwd);
    writeProjectRegistries(
        cwd,
        registries.templates.filter(existing => {
            const value = isRemoteRegistry(existing)
                ? existing
                : path.resolve(cwd, expandHome(existing));
            return value !== resolved;
        })
    );
}

/** The persisted CLI config (`~/.dbx/toolchain/cli/config.json`). */
export interface GlobalCliConfig {
    /** Template search paths (directories and/or `http(s)` registry URLs). */
    registrySearchPaths?: string | string[];
    /** The VS Code user directory (its `settings.json` holds the search paths). */
    vscodeDir?: string;
}

/** Read the persisted config for a scope (default: the running/stable scope). */
export function readGlobalCliConfig(scope?: string): GlobalCliConfig {
    try {
        const raw = fs.readFileSync(cliConfigPath(scope), 'utf-8').replace(/^\uFEFF/, '');
        const parsed = JSON.parse(raw) as GlobalCliConfig;
        return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
        return {};
    }
}

/** Merge a patch into the persisted CLI config and return the result. */
export function writeGlobalCliConfig(
    patch: Partial<GlobalCliConfig>,
    scope?: string
): GlobalCliConfig {
    const next: GlobalCliConfig = { ...readGlobalCliConfig(scope), ...patch };
    for (const key of Object.keys(next) as (keyof GlobalCliConfig)[]) {
        if (next[key] === undefined) delete next[key];
    }
    const file = cliConfigPath(scope);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, `${JSON.stringify(next, null, 4)}\n`, 'utf-8');
    return next;
}

/** Expand a leading `~` to the user's home directory. */
export function expandHome(value: string): string {
    if (value === '~') return os.homedir();
    if (value.startsWith('~/') || value.startsWith('~\\'))
        return path.join(os.homedir(), value.slice(2));
    return value;
}

/** Normalize a string-or-array path setting into an array (home-expanded). */
export function normalizeSearchPaths(value: string | string[] | undefined): string[] {
    if (!value) return [];
    return (Array.isArray(value) ? value : [value])
        .map(entry => expandHome(String(entry)))
        .filter(Boolean);
}

/** Whether a search path is a remote registry URL. */
export function isRemoteRegistry(value: string): boolean {
    return /^https?:\/\//i.test(value);
}

/** The value range of a top-level JSON/JSONC key's value. */
function findJsonValue(text: string, key: string): [number, number] | undefined {
    const keyIndex = text.search(
        new RegExp(`"${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"\\s*:`)
    );
    if (keyIndex === -1) return undefined;
    const colon = text.indexOf(':', keyIndex);
    if (colon === -1) return undefined;
    let start = colon + 1;
    while (start < text.length && /\s/.test(text[start] as string)) start++;
    const open = text[start];
    if (open === '[' || open === '{') {
        const close = open === '[' ? ']' : '}';
        let depth = 0;
        for (let i = start; i < text.length; i++) {
            if (text[i] === open) depth++;
            else if (text[i] === close) {
                depth--;
                if (depth === 0) return [start, i + 1];
            }
        }
        return undefined;
    }
    if (open === '"') {
        let i = start + 1;
        while (i < text.length && text[i] !== '"') {
            if (text[i] === '\\') i++;
            i++;
        }
        return [start, i + 1];
    }
    let end = start;
    while (end < text.length && text[end] !== ',' && text[end] !== '}') end++;
    while (end > start && /\s/.test(text[end - 1] as string)) end--;
    return [start, end];
}

/** Read a JSON/JSONC file's top-level value (comments are tolerated). */
function readJsoncValue(text: string, key: string): unknown {
    const range = findJsonValue(text, key);
    if (!range) return undefined;
    try {
        return JSON.parse(text.slice(range[0], range[1]));
    } catch {
        return undefined;
    }
}

/** Set a top-level JSON/JSONC key, preserving the rest of the file (incl. comments). */
export function setJsoncValue(text: string, key: string, value: unknown): string {
    const serialized = JSON.stringify(value);
    const range = findJsonValue(text, key);
    if (range) return `${text.slice(0, range[0])}${serialized}${text.slice(range[1])}`;
    const open = text.indexOf('{');
    if (open === -1) return `{\n    "${key}": ${serialized}\n}\n`;
    return `${text.slice(0, open + 1)}\n    "${key}": ${serialized},${text.slice(open + 1)}`;
}

/** The path of the VS Code user `settings.json` for a `vscodeDir`. */
export function vscodeSettingsPath(vscodeDir: string): string {
    return path.join(expandHome(vscodeDir), 'settings.json');
}

/** Read the scoped registry search paths setting from a VS Code user dir. */
export function readVscodeSearchPaths(vscodeDir: string | undefined, scope?: string): string[] {
    if (!vscodeDir) return [];
    try {
        const text = fs.readFileSync(vscodeSettingsPath(vscodeDir), 'utf-8');
        return normalizeSearchPaths(
            readJsoncValue(text, vscodeRegistrySearchPathsKey(scope)) as string | string[]
        );
    } catch {
        return [];
    }
}

/**
 * Write the scoped registry search paths setting into a VS Code user dir.
 * Best-effort JSONC edit: other settings/comments are preserved.
 */
export function writeVscodeSearchPaths(
    vscodeDir: string | undefined,
    paths: string[],
    scope?: string
): boolean {
    if (!vscodeDir) return false;
    if (paths.length === 0) return false;
    const file = vscodeSettingsPath(vscodeDir);
    const key = vscodeRegistrySearchPathsKey(scope);
    let text = '';
    try {
        text = fs.readFileSync(file, 'utf-8');
    } catch {
        text = '{\n}\n';
    }
    // Skip a no-op write (which could re-trigger the extension's setting change).
    if (JSON.stringify(readJsoncValue(text, key)) === JSON.stringify(paths)) {
        return false;
    }
    const next = setJsoncValue(text, key, paths);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, next, 'utf-8');
    return true;
}

/** Where the resolved template search paths came from. */
export type SearchPathSource = 'cli' | 'vscode' | 'default';

export interface ResolvedSearchPaths {
    /** Project + global paths in load order (project first). */
    paths: string[];
    /** Project-scoped registries. */
    project: string[];
    /** Global registries (CLI config / VS Code setting / default). */
    global: string[];
    source: SearchPathSource;
    vscodeDir?: string;
}

/**
 * Resolve the registry search paths: project-scoped paths first (the implicit
 * `<cwd>/.dbx/toolchain/.registry/templates` plus `registries.json`), then the
 * global ones (CLI config wins, then the VS Code setting, then the default).
 */
export function resolveTemplateSearchPaths(
    cwd?: string,
    options: { vscodeScope?: string } = {}
): ResolvedSearchPaths {
    const project: string[] = [];
    if (cwd) {
        const implicit = defaultProjectTemplatesRegistry(cwd);
        if (fs.existsSync(implicit)) project.push(implicit);
        for (const entry of readProjectRegistries(cwd).templates) {
            const resolved = isRemoteRegistry(entry) ? entry : path.resolve(cwd, expandHome(entry));
            if (!project.includes(resolved)) project.push(resolved);
        }
    }

    const cli = readGlobalCliConfig(options.vscodeScope);
    const vscodeDir = cli.vscodeDir ? expandHome(cli.vscodeDir) : undefined;
    const cliPaths = normalizeSearchPaths(cli.registrySearchPaths);
    let global: string[];
    let source: SearchPathSource;
    if (cliPaths.length > 0) {
        global = cliPaths;
        source = 'cli';
    } else {
        const vscodePaths = readVscodeSearchPaths(vscodeDir, options.vscodeScope);
        if (vscodePaths.length > 0) {
            global = vscodePaths;
            source = 'vscode';
        } else {
            global = [defaultGlobalTemplatesDir(options.vscodeScope)];
            source = 'default';
        }
    }

    const paths = [...project, ...global.filter(entry => !project.includes(entry))];
    return { paths, project, global, source, ...(vscodeDir ? { vscodeDir } : {}) };
}

/** A detected registry (rendered by the CLI and the VS Code Registries view). */
export interface RegistryEntry {
    path: string;
    scope: 'project' | 'global';
    remote: boolean;
    kind: 'templates' | 'providers';
}

/** List the detected template and provider registries. */
export function listRegistries(cwd: string): {
    templates: RegistryEntry[];
    providers: RegistryEntry[];
} {
    const resolved = resolveTemplateSearchPaths(cwd);
    return {
        templates: [
            ...resolved.project.map(
                entry =>
                    ({
                        path: entry,
                        scope: 'project',
                        remote: isRemoteRegistry(entry),
                        kind: 'templates',
                    }) as const
            ),
            ...resolved.global.map(
                entry =>
                    ({
                        path: entry,
                        scope: 'global',
                        remote: isRemoteRegistry(entry),
                        kind: 'templates',
                    }) as const
            ),
        ],
        providers: providerRegistryPaths(cwd).map(entry => ({
            ...entry,
            kind: 'providers' as const,
        })),
    };
}

/** A unique variant of `id` (`foo-2`, `foo-3`, ...). */
export function uniqueTemplateId(id: string, taken: Iterable<string>): string {
    const used = new Set(taken);
    if (!used.has(id)) return id;
    let index = 2;
    while (used.has(`${id}-${index}`)) index += 1;
    return `${id}-${index}`;
}

/**
 * Every template id that already exists: builtins, global/local templates and
 * the ids declared by global sources. The project registry is added by the
 * caller when it has one.
 */
export async function existingTemplateIds(
    cwd?: string,
    options: { global?: boolean } = {}
): Promise<Set<string>> {
    const ids = new Set(BUILTIN_TEMPLATES.map(template => template.id));
    if (options.global === false) return ids;
    // Id uniqueness never needs the network.
    const global = await loadGlobalTemplates(cwd, undefined, { online: false });
    for (const template of global.templates) ids.add(template.id);
    for (const source of [...global.sources, ...readGlobalSources()]) {
        if (source.id) ids.add(source.id);
    }
    return ids;
}

/** The non-local global sources (git/npm/http) stored in the registry. */
export function readGlobalSources(): ToolchainTemplateSource[] {
    try {
        const raw = fs.readFileSync(globalSourcesPath(), 'utf-8').replace(/^\uFEFF/, '');
        const parsed = JSON.parse(raw) as
            | { sources?: ToolchainTemplateSource[] }
            | ToolchainTemplateSource[];
        const sources = Array.isArray(parsed) ? parsed : parsed.sources;
        return Array.isArray(sources) ? sources : [];
    } catch {
        return [];
    }
}

/** Add/replace a non-local source in the global sources registry. */
export function addGlobalSource(source: ToolchainTemplateSource): ToolchainTemplateSource[] {
    const key = (value: ToolchainTemplateSource): string => `${value.type}:${value.locate}`;
    const sources = readGlobalSources().filter(existing => key(existing) !== key(source));
    sources.push(source);
    const file = globalSourcesPath();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, `${JSON.stringify({ sources }, null, 4)}\n`, 'utf-8');
    return sources;
}

/**
 * Remove a template from the global registry: delete its stored directory and/or
 * drop a matching global source. Returns whether anything was removed.
 */
export function removeGlobalTemplate(id: string): boolean {
    const { global } = resolveTemplateSearchPaths();
    let removed = false;
    for (const entry of global) {
        if (isRemoteRegistry(entry)) continue;
        const dir = path.join(entry, id);
        if (fs.existsSync(path.join(dir, 'template.json'))) {
            fs.rmSync(dir, { recursive: true, force: true });
            removed = true;
        }
    }
    const sources = readGlobalSources();
    const kept = sources.filter(source => (source.id ?? source.locate) !== id);
    if (kept.length !== sources.length) {
        const file = globalSourcesPath();
        if (kept.length === 0) fs.rmSync(file, { force: true });
        else fs.writeFileSync(file, `${JSON.stringify({ sources: kept }, null, 4)}\n`, 'utf-8');
        removed = true;
    }
    return removed;
}

/** Directories never copied when a template is stored globally. */
const GLOBAL_COPY_IGNORE = new Set(['node_modules', '.git', 'dist', '.dbx', '.turbo', '.DS_Store']);

/**
 * Store a local template directory in the first writable global directory.
 * Returns the destination path (or the original when it is already global).
 */
export function addGlobalTemplate(dir: string, id?: string): string {
    const { paths } = resolveTemplateSearchPaths();
    const local = paths.filter(entry => !isRemoteRegistry(entry));
    const root = local[0] ?? defaultGlobalTemplatesDir();
    const name = (id ?? path.basename(dir)).replace(/[\\/]+/g, '-');
    const destination = path.join(root, name);
    if (path.resolve(destination) === path.resolve(dir)) return destination;
    if (fs.existsSync(path.join(destination, 'template.json'))) return destination;
    fs.mkdirSync(root, { recursive: true });
    fs.cpSync(dir, destination, {
        recursive: true,
        filter: source => !GLOBAL_COPY_IGNORE.has(path.basename(source)),
    });
    return destination;
}

export interface GlobalTemplates {
    /** Templates discovered in the local search paths. */
    templates: Template[];
    /** Sources declared by remote (`http(s)`) registries. */
    sources: ToolchainTemplateSource[];
    /** The resolved search paths. */
    paths: string[];
}

/**
 * Load the global templates: local search paths are scanned for template dirs,
 * and remote registry URLs are fetched (their `{ sources }` / array is merged).
 */
export async function loadGlobalTemplates(
    cwd?: string,
    policy?: RegistryPolicy,
    options: { online?: boolean } = {}
): Promise<GlobalTemplates> {
    const { paths: allPaths } = resolveTemplateSearchPaths(cwd);
    const paths = allPaths.filter(entry =>
        registrySourceAllowed(isRemoteRegistry(entry) ? entry : path.resolve(entry), policy)
    );
    const templates: Template[] = [];
    const sources: ToolchainTemplateSource[] = readGlobalSources().filter(source =>
        registrySourceAllowed(
            source.type === 'local' && cwd ? path.resolve(cwd, source.locate) : source.locate,
            policy
        )
    );
    for (const entry of paths) {
        if (isRemoteRegistry(entry)) {
            // Offline runs never touch a remote registry (even one configured
            // as a global search path).
            if (options.online === false) continue;
            try {
                const response = await fetch(entry);
                if (!response.ok) continue;
                const parsed = (await response.json()) as unknown;
                const list = Array.isArray(parsed)
                    ? parsed
                    : ((parsed as { sources?: unknown; templates?: unknown }).sources ??
                      (parsed as { templates?: unknown }).templates);
                if (Array.isArray(list)) {
                    for (const item of list) {
                        if (!item || typeof item !== 'object') continue;
                        if (!('type' in item) || !('locate' in item)) continue;
                        const source = item as ToolchainTemplateSource;
                        if (
                            registrySourceAllowed(
                                source.type === 'local' && cwd
                                    ? path.resolve(cwd, source.locate)
                                    : source.locate,
                                policy
                            )
                        )
                            sources.push(source);
                    }
                }
            } catch {
                // A broken/unreachable remote registry is skipped.
            }
            continue;
        }
        templates.push(...loadLocalTemplates(entry));
    }
    return { templates, sources, paths };
}
