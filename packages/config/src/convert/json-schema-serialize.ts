/** JSON Schema serialization, plain-value conversion and local ref helpers. */

import type {
    JsonSchema,
    JsonSchemaObject,
    SchemaConversionOptions,
} from '../types/json-schema.js';
import { isRecord } from './detect.js';
import { localRefName } from './meta.js';
import type { CanonicalJsonSchema } from './types.js';

/** Deep-clone a JSON-ish value while preserving functions (CLI parsers). */
export function cloneSchemaValue<T>(value: T, seen = new Map<unknown, unknown>()): T {
    if (value === null || typeof value !== 'object') return value;
    if (seen.has(value)) return seen.get(value) as T;
    if (Array.isArray(value)) {
        const out: unknown[] = [];
        seen.set(value, out);
        for (const item of value) out.push(cloneSchemaValue(item, seen));
        return out as T;
    }
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) return value;
    const out: Record<string, unknown> = {};
    seen.set(value, out);
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
        out[key] = cloneSchemaValue(child, seen);
    }
    return out as T;
}

function typeOfPlainValue(value: unknown): string | undefined {
    if (value === null) return 'null';
    if (Array.isArray(value)) return 'array';
    const type = typeof value;
    if (type === 'string' || type === 'number' || type === 'boolean') return type;
    if (type === 'bigint') return 'integer';
    return undefined;
}

/** Convert a plain config value/default into a JSON Schema node. */
export function plainToJsonSchemaNode(value: unknown): JsonSchemaObject {
    if (value === null) return { type: 'null', default: null };
    if (Array.isArray(value)) {
        const nodes = value.map(item => plainToJsonSchemaNode(item));
        const itemTypes = new Set(nodes.map(node => JSON.stringify(node.type)).filter(Boolean));
        const node: JsonSchemaObject = { type: 'array', default: value };
        if (nodes.length > 0) {
            if (itemTypes.size === 1 && nodes.every(item => item.type === nodes[0]!.type)) {
                node.items = { type: nodes[0]!.type as JsonSchemaObject['type'] };
            } else {
                node.items = {
                    anyOf: nodes.map(item => ({ ...item, default: undefined })),
                } as JsonSchema;
            }
        } else {
            node.items = {};
        }
        return node;
    }
    if (isRecord(value)) {
        const properties: Record<string, JsonSchema> = {};
        for (const [key, child] of Object.entries(value)) {
            properties[key] = plainToJsonSchemaNode(child);
        }
        return { type: 'object', properties };
    }
    const type = typeOfPlainValue(value);
    return {
        ...(type ? { type: type as JsonSchemaObject['type'] } : {}),
        ...(value !== undefined ? { default: value } : {}),
    };
}

export function stripUndefinedNode(node: unknown): unknown {
    if (Array.isArray(node)) return node.map(stripUndefinedNode);
    if (!isRecord(node)) return node;
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(node)) {
        if (value === undefined) continue;
        out[key] = stripUndefinedNode(value);
    }
    return out;
}

/** Inline local `$ref`/`$defs` references into a self-contained node. */
export function inlineLocalRefs(
    node: JsonSchema,
    defs: Record<string, JsonSchema>,
    seen: Set<string> = new Set()
): JsonSchema {
    if (typeof node === 'boolean') return node;
    const record = node as JsonSchemaObject;
    if (typeof record.$ref === 'string') {
        const match = /^#\/(?:\$defs|definitions)\/(.+)$/.exec(record.$ref);
        if (match) {
            const name = localRefName(record.$ref) ?? match[1]!;
            const target = Object.prototype.hasOwnProperty.call(defs, name)
                ? defs[name]
                : undefined;
            if (target !== undefined && !seen.has(name)) {
                const { $ref: _ref, ...rest } = record;
                const inlined = inlineLocalRefs(target, defs, new Set([...seen, name]));
                if (typeof inlined === 'boolean') return inlined;
                return { ...inlined, ...rest } as JsonSchemaObject;
            }
            if (target === undefined || seen.has(name)) {
                const { $ref: _ref, ...rest } = record;
                return rest as JsonSchemaObject;
            }
        }
    }
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(record)) {
        if (key === '$schema' || key === '$defs' || key === 'definitions') continue;
        if (key === 'properties' || key === 'patternProperties' || key === 'dependentSchemas') {
            if (isRecord(value)) {
                out[key] = Object.fromEntries(
                    Object.entries(value).map(([name, child]) => [
                        name,
                        inlineLocalRefs(child as JsonSchema, defs, seen),
                    ])
                );
            } else out[key] = value;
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
            if (Array.isArray(value)) {
                out[key] = value.map(child => inlineLocalRefs(child as JsonSchema, defs, seen));
            } else if (typeof value !== 'boolean' && isRecord(value)) {
                out[key] = inlineLocalRefs(value as JsonSchema, defs, seen);
            } else out[key] = value;
            continue;
        }
        if (['allOf', 'anyOf', 'oneOf', 'prefixItems'].includes(key) && Array.isArray(value)) {
            out[key] = value.map(child => inlineLocalRefs(child as JsonSchema, defs, seen));
            continue;
        }
        out[key] = value;
    }
    return out as JsonSchemaObject;
}

