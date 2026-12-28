/** Config metadata extraction from converted schema nodes and helpers. */

import type { JsonSchemaObject } from '../types/json-schema.js';
import type { ConfigMeta } from '../types/meta.js';

/** The metadata keys recognized on untyped/JSON Schema nodes. */
export const CONFIG_META_KEYS = [
    'id',
    'description',
    'required',
    'deprecated',
    'deprecationMessage',
    'example',
    'since',
    'see',
    'remarks',
    'experimental',
    'alpha',
    'beta',
    'secret',
    'scope',
    'public',
    'defaultValue',
    'envName',
    'env',
    'envPath',
    'envAliases',
    'path',
    'typeName',
    'cliFlag',
    'cliFlagShort',
    'cli',
    'cliCommand',
    'envExpose',
    'cliExpose',
    'tsType',
    'docs',
] as const;

/** Keys that are schema/generation details, not config metadata. */
const INTERNAL_KEYS = [
    '$schema',
    '$id',
    '$ref',
    '$defs',
    'definitions',
    'type',
    'properties',
    'required',
    'items',
    'prefixItems',
    'additionalProperties',
    'additionalItems',
    'patternProperties',
    'propertyNames',
    'allOf',
    'anyOf',
    'oneOf',
    'not',
    'if',
    'then',
    'else',
    'enum',
    'const',
    'default',
    'examples',
    'title',
    'format',
    'minimum',
    'maximum',
    'exclusiveMinimum',
    'exclusiveMaximum',
    'multipleOf',
    'minLength',
    'maxLength',
    'pattern',
    'minItems',
    'maxItems',
    'uniqueItems',
    'contains',
    'minContains',
    'maxContains',
    'minProperties',
    'maxProperties',
    'dependentRequired',
    'dependentSchemas',
    'nullable',
    'readOnly',
    'writeOnly',
    'discriminator',
    'xml',
    'externalDocs',
] as const;

/** Normalize a potential `x-` prefixed config metadata key. */
function metaKeyOf(key: string): string | undefined {
    if ((CONFIG_META_KEYS as readonly string[]).includes(key)) return key;
    if (key.startsWith('x-')) {
        const unprefixed = key.slice(2);
        if ((CONFIG_META_KEYS as readonly string[]).includes(unprefixed)) return unprefixed;
    }
    return undefined;
}

/** Copy any `x-<configMeta>` annotations onto their unprefixed metadata key. */
export function normalizeConfigAnnotationKeys(node: Record<string, unknown>): void {
    for (const key of Object.keys(node)) {
        if (!key.startsWith('x-')) continue;
        const target = key.slice(2);
        if (
            (CONFIG_META_KEYS as readonly string[]).includes(target) &&
            node[target] === undefined
        ) {
            node[target] = node[key];
        }
    }
}

/** Extract ConfigMeta from a JSON Schema/untyped node (including `x-` keys). */
export function configMetaOfNode(node: unknown): ConfigMeta | undefined {
    if (!node || typeof node !== 'object' || Array.isArray(node)) return undefined;
    const record = node as Record<string, unknown>;
    const meta: Record<string, unknown> = {};
    for (const key of Object.keys(record)) {
        const metaKey = metaKeyOf(key);
        if (!metaKey) continue;
        if (metaKey === 'id' && typeof record[key] === 'string' && record[key].startsWith('#')) {
            continue;
        }
        if (metaKey === 'required' && typeof record[key] !== 'boolean') continue;
        if (record[key] !== undefined) meta[metaKey] = record[key];
    }
    if (typeof record.description === 'string' && meta.description === undefined) {
        meta.description = record.description;
    }
    if (meta.example === undefined) {
        const examples = record.examples ?? record.example;
        if (Array.isArray(examples)) {
            if (examples.length === 1) meta.example = examples[0];
            else if (examples.length > 0) meta.example = examples;
        } else if (examples !== undefined) {
            meta.example = examples;
        }
    }
    if (typeof meta.deprecated === 'string') {
        meta.deprecationMessage ??= meta.deprecated;
        meta.deprecated = true;
    } else if (meta.deprecated === undefined && record.deprecated === true) {
        meta.deprecated = true;
    }
    for (const key of ['title', 'readOnly', 'writeOnly'] as const) {
        if (record[key] !== undefined && meta[key] === undefined) meta[key] = record[key];
    }
    return Object.keys(meta).length > 0 ? (meta as ConfigMeta) : undefined;
}

/** Whether a key is an internal JSON Schema/generation key (not an annotation). */
export function isInternalSchemaKey(key: string): boolean {
    return (INTERNAL_KEYS as readonly string[]).includes(key);
}

/** Whether a node has any schema validation/application keywords. */
export function hasSchemaNodeContent(node: JsonSchemaObject): boolean {
    return Object.keys(node).some(key => !isInternalSchemaKey(key) && metaKeyOf(key) === undefined);
}

/** The normalized `$defs` key a `$ref` points at, when local. */
export function localRefName(ref: unknown): string | undefined {
    if (typeof ref !== 'string') return undefined;
    const match = /^#\/(?:\$defs|definitions)\/(.+)$/.exec(ref);
    if (!match) return undefined;
    let name = match[1]!;
    try {
        name = decodeURIComponent(name);
    } catch {
        // Keep the raw pointer segment.
    }
    return name.replace(/~1/g, '/').replace(/~0/g, '~');
}
