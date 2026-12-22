/**
 * JSON Schema / untyped / plain-value normalization.
 *
 * Every non-Zod config input is normalized into a canonical Draft 2020-12
 * document with local $defs and local #/$defs/<name> references. OpenAPI 3.0
 * constructs (nullable, boolean exclusive bounds) and draft-04/07 shapes
 * (definitions, tuple items) are folded into the canonical form.
 */

import type {
    JsonSchema,
    JsonSchemaObject,
    SchemaConversionOptions,
} from '../types/json-schema.js';
import {
    detectSchemaFormat,
    inputOptionsOf,
    isOpenApiDocument,
    isRecord,
    unwrapSchemaInput,
} from './detect.js';
import { conversionError } from './errors.js';
import { graphqlToJsonSchema } from './graphql.js';
import { cloneSchemaValue, plainToJsonSchemaNode } from './json-schema-serialize.js';
import { localRefName, normalizeConfigAnnotationKeys } from './meta.js';
import type { CanonicalJsonSchema } from './types.js';

export {
    canonicalToJsonSchema,
    cloneSchemaValue,
    inlineLocalRefs,
    plainToJsonSchemaNode,
} from './json-schema-serialize.js';
interface NormalizeContext {
    defs: Record<string, JsonSchema>;
    pendingDefs: Map<string, JsonSchema>;
    options: SchemaConversionOptions;
    sourceFormat: string;
    rewritingOpenApiRefs: boolean;
}