function toDraft07(node: unknown): unknown {
    if (Array.isArray(node)) return node.map(toDraft07);
    if (!isRecord(node)) return node;
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(node)) {
        if (key === '$defs') {
            out.definitions = Object.fromEntries(
                Object.entries(value as Record<string, unknown>).map(([name, child]) => [
                    name,
                    toDraft07(child),
                ])
            );
            continue;
        }
        if (key === '$ref' && typeof value === 'string') {
            out.$ref = value.replace(/^#\/\$defs\//, '#/definitions/');
            continue;
        }
        if (key === 'prefixItems' && Array.isArray(value)) {
            out.items = value.map(toDraft07);
            if (out.additionalItems === undefined) out.additionalItems = true;
            continue;
        }
        if (key === 'properties' || key === 'patternProperties' || key === 'definitions') {
            out[key] = isRecord(value)
                ? Object.fromEntries(
                      Object.entries(value).map(([name, child]) => [name, toDraft07(child)])
                  )
                : value;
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
            if (Array.isArray(value)) out[key] = value.map(toDraft07);
            else if (isRecord(value)) out[key] = toDraft07(value);
            else out[key] = value;
            continue;
        }
        if (['allOf', 'anyOf', 'oneOf'].includes(key) && Array.isArray(value)) {
            out[key] = value.map(toDraft07);
            continue;
        }
        out[key] = value;
    }
    return out;
}

/** Convert a canonical schema into a standalone JSON Schema document. */
export function canonicalToJsonSchema(
    canonical: CanonicalJsonSchema,
    options: SchemaConversionOptions & { document?: boolean; bundle?: boolean } = {}
): JsonSchemaObject {
    const bundle = options.bundle === true;
    let root = bundle
        ? inlineLocalRefs(canonical.root, canonical.defs)
        : cloneSchemaValue(canonical.root);
    if (typeof root === 'boolean') {
        root = root ? {} : { not: {} };
    }
    const dialect = options.dialect ?? '2020-12';
    let defs: Record<string, JsonSchema> | undefined =
        Object.keys(canonical.defs).length > 0 ? cloneSchemaValue(canonical.defs) : undefined;
    if (bundle) root = inlineLocalRefs(root, defs ?? {});
    if (bundle) defs = undefined;
    if (dialect === 'draft-07') {
        const convertedRoot = toDraft07(root) as Record<string, unknown>;
        const out: Record<string, unknown> = {
            ...(options.document !== false
                ? { $schema: 'http://json-schema.org/draft-07/schema#' }
                : {}),
            ...convertedRoot,
        };
        if (defs && !bundle) {
            out.definitions = toDraft07(defs);
            delete out.$defs;
        }
        return stripUndefinedNode(out) as JsonSchemaObject;
    }
    return stripUndefinedNode({
        ...(options.document !== false
            ? { $schema: 'https://json-schema.org/draft/2020-12/schema' }
            : {}),
        ...(root as Record<string, unknown>),
        ...(defs && !bundle && Object.keys(defs).length > 0 ? { $defs: defs } : {}),
    }) as JsonSchemaObject;
}
