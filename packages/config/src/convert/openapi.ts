/** OpenAPI 3.x <-> JSON Schema conversion helpers (3.0, 3.1, 3.2+, and later versions). */

import type { ZodType } from 'zod';

import type {
    JsonSchema,
    JsonSchemaObject,
    OpenApiDocument,
    OpenApiSchemaObject,
    SchemaConversionOptions,
    ToOpenApiOptions,
} from '../types/json-schema.js';
import { isOpenApi30Version, isSupportedOpenApiVersion, parseOpenApiVersion } from './detect.js';
import { conversionError } from './errors.js';
import {
    canonicalToJsonSchema,
    cloneSchemaValue,
    inlineLocalRefs,
    normalizeJsonSchemaNode,
} from './json-schema.js';
import type { CanonicalJsonSchema } from './types.js';
import { jsonSchemaToZod, zodToCanonicalJsonSchema } from './zod.js';

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function rewriteRefs(node: unknown, replacer: (ref: string) => string): void {
    if (Array.isArray(node)) {
        for (const child of node) rewriteRefs(child, replacer);
        return;
    }
    if (!isRecord(node)) return;
    if (typeof node.$ref === 'string') node.$ref = replacer(node.$ref);
    for (const child of Object.values(node)) rewriteRefs(child, replacer);
}

function canonicalFromUnknown(
    input: unknown,
    options: SchemaConversionOptions
): CanonicalJsonSchema {
    if (typeof input === 'object' && input !== null && 'safeParse' in input) {
        return zodToCanonicalJsonSchema(input as ZodType, options);
    }
    return normalizeJsonSchemaNode(input, options);
}

const OAS30_UNSUPPORTED = new Set([
    '$dynamicRef',
    '$dynamicAnchor',
    'unevaluatedProperties',
    'unevaluatedItems',
    'dependentRequired',
    'dependentSchemas',
    'minContains',
    'maxContains',
]);

function toOpenApi30Node(
    node: JsonSchema,
    defs: Record<string, JsonSchema>,
    document: boolean
): OpenApiSchemaObject {
    void defs;
    if (typeof node === 'boolean') return node ? {} : { not: {} };
    const source = cloneSchemaValue(node) as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
        if (OAS30_UNSUPPORTED.has(key)) {
            throw conversionError(
                `JSON Schema keyword "${key}" cannot be represented in an OpenAPI 3.0 Schema Object.`,
                {
                    code: 'UNSUPPORTED_OPENAPI_30_KEYWORD',
                    keyword: key,
                    sourceFormat: 'json-schema',
                    targetFormat: 'openapi-3.0',
                }
            );
        }
    }

    if (typeof source.$ref === 'string') {
        const ref = source.$ref.replace(
            /^#\/(?:\$defs|definitions)\//,
            document ? '#/components/schemas/' : '#/definitions/'
        );
        out.$ref = ref;
    }

    for (const [key, value] of Object.entries(source)) {
        if (
            key === '$schema' ||
            key === '$id' ||
            key === '$defs' ||
            key === 'definitions' ||
            key === '$ref'
        )
            continue;
        if (key === 'type' && Array.isArray(value)) {
            const types = value.filter((item): item is string => typeof item === 'string');
            const nullable = types.includes('null');
            const nonNull = types.filter(item => item !== 'null');
            if (nullable) out.nullable = true;
            if (nonNull.length === 1) out.type = nonNull[0];
            else if (nonNull.length > 1) {
                out.anyOf = nonNull.map(type =>
                    toOpenApi30Node(
                        { ...(source as JsonSchemaObject), type } as JsonSchema,
                        defs,
                        document
                    )
                );
                // Avoid duplicating the union branches below.
                continue;
            } else if (nonNull.length === 0) {
                out.enum = [null];
            }
            continue;
        }
        if (key === 'const') {
            out.enum = [value];
            continue;
        }
        if (key === 'examples') {
            if (Array.isArray(value) && value.length > 0 && out.example === undefined)
                out.example = value[0];
            continue;
        }
        if (key === 'prefixItems' && Array.isArray(value)) {
            out.items = {
                anyOf: (value as JsonSchema[]).map(item => toOpenApi30Node(item, defs, document)),
            };
            if (Array.isArray(source.items) && source.items.length === 0) out.items = false;
            continue;
        }
        if (key === 'exclusiveMinimum' && typeof value === 'number') {
            out.minimum = value;
            out.exclusiveMinimum = true;
            continue;
        }
        if (key === 'exclusiveMaximum' && typeof value === 'number') {
            out.maximum = value;
            out.exclusiveMaximum = true;
            continue;
        }
        if (key === 'minimum' || key === 'maximum') {
            if (typeof source.exclusiveMinimum === 'number' && key === 'minimum') continue;
            if (typeof source.exclusiveMaximum === 'number' && key === 'maximum') continue;
            out[key] = value;
            continue;
        }
        if (key === 'nullable') continue;
        if (['properties', 'patternProperties'].includes(key) && isRecord(value)) {
            out[key] = Object.fromEntries(
                Object.entries(value).map(([name, child]) => [
                    name,
                    toOpenApi30Node(child as JsonSchema, defs, document),
                ])
            );
            continue;
        }
        if (
            [
                'items',
                'additionalProperties',
                'additionalItems',
                'contains',
                'propertyNames',
                'not',
                'if',
                'then',
                'else',
            ].includes(key)
        ) {
            if (Array.isArray(value))
                out[key] = value.map(child => toOpenApi30Node(child as JsonSchema, defs, document));
            else if (typeof value === 'boolean') out[key] = value;
            else if (isRecord(value))
                out[key] = toOpenApi30Node(value as JsonSchema, defs, document);
            else out[key] = value;
            continue;
        }
        if (['allOf', 'anyOf', 'oneOf'].includes(key) && Array.isArray(value)) {
            out[key] = value.map(child => toOpenApi30Node(child as JsonSchema, defs, document));
            continue;
        }
        out[key] = value;
    }
    return out as OpenApiSchemaObject;
}