function normalizeRef(ref: unknown, ctx: NormalizeContext, path: string): string | undefined {
    if (typeof ref !== 'string') return String(ref);
    if (ref.startsWith('#')) {
        if (/^#\/(?:\$defs|definitions)\//.test(ref)) {
            return ref.replace(/^#\/definitions\//, '#/$defs/');
        }
        if (ref.startsWith('#/components/schemas/')) {
            return ref.replace(/^#\/components\/schemas\//, '#/$defs/');
        }
        return ref;
    }
    const policy = ctx.options.externalRefs ?? 'error';
    if (policy === 'ignore') return undefined;
    if (policy === 'resolve') {
        throw conversionError(
            `External $ref "${ref}" requires async resolution; use createConfigEngineAsync/createSchemaConverterAsync with \`externalRefs: 'resolve'\` or call \`resolveSchemaRefs\` first.`,
            {
                code: 'EXTERNAL_REF_RESOLUTION_REQUIRES_ASYNC',
                path,
                keyword: '$ref',
                sourceFormat: ctx.sourceFormat,
                targetFormat: 'json-schema',
            }
        );
    }
    throw conversionError(
        `External $ref "${ref}" is not supported by default; bundle it into local $defs or use the async APIs with \`externalRefs: 'resolve'\`.`,
        {
            code: 'UNSUPPORTED_EXTERNAL_REF',
            path,
            keyword: '$ref',
            sourceFormat: ctx.sourceFormat,
            targetFormat: 'json-schema',
        }
    );
}

function hoistDefinitions(
    node: JsonSchemaObject,
    ctx: NormalizeContext,
    path: string
): Record<string, string> | undefined {
    const maps = [
        node.$defs as Record<string, JsonSchema> | undefined,
        node.definitions as Record<string, JsonSchema> | undefined,
    ];
    let renamed: Record<string, string> | undefined;
    for (const map of maps) {
        if (!isRecord(map)) continue;
        for (const [name, def] of Object.entries(map)) {
            let finalName = name;
            if (
                ctx.pendingDefs.has(finalName) ||
                Object.prototype.hasOwnProperty.call(ctx.defs, finalName)
            ) {
                const existing = Object.prototype.hasOwnProperty.call(ctx.defs, finalName)
                    ? ctx.defs[finalName]
                    : undefined;
                if (isSameDef(existing, def)) continue;
                finalName = `${path.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'Def'}_${name}`;
                let index = 1;
                while (
                    ctx.pendingDefs.has(finalName) ||
                    Object.prototype.hasOwnProperty.call(ctx.defs, finalName)
                ) {
                    finalName = `${name}_${index++}`;
                }
            }
            ctx.pendingDefs.set(finalName, def);
            if (finalName !== name) {
                renamed ??= {};
                renamed[name] = finalName;
            }
        }
    }
    return renamed;
}

function isSameDef(a: unknown, b: unknown): boolean {
    if (a === b) return true;
    try {
        return JSON.stringify(a) === JSON.stringify(b);
    } catch {
        return false;
    }
}

function rewriteRenamedRefs(node: unknown, renamed: Record<string, string>): void {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
        for (const child of node) rewriteRenamedRefs(child, renamed);
        return;
    }
    const record = node as Record<string, unknown>;
    if (typeof record.$ref === 'string') {
        const ref = record.$ref as string;
        const match = /^#\/(?:\$defs|definitions)\/(.+)$/.exec(ref);
        if (match) {
            const name = match[1]!;
            if (renamed[name]) record.$ref = `#/$defs/${renamed[name]}`;
        }
    }
    for (const child of Object.values(record)) rewriteRenamedRefs(child, renamed);
}

function normalizeNullable(node: JsonSchemaObject): void {
    if (node.nullable !== true) {
        delete node.nullable;
        return;
    }
    delete node.nullable;
    if (typeof node.type === 'string') {
        node.type = node.type === 'null' ? 'null' : [node.type, 'null'];
        if (Array.isArray(node.enum) && !node.enum.includes(null)) node.enum.push(null);
        return;
    }
    if (Array.isArray(node.type)) {
        if (!node.type.includes('null')) node.type.push('null');
        if (Array.isArray(node.enum) && !node.enum.includes(null)) node.enum.push(null);
        return;
    }
    if (Array.isArray(node.enum)) {
        if (!node.enum.includes(null)) node.enum.push(null);
        return;
    }
    if (Array.isArray(node.anyOf)) {
        node.anyOf.push({ type: 'null' });
        return;
    }
    if (Array.isArray(node.oneOf)) {
        node.oneOf.push({ type: 'null' });
        return;
    }
    const { default: defaultValue, description, title, ...rest } = node;
    const branches: JsonSchema[] = Object.keys(rest).length > 0 ? [rest as JsonSchemaObject] : [];
    branches.push({ type: 'null' });
    for (const key of Object.keys(node)) delete (node as Record<string, unknown>)[key];
    node.anyOf = branches;
    if (defaultValue !== undefined) node.default = defaultValue;
    if (description !== undefined) node.description = description;
    if (title !== undefined) node.title = title;
}

const CHILD_SCHEMA_MAP_KEYS = ['properties', 'patternProperties', 'dependentSchemas'] as const;

const CHILD_SCHEMA_KEYS = [
    'items',
    'additionalItems',
    'additionalProperties',
    'contains',
    'propertyNames',
    'not',
    'if',
    'then',
    'else',
    'contentSchema',
    'unevaluatedItems',
    'unevaluatedProperties',
] as const;

const CHILD_SCHEMA_LIST_KEYS = ['allOf', 'anyOf', 'oneOf', 'prefixItems'] as const;

const OPENAPI_ONLY_KEYS = ['discriminator', 'xml', 'externalDocs'] as const;

function normalizeNode(node: unknown, ctx: NormalizeContext, path: string): JsonSchema {
    if (typeof node === 'boolean') return node;
    if (!isRecord(node)) {
        // A bare primitive in a schema position is treated as a default value.
        return plainToJsonSchemaNode(node);
    }
    const out = cloneSchemaValue(node) as Record<string, unknown>;
    const renamed = hoistDefinitions(out as JsonSchemaObject, ctx, path);
    delete out.$defs;
    delete out.definitions;
    delete out.$schema;
    delete out.$id;
    delete out.$comment;
    delete out.jsonSchemaDialect;
    for (const key of OPENAPI_ONLY_KEYS) delete out[key];
    normalizeConfigAnnotationKeys(out);

    if (typeof out.$ref === 'string') {
        const normalizedRef = normalizeRef(out.$ref, ctx, path);
        if (normalizedRef === undefined) delete out.$ref;
        else out.$ref = normalizedRef;
    }

    // OpenAPI 3.0 nullable and draft-04 exclusive bounds.
    if ('nullable' in out) normalizeNullable(out as JsonSchemaObject);
    for (const [exclusiveKey, boundKey] of [
        ['exclusiveMinimum', 'minimum'],
        ['exclusiveMaximum', 'maximum'],
    ] as const) {
        const value = out[exclusiveKey];
        if (typeof value === 'boolean') {
            if (value && typeof out[boundKey] === 'number') {
                out[exclusiveKey] = out[boundKey];
                delete out[boundKey];
            } else {
                delete out[exclusiveKey];
            }
        }
    }

    // Draft-07 `example` -> 2020-12 `examples`.
    if (out.example !== undefined && out.examples === undefined) {
        out.examples = Array.isArray(out.example) ? out.example : [out.example];
    }
    delete out.example;

    // Untyped pseudo-types.
    if (out.type === 'any' || out.type === 'unknown') delete out.type;
    if (Array.isArray(out.type)) {
        const types = (out.type as unknown[]).filter(type => type !== 'any' && type !== 'unknown');
        if (types.length === 0) delete out.type;
        else out.type = types.length === 1 ? types[0] : types;
    }
    // `nullable` nested in an array branch may have been normalized already.
    if (out.nullable === true) normalizeNullable(out as JsonSchemaObject);
    if ('nullable' in out) delete out.nullable;

    for (const key of CHILD_SCHEMA_MAP_KEYS) {
        const map = out[key];
        if (isRecord(map)) {
            const next: Record<string, JsonSchema> = {};
            for (const [name, child] of Object.entries(map)) {
                next[name] = normalizeNode(child, ctx, `${path}.${key}.${name}`);
            }
            out[key] = next;
        }
    }
    for (const key of CHILD_SCHEMA_KEYS) {
        if (!(key in out) || out[key] === undefined) continue;
        const value = out[key];
        if (Array.isArray(value)) {
            out[key] = value.map((child, index) =>
                normalizeNode(child, ctx, `${path}.${key}[${index}]`)
            );
        } else if (key === 'items' && typeof value === 'object' && value !== null) {
            out[key] = normalizeNode(value, ctx, `${path}.items`);
        } else if (typeof value !== 'boolean') {
            out[key] = normalizeNode(value, ctx, `${path}.${key}`);
        }
    }
    for (const key of CHILD_SCHEMA_LIST_KEYS) {
        const value = out[key];
        if (Array.isArray(value)) {
            out[key] = value.map((child, index) =>
                normalizeNode(child, ctx, `${path}.${key}[${index}]`)
            );
        }
    }
    if (renamed) rewriteRenamedRefs(out, renamed);
    return out as JsonSchema;
}

function drainPendingDefs(ctx: NormalizeContext): void {
    while (ctx.pendingDefs.size > 0) {
        const entries = [...ctx.pendingDefs.entries()];
        ctx.pendingDefs.clear();
        for (const [name, def] of entries) {
            if (Object.prototype.hasOwnProperty.call(ctx.defs, name)) continue;
            ctx.defs[name] = normalizeNode(def, ctx, `$defs.${name}`);
        }
    }
}

function collectRefNames(node: unknown, out: Set<string>): void {
    if (Array.isArray(node)) {
        for (const child of node) collectRefNames(child, out);
        return;
    }
    if (!isRecord(node)) return;
    if (typeof node.$ref === 'string') {
        const name = localRefName(node.$ref);
        if (name) out.add(name);
    }
    for (const [key, value] of Object.entries(node)) {
        if (
            key === '$defs' ||
            key === 'definitions' ||
            key === 'default' ||
            key === 'examples' ||
            key === 'enum' ||
            key === 'const'
        ) {
            continue;
        }
        collectRefNames(value, out);
    }
}

/** Keep only definitions reachable from the root (and their dependencies). */
function pruneUnreferencedDefs(
    root: JsonSchema,
    defs: Record<string, JsonSchema>
): Record<string, JsonSchema> {
    const reached = new Set<string>();
    const queue: JsonSchema[] = [root];
    const seenNodes = new Set<unknown>();
    while (queue.length > 0) {
        const node = queue.shift()!;
        if (!node || typeof node === 'boolean' || seenNodes.has(node)) continue;
        seenNodes.add(node);
        const refs = new Set<string>();
        collectRefNames(node, refs);
        for (const name of refs) {
            if (reached.has(name)) continue;
            if (!Object.prototype.hasOwnProperty.call(defs, name)) continue;
            const def = defs[name];
            if (def === undefined) continue;
            reached.add(name);
            queue.push(def);
        }
    }
    const out: Record<string, JsonSchema> = {};
    for (const name of reached) {
        if (Object.prototype.hasOwnProperty.call(defs, name)) out[name] = defs[name]!;
    }
    return out;
}

/** Normalize a JSON Schema / untyped / OpenAPI Schema Object / plain value. */
export function normalizeJsonSchemaNode(
    input: unknown,
    options: SchemaConversionOptions = {}
): CanonicalJsonSchema {
    const mergedOptions = inputOptionsOf(input, options);
    const unwrapped = unwrapSchemaInput(input);
    const raw = unwrapped.value;
    const format = detectSchemaFormat(input, options);

    if (format === 'openapi-2.0') {
        throw conversionError(
            'Swagger/OpenAPI 2.0 schemas are not supported; use OpenAPI 3.0 or any later 3.x+ version.',
            {
                code: 'UNSUPPORTED_OPENAPI_VERSION',
                sourceFormat: format,
                targetFormat: 'json-schema',
            }
        );
    }

    const ctx: NormalizeContext = {
        defs: {},
        pendingDefs: new Map(),
        options: mergedOptions,
        sourceFormat: format,
        rewritingOpenApiRefs: isOpenApiDocument(raw),
    };

    if (isOpenApiDocument(raw)) {
        if (typeof raw.swagger === 'string') {
            throw conversionError(
                'Swagger/OpenAPI 2.0 schemas are not supported; use OpenAPI 3.0 or any later 3.x+ version.',
                {
                    code: 'UNSUPPORTED_OPENAPI_VERSION',
                    sourceFormat: 'openapi-2.0',
                    targetFormat: 'json-schema',
                }
            );
        }
        const schemas = raw.components?.schemas;
        if (!isRecord(schemas) || Object.keys(schemas).length === 0) {
            throw conversionError(
                'The OpenAPI document has no `components.schemas` entries to convert.',
                {
                    code: 'OPENAPI_NO_SCHEMAS',
                    sourceFormat: format,
                    targetFormat: 'json-schema',
                }
            );
        }
        const names = Object.keys(schemas);
        let selected = mergedOptions.openApi?.schema;
        if (!selected) {
            if (names.length === 1) selected = names[0]!;
            else {
                throw conversionError(
                    `The OpenAPI document declares multiple schemas (${names.join(', ')}); select one with \`openApi.schema\` or \`openApi(document, { schema })\`.`,
                    {
                        code: 'OPENAPI_SCHEMA_REQUIRED',
                        sourceFormat: format,
                        targetFormat: 'json-schema',
                    }
                );
            }
        }
        if (!selected || !Object.prototype.hasOwnProperty.call(schemas, selected)) {
            throw conversionError(
                `OpenAPI component schema "${selected}" was not found. Available schemas: ${names.join(', ')}.`,
                {
                    code: 'OPENAPI_SCHEMA_NOT_FOUND',
                    sourceFormat: format,
                    targetFormat: 'json-schema',
                }
            );
        }
        if (isRecord(raw.$defs)) {
            for (const [name, def] of Object.entries(raw.$defs)) {
                ctx.pendingDefs.set(name, def as JsonSchema);
            }
        }
        for (const [name, def] of Object.entries(schemas)) {
            ctx.pendingDefs.set(name, def);
        }
        const root = normalizeNode(schemas[selected], ctx, '$');
        drainPendingDefs(ctx);
        return { root, defs: pruneUnreferencedDefs(root, ctx.defs), format };
    }

    if (format === 'graphql') {
        if (typeof raw !== 'string') {
            throw conversionError('GraphQL schema inputs must be SDL strings.', {
                code: 'GRAPHQL_PARSE_ERROR',
                sourceFormat: format,
                targetFormat: 'json-schema',
            });
        }
        const converted = graphqlToJsonSchema(raw, mergedOptions.graphql);
        const root = normalizeNode(converted, ctx, '$');
        drainPendingDefs(ctx);
        return { root, defs: pruneUnreferencedDefs(root, ctx.defs), format };
    }

    if (format === 'plain') {
        const root = normalizeNode(plainToJsonSchemaNode(raw), ctx, '$');
        drainPendingDefs(ctx);
        return { root, defs: pruneUnreferencedDefs(root, ctx.defs), format };
    }

    if (Array.isArray(raw) && format === 'json-schema') {
        throw conversionError('A JSON Schema input must be an object or boolean, not an array.', {
            code: 'INVALID_JSON_SCHEMA',
            sourceFormat: format,
            targetFormat: 'json-schema',
        });
    }
    const root = normalizeNode(raw, ctx, '$');
    drainPendingDefs(ctx);
    return { root, defs: pruneUnreferencedDefs(root, ctx.defs), format };
}
/** Normalize any JSON Schema-like input to a canonical document. */
export function normalizeJsonSchemaInput(
    input: unknown,
    options: SchemaConversionOptions = {}
): CanonicalJsonSchema {
    return normalizeJsonSchemaNode(input, options);
}
