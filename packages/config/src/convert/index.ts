/**
 * Schema conversion helpers: JSON Schema, OpenAPI 3.x, Zod, untyped and
 * plain-value inputs, with a shared conversion factory for consumers.
 */

import type { ZodType } from 'zod';

import type {
    JsonSchemaObject,
    SchemaConversionOptions,
    SchemaTarget,
    ToJsonSchemaOptions,
    ToOpenApiOptions,
} from '../types/json-schema.js';
import {
    detectSchemaFormat,
    graphqlSchema,
    inputOptionsOf,
    isJsonSchema,
    isOpenApiDocument,
    isOpenApiSchema,
    isSchemaInputWrapper,
    isSchemaObjectLike,
    isScopedSchemaMap,
    isOpenApi30Version,
    isSupportedOpenApiVersion,
    isZodSchemaValue,
    jsonSchema,
    openApi,
    openApiDocument,
    openApiSchema,
    parseOpenApiVersion,
    plainSchema,
    unwrapSchemaInput,
    untypedSchema,
} from './detect.js';
import { conversionError, SchemaConversionError } from './errors.js';
import { graphqlToJsonSchema, parseGraphQLSchema } from './graphql.js';
import {
    canonicalToJsonSchema,
    cloneSchemaValue,
    inlineLocalRefs,
    normalizeJsonSchemaInput,
    normalizeJsonSchemaNode,
    plainToJsonSchemaNode,
} from './json-schema.js';
import { CONFIG_META_KEYS, configMetaOfNode, normalizeConfigAnnotationKeys } from './meta.js';
import {
    convertOpenApi,
    jsonSchemaToOpenApi,
    openApiToJsonSchema,
    openApiToZod,
    zodToOpenApi,
} from './openapi.js';
import type { SchemaConverter } from './types.js';
import {
    canonicalJsonSchemaToZod,
    jsonSchemaToZod,
    serializeCanonicalJsonSchema,
    zodToCanonicalJsonSchema,
    zodToJsonSchemaDocument,
} from './zod.js';

export {
    canonicalJsonSchemaToZod,
    canonicalToJsonSchema,
    cloneSchemaValue,
    CONFIG_META_KEYS,
    configMetaOfNode,
    conversionError,
    convertOpenApi,
    detectSchemaFormat,
    graphqlSchema,
    graphqlToJsonSchema,
    inlineLocalRefs,
    isJsonSchema,
    isOpenApi30Version,
    isOpenApiDocument,
    isOpenApiSchema,
    isSupportedOpenApiVersion,
    isSchemaInputWrapper,
    isSchemaObjectLike,
    isScopedSchemaMap,
    isZodSchemaValue,
    jsonSchema,
    jsonSchemaToOpenApi,
    jsonSchemaToZod,
    normalizeConfigAnnotationKeys,
    normalizeJsonSchemaInput,
    normalizeJsonSchemaNode,
    openApi,
    openApiDocument,
    openApiSchema,
    openApiToJsonSchema,
    openApiToZod,
    parseGraphQLSchema,
    parseOpenApiVersion,
    plainSchema,
    plainToJsonSchemaNode,
    SchemaConversionError,
    serializeCanonicalJsonSchema,
    unwrapSchemaInput,
    untypedSchema,
    zodToCanonicalJsonSchema,
    zodToJsonSchemaDocument,
    zodToOpenApi,
};

/** Convert an untyped config schema into a Zod schema. */
export function untypedToZod(input: unknown, options: SchemaConversionOptions = {}): ZodType {
    return jsonSchemaToZod(untypedSchema(input), options);
}

/** Convert an untyped config schema into a JSON Schema document. */
export function untypedToJsonSchema(
    input: unknown,
    options: ToJsonSchemaOptions = {}
): JsonSchemaObject {
    return jsonSchemaToJsonSchema(untypedSchema(input), options);
}

/** Convert a plain value/default schema into a Zod schema. */
export function plainToZod(input: unknown, options: SchemaConversionOptions = {}): ZodType {
    return jsonSchemaToZod(plainSchema(input), options);
}

/** Convert a plain value/default schema into a JSON Schema document. */
export function plainToJsonSchema(
    input: unknown,
    options: ToJsonSchemaOptions = {}
): JsonSchemaObject {
    return jsonSchemaToJsonSchema(plainSchema(input), options);
}

/** Convert a JSON Schema or untyped input into a JSON Schema document. */
export function jsonSchemaToJsonSchema(
    input: unknown,
    options: ToJsonSchemaOptions = {}
): JsonSchemaObject {
    const canonical = normalizeJsonSchemaNode(input, options);
    return canonicalToJsonSchema(canonical, options);
}

function toUntypedShape(
    schema: ZodType,
    options: SchemaConversionOptions = {}
): Record<string, unknown> {
    const document = zodToJsonSchemaDocument(schema, { ...options, document: true });
    const out = cloneSchemaValue(document) as Record<string, unknown>;
    delete out.$schema;
    return out;
}

/** Convert a Zod schema into the resolved untyped config schema shape. */
export function zodToUntyped(
    schema: ZodType,
    options: SchemaConversionOptions = {}
): Record<string, unknown> {
    return toUntypedShape(schema, options);
}

