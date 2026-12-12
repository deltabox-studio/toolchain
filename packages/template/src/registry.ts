import fs from 'node:fs';
import path from 'node:path';

import {
    registrySourceAllowed,
    sectionConfig,
    sectionEnabled,
} from '@deltabox/toolchain/shared/config';
import {
    type RegistryPolicy,
    type ToolchainConfig,
    type ToolchainTemplateSource,
} from '@deltabox/toolchain/shared/types';

import { BUILTIN_TEMPLATES } from './builtin.js';
import { loadGlobalTemplates } from './global.js';
import { loadLocalTemplates } from './local.js';
import { detectNpmRegistry, gitTemplate, loadNpmTemplates } from './online.js';
import type { Template } from './types/index.js';

/** Where `template add` records sources, relative to a project root. */
export const REGISTRY_DIR = '.dbx/toolchain';
export const REGISTRY_FILE = 'templates.json';

/** The on-disk registry of template sources. */
export interface TemplateRegistry {
    sources: ToolchainTemplateSource[];
}

/** Read `<cwd>/.dbx/toolchain/templates.json` (empty when missing/invalid). */
export function readTemplateRegistry(cwd: string): TemplateRegistry {
    const file = path.join(cwd, REGISTRY_DIR, REGISTRY_FILE);
    try {
        const raw = fs.readFileSync(file, 'utf-8').replace(/^\uFEFF/, '');
        const parsed = JSON.parse(raw) as Partial<TemplateRegistry>;
        return { sources: Array.isArray(parsed.sources) ? parsed.sources : [] };
    } catch {
        return { sources: [] };
    }
}

/** Write `<cwd>/.dbx/toolchain/templates.json`. */
export function writeTemplateRegistry(cwd: string, sources: ToolchainTemplateSource[]): void {
    const file = path.join(cwd, REGISTRY_DIR, REGISTRY_FILE);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, `${JSON.stringify({ sources }, null, 4)}\n`, 'utf-8');
}

/** Append a source to the registry, deduplicating on `type:locate`. */
export function addTemplateSource(cwd: string, source: ToolchainTemplateSource): TemplateRegistry {
    const registry = readTemplateRegistry(cwd);
    const key = (s: ToolchainTemplateSource): string => `${s.type}:${s.locate}`;
    const sources = registry.sources.filter(existing => key(existing) !== key(source));
    sources.push(source);
    writeTemplateRegistry(cwd, sources);
    return { sources };
}

/**
 * Remove a source from the registry by `type:locate` (or by id). Returns the
 * updated registry and how many sources were removed.
 */
export function removeTemplateSource(
    cwd: string,
    match: string
): { registry: TemplateRegistry; removed: number } {
    const registry = readTemplateRegistry(cwd);
    const keep = registry.sources.filter(
        source => source.id !== match && `${source.type}:${source.locate}` !== match
    );
    const removed = registry.sources.length - keep.length;
    if (removed > 0) writeTemplateRegistry(cwd, keep);
    return { registry: { sources: keep }, removed };
}

export interface LoadTemplatesOptions {
    /** Project root. */
    cwd: string;
    /** The loaded tooling config (its `templates.sources` are included). */
    config?: ToolchainConfig;
    /** Resolve online sources (`npm`/`git`). Default: false. */
    online?: boolean;
    /** Include the builtin templates (default: true). */
    builtin?: boolean;
    /** Extra sources on top of the config + registry. */
    sources?: ToolchainTemplateSource[];
}

/** Every source considered: builtin + config `templates.sources` + registry + extras. */
export function collectSources(options: LoadTemplatesOptions): ToolchainTemplateSource[] {
    const configSources =
        options.config && sectionEnabled(options.config.templates)
            ? (sectionConfig(options.config.templates)?.sources ?? [])
            : [];
    return [
        ...configSources,
        ...readTemplateRegistry(options.cwd).sources,
        ...(options.sources ?? []),
    ];
}

/** The template registry policy from `toolchain.registry.templates`. */
export function templatePolicy(config?: ToolchainConfig): RegistryPolicy | undefined {
    if (!config || !sectionEnabled(config.registry)) return undefined;
    return sectionConfig(config.registry)?.templates;
}

/** Whether a template source is allowed by the policy (local paths resolved). */
function sourceAllowed(
    source: ToolchainTemplateSource,
    cwd: string,
    policy: RegistryPolicy | undefined
): boolean {
    if (!policy) return true;
    if (source.type === 'local')
        return registrySourceAllowed(path.resolve(cwd, source.locate), policy);
    if (source.type === 'npm')
        return registrySourceAllowed(source.registry ?? detectNpmRegistry(cwd), policy);
    return registrySourceAllowed(source.locate, policy);
}