function openApiDocumentVersion(version: string): string {
    const trimmed = version.trim();
    if (trimmed === '3.0') return '3.0.3';
    if (trimmed === '3.1') return '3.1.0';
    if (/^\d+\.\d+$/.test(trimmed)) return `${trimmed}.0`;
    return trimmed;
}

function openApiDocumentShell(
    version: string,
    schemas: Record<string, OpenApiSchemaObject>,
    options: ToOpenApiOptions
): OpenApiDocument {
    return {
        openapi: openApiDocumentVersion(version),
        info: options.info ?? {
            title: options.name ?? 'Config',
            version: '1.0.0',
        },
        paths: options.paths ?? {},
        components: { schemas },
    };
}

function toOpenApiFromCanonical(
    canonical: CanonicalJsonSchema,
    options: ToOpenApiOptions
): OpenApiSchemaObject | OpenApiDocument {
    const version = options.version ?? '3.1';
    if (!isSupportedOpenApiVersion(version)) {
        const parsed = parseOpenApiVersion(version);
        throw conversionError(
            `OpenAPI ${version} is not supported; use OpenAPI 3.0 or any later 3.x+ version (3.1, 3.2, ...).`,
            {
                code: 'UNSUPPORTED_OPENAPI_VERSION',
                sourceFormat: canonical.format,
                targetFormat: `openapi-${parsed ? `${parsed.major}.${parsed.minor}` : version}`,
            }
        );
    }
    const document = options.document === true;
    const defs = cloneSchemaValue(canonical.defs);
    let root: JsonSchema = cloneSchemaValue(canonical.root);
    if (options.bundle === true) root = inlineLocalRefs(root, defs);

    if (!isOpenApi30Version(version)) {
        const node = root as JsonSchemaObject;
        if (!document) {
            const out: Record<string, unknown> = { ...node };
            delete out.$schema;
            if (Object.keys(defs).length > 0 && options.bundle !== true) {
                out.$defs = defs;
            }
            return out as OpenApiSchemaObject;
        }
        const name = options.name ?? 'Config';
        const schemas: Record<string, OpenApiSchemaObject> = {};
        for (const [defName, def] of Object.entries(defs)) {
            schemas[defName] = cloneSchemaValue(def) as OpenApiSchemaObject;
        }
        schemas[name] = cloneSchemaValue(root) as OpenApiSchemaObject;
        for (const schema of Object.values(schemas)) {
            rewriteRefs(schema, ref =>
                ref.replace(/^#\/(?:\$defs|definitions)\//, '#/components/schemas/')
            );
        }
        return openApiDocumentShell(version, schemas, options);
    }

    if (document) {
        const name = options.name ?? 'Config';
        const schemas: Record<string, OpenApiSchemaObject> = {};
        for (const [defName, def] of Object.entries(defs)) {
            schemas[defName] = toOpenApi30Node(def, defs, true);
        }
        schemas[name] = toOpenApi30Node(root, defs, true);
        return openApiDocumentShell('3.0', schemas, options);
    }

    const out = toOpenApi30Node(root, defs, false);
    if (Object.keys(defs).length > 0 && options.bundle !== true) {
        (out as Record<string, unknown>).definitions = Object.fromEntries(
            Object.entries(defs).map(([name, def]) => [name, toOpenApi30Node(def, defs, false)])
        );
    }
    return out;
}

/**
 * Convert an OpenAPI 3.x+ document or Schema Object (or JSON Schema/Zod)
 * into a standalone JSON Schema Draft 2020-12 document.
 */
export function openApiToJsonSchema(
    input: unknown,
    options: SchemaConversionOptions & { document?: boolean } = {}
): JsonSchemaObject {
    const canonical = canonicalFromUnknown(input, options);
    return canonicalToJsonSchema(canonical, {
        ...options,
        document: options.document !== false,
    });
}

/** Convert a JSON Schema, Zod or untyped schema into an OpenAPI 3.x Schema Object or document. */
export function jsonSchemaToOpenApi(
    input: unknown,
    options: ToOpenApiOptions = {}
): OpenApiSchemaObject | OpenApiDocument {
    const canonical = canonicalFromUnknown(input, options);
    return toOpenApiFromCanonical(canonical, options);
}

/** Convert any supported schema into an OpenAPI 3.1 Schema Object/document. */
export function zodToOpenApi(
    schema: ZodType,
    options: ToOpenApiOptions = {}
): OpenApiSchemaObject | OpenApiDocument {
    return jsonSchemaToOpenApi(schema, { version: '3.1', ...options });
}

/** Convert an OpenAPI 3.x+ input into a Zod schema with named local refs. */
export function openApiToZod(input: unknown, options: SchemaConversionOptions = {}): ZodType {
    return jsonSchemaToZod(input, options);
}

/** Convert between OpenAPI versions or normalize an OpenAPI input. */
export function convertOpenApi(
    input: unknown,
    options: ToOpenApiOptions = {}
): OpenApiSchemaObject | OpenApiDocument {
    return jsonSchemaToOpenApi(input, options);
}
