/** Zod -> JSON Schema serialization helpers. */

import { type ZodType, z } from 'zod';

import type {
    JsonSchema,
    JsonSchemaObject,
    SchemaConversionOptions,
} from '../types/json-schema.js';
import {
    canonicalToJsonSchema,
    cloneSchemaValue,
    inlineLocalRefs,
} from './json-schema-serialize.js';
import type { CanonicalJsonSchema } from './types.js';
export function zodToJsonSchemaDocument(
    schema: ZodType,
    options: SchemaConversionOptions & { document?: boolean } = {}
): JsonSchemaObject {
    const dialect = options.dialect ?? '2020-12';
    const raw = (
        z as unknown as {
            toJSONSchema: (
                schema: ZodType,
                params?: Record<string, unknown>
            ) => Record<string, unknown>;
        }
    ).toJSONSchema(schema, {
        target: dialect === 'draft-07' ? 'draft-07' : 'draft-2020-12',
        io: 'input',
        unrepresentable: 'any',
    });
    const node = cloneSchemaValue(raw) as JsonSchemaObject;
    if (options.bundle === true) {
        const defs = (node.$defs ?? node.definitions ?? {}) as Record<string, JsonSchema>;
        const inlined = inlineLocalRefs(node, defs);
        return typeof inlined === 'boolean' ? {} : inlined;
    }
    if (options.document === false) {
        const { $schema: _schema, ...rest } = node;
        return rest;
    }
    return node;
}

/** Build a canonical JSON Schema from a Zod schema. */
export function zodToCanonicalJsonSchema(
    schema: ZodType,
    options: SchemaConversionOptions = {}
): CanonicalJsonSchema {
    const document = zodToJsonSchemaDocument(schema, { ...options, document: true });
    const defs = (document.$defs ?? document.definitions ?? {}) as Record<string, JsonSchema>;
    const root: JsonSchemaObject = { ...document };
    delete root.$defs;
    delete root.definitions;
    delete root.$schema;
    return {
        root,
        defs,
        format: 'zod',
    };
}

/** Build a canonical JSON Schema document from a canonical document using the public serializer. */
export function serializeCanonicalJsonSchema(
    canonical: CanonicalJsonSchema,
    options: SchemaConversionOptions & { document?: boolean; bundle?: boolean } = {}
): JsonSchemaObject {
    return canonicalToJsonSchema(canonical, options);
}
