/** External `$ref` resolution with security guards and depth/count limits. */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { loadRemoteDocumentRaw } from './remote-fetch.js';
import { parseSchemaText } from './remote-parse.js';
import { RemoteSchemaInputError } from './remote-types.js';
import type { RemoteSchemaInputOptions } from './remote-types.js';
import type { ExternalRefContext } from './types/json-schema.js';

const DEFAULT_MAX_REF_DEPTH = 10;
const DEFAULT_MAX_REFS = 100;
const SKIP_DATA_KEYS = new Set(['default', 'examples', 'example', 'enum', 'const']);
const SCHEMA_MARKERS = [
    '$schema',
    '$ref',
    '$defs',
    'definitions',
    'type',
    'properties',
    'items',
    'allOf',
    'anyOf',
    'oneOf',
    'enum',
    'const',
];

interface ResolverState {
    options: RemoteSchemaInputOptions;
    rootDefs: Record<string, unknown>;
    names: Map<string, string>;
    used: Set<string>;
    documents: Map<string, unknown>;
    maxDepth: number;
    maxRefs: number;
    count: number;
    chain: string[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isOpenApiDocument(value: unknown): value is Record<string, unknown> {
    return (
        isRecord(value) && (typeof value.openapi === 'string' || typeof value.swagger === 'string')
    );
}

function looksLikeSchemaRoot(value: unknown): boolean {
    if (!isRecord(value)) return false;
    return SCHEMA_MARKERS.some(key => key in value);
}

function baseUrlOf(value: string | URL | undefined): URL | undefined {
    if (!value) return undefined;
    if (value instanceof URL) return value;
    const raw = String(value).trim();
    if (!raw) return undefined;
    if (/^[A-Za-z]:[\\/]/.test(raw)) return pathToFileURL(path.resolve(raw));
    if (/^[a-z][a-z0-9+.-]*:/i.test(raw)) return new URL(raw);
    return pathToFileURL(path.resolve(raw));
}

function splitRef(ref: string): { urlPart: string; fragment: string } {
    const hash = ref.indexOf('#');
    if (hash === -1) return { urlPart: ref, fragment: '' };
    return { urlPart: ref.slice(0, hash), fragment: ref.slice(hash + 1) };
}

function resolveTargetUrl(urlPart: string, baseUrl: URL | undefined, ref: string): URL {
    if (!urlPart) {
        if (!baseUrl) {
            throw new RemoteSchemaInputError(
                `Cannot resolve external $ref "${ref}" without a base URL or baseUrl option.`,
                { code: 'EXTERNAL_REF_BASE_URL_REQUIRED' }
            );
        }
        return baseUrl;
    }
    if (/^[a-z][a-z0-9+.-]*:/i.test(urlPart) || urlPart.startsWith('//')) {
        try {
            return new URL(urlPart, baseUrl);
        } catch (error) {
            throw new RemoteSchemaInputError(`Invalid external $ref URL "${ref}".`, {
                code: 'INVALID_REF_URL',
                cause: error,
            });
        }
    }
    if (!baseUrl) {
        throw new RemoteSchemaInputError(
            `Relative external $ref "${ref}" requires a base URL or baseUrl option.`,
            { code: 'EXTERNAL_REF_BASE_URL_REQUIRED' }
        );
    }
    return new URL(urlPart, baseUrl);
}

function resolveJsonPointer(document: unknown, fragment: string, ref: string): unknown {
    if (!fragment) return document;
    if (!fragment.startsWith('/')) {
        throw new RemoteSchemaInputError(
            `Unsupported $ref fragment "#${fragment}" in "${ref}"; use a JSON Pointer fragment like "#/components/schemas/Name".`,
            { code: 'UNSUPPORTED_REF_FRAGMENT' }
        );
    }
    let current: unknown = document;
    const blocked = new Set(['__proto__', 'prototype', 'constructor']);
    for (const rawSegment of fragment.slice(1).split('/')) {
        let segment: string;
        try {
            segment = decodeURIComponent(rawSegment);
        } catch {
            segment = rawSegment;
        }
        segment = segment.replace(/~1/g, '/').replace(/~0/g, '~');
        if (blocked.has(segment)) {
            throw new RemoteSchemaInputError(`External $ref "${ref}" could not be resolved.`, {
                code: 'EXTERNAL_REF_NOT_FOUND',
            });
        }
        if (Array.isArray(current)) {
            if (!/^(0|[1-9]\d*)$/.test(segment)) {
                throw new RemoteSchemaInputError(`External $ref "${ref}" could not be resolved.`, {
                    code: 'EXTERNAL_REF_NOT_FOUND',
                });
            }
            const index = Number(segment);
            if (index >= current.length) {
                throw new RemoteSchemaInputError(`External $ref "${ref}" could not be resolved.`, {
                    code: 'EXTERNAL_REF_NOT_FOUND',
                });
            }
            current = current[index];
            continue;
        }
        if (!isRecord(current) || !Object.prototype.hasOwnProperty.call(current, segment)) {
            throw new RemoteSchemaInputError(`External $ref "${ref}" could not be resolved.`, {
                code: 'EXTERNAL_REF_NOT_FOUND',
            });
        }
        current = current[segment];
    }
    return current;
}

function isWithinRoot(file: string, roots: string[]): boolean {
    return roots.some(root => {
        const relative = path.relative(root, file);
        return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
    });
}

async function loadRefDocument(
    url: URL,
    state: ResolverState
): Promise<{ document: unknown; finalUrl: URL }> {
    const key = url.href;
    if (state.documents.has(key))
        return state.documents.get(key) as {
            document: unknown;
            finalUrl: URL;
        };
    const opts = state.options;
    if (url.protocol === 'http:' || url.protocol === 'https:') {
        const loaded = await loadRemoteDocumentRaw(url.href, opts);
        let finalUrl = url;
        try {
            finalUrl = new URL(loaded.finalUrl);
        } catch {
            // Keep the requested URL if the metadata URL is not parseable.
        }
        const entry = { document: loaded.schema, finalUrl };
        state.documents.set(key, entry);
        state.documents.set(finalUrl.href, entry);
        return entry;
    }
    if (url.protocol === 'file:') {
        const allowedByOption =
            opts.allowFileRefs === true || opts.allowedProtocols?.includes('file:') === true;
        if (!allowedByOption) {
            throw new RemoteSchemaInputError(
                `External file $ref "${url.href}" is disabled by default; set \`allowFileRefs: true\` to opt in.`,
                { code: 'EXTERNAL_REF_FILE_NOT_ALLOWED', url: url.href }
            );
        }
        const filePath = fileURLToPath(url);
        const base = baseUrlOf(opts.baseUrl);
        const defaultRoots =
            base?.protocol === 'file:' ? [path.dirname(fileURLToPath(base))] : [process.cwd()];
        const roots = (opts.allowedFileRoots ?? defaultRoots).map(root => path.resolve(root));
        if (!isWithinRoot(path.resolve(filePath), roots)) {
            throw new RemoteSchemaInputError(
                `External file $ref "${filePath}" is outside the allowed file roots.`,
                { code: 'EXTERNAL_REF_FILE_OUTSIDE_ROOTS', url: url.href }
            );
        }
        const maxBytes = opts.maxBytes ?? 5 * 1024 * 1024;
        const stat = await fs.stat(filePath);
        if (stat.size > maxBytes) {
            throw new RemoteSchemaInputError(
                `External file $ref "${filePath}" is too large (${stat.size} bytes); maximum is ${maxBytes} bytes.`,
                { code: 'MAX_BYTES_EXCEEDED', url: url.href }
            );
        }
        const text = await fs.readFile(filePath, 'utf-8');
        const parsed = parseSchemaText(text, {
            ...opts,
            fileName: filePath,
            maxBytes,
        });
        const entry = { document: parsed, finalUrl: url };
        state.documents.set(key, entry);
        return entry;
    }
    throw new RemoteSchemaInputError(
        `External $ref protocol "${url.protocol}" is not allowed; only HTTP(S) (and opt-in file: refs) are supported.`,
        { code: 'DISALLOWED_PROTOCOL', url: url.href }
    );
}

function uniqueDefName(url: URL, fragment: string, used: Set<string>): string {
    const baseName = path.basename(url.pathname).replace(/\.[^.]+$/, '') || 'External';
    const tail = fragment.split('/').filter(Boolean).pop() ?? 'Schema';
    const raw = `External_${baseName}_${tail}`;
    let candidate = raw.replace(/[^A-Za-z0-9_]/g, '_');
    if (!/^[A-Za-z_]/.test(candidate)) candidate = `_${candidate}`;
    let index = 1;
    let unique = candidate;
    while (used.has(unique)) {
        unique = `${candidate}_${index++}`;
    }
    used.add(unique);
    return unique;
}

async function resolveRefsInRoot(
    root: unknown,
    baseUrl: URL | undefined,
    options: RemoteSchemaInputOptions
): Promise<unknown> {
    if (root === null || typeof root !== 'object') return root;
    const existingDefs =
        isRecord(root) && isRecord((root as Record<string, unknown>).$defs)
            ? { ...((root as Record<string, unknown>).$defs as Record<string, unknown>) }
            : {};
    const state: ResolverState = {
        options,
        rootDefs: existingDefs,
        names: new Map(),
        used: new Set(Object.keys(existingDefs)),
        documents: new Map(),
        maxDepth: options.maxRefDepth ?? DEFAULT_MAX_REF_DEPTH,
        maxRefs: options.maxRefs ?? DEFAULT_MAX_REFS,
        count: 0,
        chain: [],
    };
    const policy = options.externalRefs ?? 'resolve';

    const ensureDef = async (
        ref: string,
        currentDocUrl: URL | undefined,
        depth: number
    ): Promise<string> => {
        if (depth >= state.maxDepth) {
            throw new RemoteSchemaInputError(
                `External $ref resolution exceeded maxRefDepth (${state.maxDepth}) at "${ref}".`,
                { code: 'EXTERNAL_REF_DEPTH_EXCEEDED' }
            );
        }
        const customResolver = state.options.resolveRef;
        const context: ExternalRefContext = {
            ref,
            ...(currentDocUrl ? { baseUrl: currentDocUrl.href } : {}),
            depth,
            chain: [...state.chain],
        };
        if (customResolver) {
            const custom = await customResolver(ref, context);
            if (custom !== undefined) {
                const key = `custom:${currentDocUrl?.href ?? ''}:${ref}`;
                const existing = state.names.get(key);
                if (existing) return existing;
                state.count += 1;
                if (state.count > state.maxRefs) {
                    throw new RemoteSchemaInputError(
                        `External $ref resolution exceeded maxRefs (${state.maxRefs}).`,
                        { code: 'EXTERNAL_REF_LIMIT_EXCEEDED' }
                    );
                }
                const name = uniqueDefName(
                    currentDocUrl ?? new URL('https://local/custom'),
                    ref.split('#').pop() ?? 'Schema',
                    state.used
                );
                state.names.set(key, name);
                state.rootDefs[name] = {};
                state.chain.push(key);
                try {
                    state.rootDefs[name] = await rewrite(custom, currentDocUrl, depth + 1, false);
                } finally {
                    state.chain.pop();
                }
                return name;
            }
        }
        const { urlPart, fragment } = splitRef(ref);
        const targetUrl = resolveTargetUrl(urlPart, currentDocUrl, ref);
        const targetKey = `${targetUrl.href}#${fragment}`;
        const existing = state.names.get(targetKey);
        if (existing) return existing;
        state.count += 1;
        if (state.count > state.maxRefs) {
            throw new RemoteSchemaInputError(
                `External $ref resolution exceeded maxRefs (${state.maxRefs}).`,
                { code: 'EXTERNAL_REF_LIMIT_EXCEEDED' }
            );
        }
        const name = uniqueDefName(targetUrl, fragment, state.used);
        state.names.set(targetKey, name);
        state.rootDefs[name] = {};
        state.chain.push(targetKey);
        try {
            const loaded = await loadRefDocument(targetUrl, state);
            const target = resolveJsonPointer(loaded.document, fragment, ref);
            state.rootDefs[name] = await rewrite(target, loaded.finalUrl, depth + 1, false);
        } finally {
            state.chain.pop();
        }
        return name;
    };

    const rewrite = async (
        node: unknown,
        currentDocUrl: URL | undefined,
        depth: number,
        isRoot: boolean
    ): Promise<unknown> => {
        if (Array.isArray(node)) {
            return Promise.all(node.map(item => rewrite(item, currentDocUrl, depth, isRoot)));
        }
        if (!isRecord(node)) return node;
        const out: Record<string, unknown> = {};
        const rawRef = typeof node.$ref === 'string' ? node.$ref : undefined;
        if (rawRef !== undefined) {
            const isLocal = rawRef.startsWith('#');
            if (isLocal && isRoot) {
                out.$ref = rawRef;
            } else if (!isLocal && policy === 'ignore') {
                // Drop the external ref constraint (unconstrained schema).
            } else if (!isLocal && policy === 'error') {
                throw new RemoteSchemaInputError(
                    `External $ref "${rawRef}" encountered with externalRefs: 'error'.`,
                    { code: 'UNSUPPORTED_EXTERNAL_REF' }
                );
            } else {
                const name = await ensureDef(rawRef, currentDocUrl, depth);
                out.$ref = `#/$defs/${name}`;
            }
        }
        for (const [key, value] of Object.entries(node)) {
            if (key === '$ref' && rawRef !== undefined) continue;
            if (key === '$defs' || key === 'definitions') {
                out[key] = await rewrite(value, currentDocUrl, depth, isRoot);
                continue;
            }
            if (SKIP_DATA_KEYS.has(key)) {
                out[key] = value;
                continue;
            }
            out[key] = await rewrite(value, currentDocUrl, depth, isRoot);
        }
        return out;
    };

    let resolved: Record<string, unknown>;
    if (isOpenApiDocument(root)) {
        const doc = { ...(root as Record<string, unknown>) };
        const components = isRecord(doc.components) ? { ...doc.components } : undefined;
        if (components && isRecord(components.schemas)) {
            const schemas: Record<string, unknown> = {};
            for (const [name, schema] of Object.entries(components.schemas)) {
                schemas[name] = await rewrite(schema, baseUrl, 0, true);
            }
            components.schemas = schemas;
            doc.components = components;
        }
        resolved = doc;
    } else {
        resolved = (await rewrite(root, baseUrl, 0, true)) as Record<string, unknown>;
    }
    if (Object.keys(state.rootDefs).length > 0) {
        const existingRootDefs = isRecord(resolved.$defs) ? resolved.$defs : {};
        resolved.$defs = { ...existingRootDefs, ...state.rootDefs };
    }
    return resolved;
}

/**
 * Resolve external `$ref`s into local `$defs`/`#/$defs/...` references.
 * Uses the same remote security guards, parsing fallbacks and limits as the
 * remote schema loader, plus optional `resolveRef`, file-root and depth/count
 * guards.
 */
export async function resolveSchemaRefs(
    input: unknown,
    options: RemoteSchemaInputOptions = {}
): Promise<unknown> {
    const opts: RemoteSchemaInputOptions = {
        externalRefs: 'resolve',
        ...options,
    };
    const baseUrl = baseUrlOf(opts.baseUrl);
    if (Array.isArray(input)) {
        return Promise.all(input.map(item => resolveRootWithPossibleMap(item, baseUrl, opts)));
    }
    return resolveRootWithPossibleMap(input, baseUrl, opts);
}

async function resolveRootWithPossibleMap(
    input: unknown,
    baseUrl: URL | undefined,
    options: RemoteSchemaInputOptions
): Promise<unknown> {
    if (!isRecord(input) || isOpenApiDocument(input) || looksLikeSchemaRoot(input)) {
        return resolveRefsInRoot(input, baseUrl, options);
    }
    // Scope map / plain object: resolve each schema value independently.
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(input)) {
        if (isRecord(value) || Array.isArray(value) || typeof value === 'boolean') {
            out[key] = await resolveRefsInRoot(value, baseUrl, options);
        } else {
            out[key] = value;
        }
    }
    return out;
}