/** Convert a JSON Schema input into the resolved untyped config schema shape. */
export function jsonSchemaToUntyped(
    input: unknown,
    options: SchemaConversionOptions = {}
): Record<string, unknown> {
    return toUntypedShape(convertSchema(input, 'zod', options), options);
}

/** Convert any supported schema input into the resolved untyped config schema shape. */
export function toUntypedSchema(
    input: unknown,
    options: SchemaConversionOptions = {}
): Record<string, unknown> {
    return toUntypedShape(convertSchema(input, 'zod', options), options);
}

/** Create a reusable converter for one schema input. */
export function createSchemaConverter(
    input: unknown,
    options: SchemaConversionOptions = {}
): SchemaConverter {
    const merged = inputOptionsOf(input, options);
    const format = detectSchemaFormat(input, merged);

    return {
        format,
        toZod(override: SchemaConversionOptions = {}): ZodType {
            const opts = { ...merged, ...override };
            const value = unwrapSchemaInput(input).value;
            if (isZodSchemaValue(value)) return value;
            if (format === 'openapi-2.0') {
                throw conversionError('Swagger/OpenAPI 2.0 schemas are not supported.', {
                    code: 'UNSUPPORTED_OPENAPI_VERSION',
                    sourceFormat: format,
                    targetFormat: 'zod',
                });
            }
            if (format === 'plain') {
                // A single plain object passed to the converter is a config scope
                // (its keys are fields/defaults), not a scope map.
                const canonical = normalizeJsonSchemaNode(plainSchema(value), opts);
                return canonicalJsonSchemaToZod(canonical, opts).schema;
            }
            const canonical = normalizeJsonSchemaNode(input, opts);
            return canonicalJsonSchemaToZod(canonical, opts).schema;
        },
        toJsonSchema(override: ToJsonSchemaOptions = {}): JsonSchemaObject {
            const opts = { ...merged, ...override };
            const value = unwrapSchemaInput(input).value;
            if (isZodSchemaValue(value)) return zodToJsonSchemaDocument(value, opts);
            const canonical = normalizeJsonSchemaNode(input, opts);
            return canonicalToJsonSchema(canonical, opts);
        },
        toOpenApi(override: ToOpenApiOptions = {}): unknown {
            const opts = { ...merged, ...override } as ToOpenApiOptions;
            const value = unwrapSchemaInput(input).value;
            if (isZodSchemaValue(value)) return jsonSchemaToOpenApi(value, opts);
            return jsonSchemaToOpenApi(input, opts);
        },
        toUntyped(override: SchemaConversionOptions = {}): Record<string, unknown> {
            const opts = { ...merged, ...override };
            return toUntypedShape(this.toZod(opts), opts);
        },
    };
}

/** Convert any supported schema input to a target representation. */
export function convertSchema(
    input: unknown,
    target: 'zod',
    options?: SchemaConversionOptions
): ZodType;
export function convertSchema(
    input: unknown,
    target: 'json-schema',
    options?: ToJsonSchemaOptions
): JsonSchemaObject;
export function convertSchema(
    input: unknown,
    target: 'untyped',
    options?: SchemaConversionOptions
): Record<string, unknown>;
export function convertSchema(
    input: unknown,
    target: 'openapi-3.0',
    options?: ToOpenApiOptions
): unknown;
export function convertSchema(
    input: unknown,
    target: 'openapi-3.1',
    options?: ToOpenApiOptions
): unknown;
export function convertSchema(
    input: unknown,
    target: `openapi-${string}`,
    options?: ToOpenApiOptions
): unknown;
export function convertSchema(
    input: unknown,
    target: SchemaTarget,
    options: SchemaConversionOptions & ToOpenApiOptions = {}
): unknown {
    const converter = createSchemaConverter(input, options);
    if (target.startsWith('openapi-')) {
        const version = target.slice('openapi-'.length);
        return converter.toOpenApi({ ...options, version });
    }
    switch (target) {
        case 'zod':
            return converter.toZod(options);
        case 'json-schema':
            return converter.toJsonSchema(options);
        case 'untyped':
            return converter.toUntyped(options);
        default:
            throw conversionError(`Unknown schema target "${String(target)}".`, {
                code: 'UNKNOWN_SCHEMA_TARGET',
                targetFormat: String(target),
            });
    }
}

/** Convert a scope value using the single-schema conversion path. */
export function toSingleZodSchema(input: unknown, options: SchemaConversionOptions = {}): ZodType {
    const value = unwrapSchemaInput(input).value;
    if (isZodSchemaValue(value)) return value;
    const merged = inputOptionsOf(input, options);
    const format = detectSchemaFormat(input, merged);
    if (format === 'plain') {
        const canonical = normalizeJsonSchemaNode(plainSchema(value), merged);
        return canonicalJsonSchemaToZod(canonical, merged).schema;
    }
    const canonical = normalizeJsonSchemaNode(input, merged);
    return canonicalJsonSchemaToZod(canonical, merged).schema;
}

export type {
    JsonSchema,
    JsonSchemaObject,
    OpenApiDocument,
    OpenApiSchemaObject,
    SchemaConversionOptions,
    SchemaFormat,
    SchemaInputWrapper,
    SchemaTarget,
    ToJsonSchemaOptions,
    ToOpenApiOptions,
} from '../types/json-schema.js';