/** Fetch a remote source registry (`{ sources }`, `{ templates }` or an array). */
async function loadRemoteSources(url: string): Promise<ToolchainTemplateSource[]> {
    try {
        const response = await fetch(url, { headers: { accept: 'application/json' } });
        if (!response.ok) return [];
        const parsed = (await response.json()) as unknown;
        const list = Array.isArray(parsed)
            ? parsed
            : ((parsed as { sources?: unknown; templates?: unknown }).sources ??
              (parsed as { templates?: unknown }).templates);
        if (!Array.isArray(list)) return [];
        return list.filter(
            (item): item is ToolchainTemplateSource =>
                Boolean(item) &&
                typeof item === 'object' &&
                typeof (item as { type?: unknown }).type === 'string' &&
                typeof (item as { locate?: unknown }).locate === 'string'
        );
    } catch {
        return [];
    }
}

/**
 * Resolve every template: builtin, local directories (offline, always), and —
 * when `online` — npm create packages, git repositories and remote source
 * registries.
 */
export async function loadTemplates(options: LoadTemplatesOptions): Promise<Template[]> {
    const seen = new Set<string>();
    const out: Template[] = [];
    const add = (template: Template): void => {
        if (seen.has(template.id)) return;
        seen.add(template.id);
        out.push(template);
    };

    if (options.builtin !== false) {
        // Vite+ builtins delegate to `vp create` and are online sources, so they
        // are only listed/resolved when the caller opted in with `--online`.
        for (const template of BUILTIN_TEMPLATES) {
            if (template.online && options.online !== true) continue;
            add(template);
        }
    }

    // Global templates/sources: local search paths (default
    // `~/.dbx/toolchain/.registry/templates`) plus remote registry URLs. The
    // project's own sources are loaded first, so a local template wins on an id
    // clash.
    const policy = templatePolicy(options.config);
    const global = await loadGlobalTemplates(options.cwd, policy, {
        online: options.online === true,
    });
    const sources = [...collectSources(options), ...global.sources].filter(source =>
        sourceAllowed(source, options.cwd, policy)
    );
    for (const template of await resolveTemplateSources(sources, {
        cwd: options.cwd,
        online: options.online === true,
        policy,
    })) {
        add(template);
    }

    for (const template of global.templates) add(template);
    return out;
}

/**
 * Resolve template sources into templates. Local directories are always loaded;
 * npm, git and remote sources only when `online`. Deduplicated by template id,
 * in source order.
 */
export async function resolveTemplateSources(
    sources: ToolchainTemplateSource[],
    options: { cwd: string; online?: boolean; policy?: RegistryPolicy }
): Promise<Template[]> {
    const seen = new Set<string>();
    const out: Template[] = [];
    const add = (template: Template): void => {
        if (seen.has(template.id)) return;
        seen.add(template.id);
        out.push(template);
    };
    const queue = [...sources];
    const seenRemote = new Set<string>();

    while (queue.length > 0) {
        const source = queue.shift()!;
        switch (source.type) {
            case 'remote': {
                if (options.online && !seenRemote.has(source.locate)) {
                    seenRemote.add(source.locate);
                    const fetched = await loadRemoteSources(source.locate);
                    queue.push(
                        ...fetched.filter(candidate =>
                            sourceAllowed(candidate, options.cwd, options.policy)
                        )
                    );
                }
                break;
            }
            case 'builtin': {
                const builtin = BUILTIN_TEMPLATES.find(candidate => candidate.id === source.locate);
                // A Vite+ builtin is an online source (it runs `vp create`).
                if (builtin && (!builtin.online || options.online)) {
                    add(source.id ? { ...builtin, id: source.id } : builtin);
                }
                break;
            }
            case 'local': {
                for (const template of loadLocalTemplates(
                    path.resolve(options.cwd, source.locate),
                    source.id
                )) {
                    // A source registered with `--kind` overrides the manifest
                    // (the manifest describes the contents; the registration
                    // says how the project uses it). The registered display name
                    // likewise wins over the manifest name.
                    add({
                        ...template,
                        ...(source.name ? { name: source.name } : {}),
                        ...(source.kind ? { kind: source.kind } : {}),
                    });
                }
                break;
            }
            case 'git': {
                // Creating from a repository runs `vp create`, so it is online.
                if (options.online) add(gitTemplate(source));
                break;
            }
            case 'npm': {
                if (options.online) {
                    for (const template of await loadNpmTemplates(
                        source.locate,
                        source.registry ?? detectNpmRegistry(options.cwd)
                    ))
                        add(template);
                }
                break;
            }
            case 'vite-plus': {
                // Vite+ always runs `vp create`: only resolve it when online.
                if (!options.online) break;
                add({
                    id: source.id ?? 'vite-plus',
                    name: source.name ?? 'Vite+ app',
                    ...(source.description ? { description: source.description } : {}),
                    kind: source.kind ?? 'project',
                    source,
                    ...(source.tags ? { tags: source.tags } : {}),
                    online: true,
                });
                break;
            }
        }
    }

    return out;
}
