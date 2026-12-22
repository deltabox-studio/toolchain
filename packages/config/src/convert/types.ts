/** Internal conversion types and helpers. */

import type { ZodType } from 'zod';

import type {
    JsonSchema,
    JsonSchemaObject,
    OpenApiDocument,
    SchemaConversionOptions,
    SchemaFormat,
    ToJsonSchemaOptions,
    ToOpenApiOptions,
} from '../types/json-schema.js';

/** A canonical JSON Schema document with local `$defs` and local refs. */
export interface CanonicalJsonSchema {
    /** The schema root node. */
    root: JsonSchema;
    /** Local definitions (draft 2020-12 `$defs`). */
    defs: Record<string, JsonSchema>;
    /** The detected or requested source format. */
    format: Exclude<SchemaFormat, 'auto'>;
}

/** A converted Zod schema plus its named local definitions. */
export interface ZodConversionResult {
    /** The root Zod schema. */
    schema: ZodType;
    /** Named local definitions, keyed by their `$defs` name. */
    defs: Record<string, ZodType>;
    /** The detected or requested source format. */
    format: Exclude<SchemaFormat, 'auto'>;
}

/** The user-facing schema conversion factory. */
export interface SchemaConverter {
    /** The detected (or explicitly supplied) source format. */
    readonly format: Exclude<SchemaFormat, 'auto'>;
    /** Convert the input to a Zod schema with named local definitions. */
    toZod(options?: SchemaConversionOptions): ZodType;
    /** Convert the input to a JSON Schema document or node. */
    toJsonSchema(options?: ToJsonSchemaOptions): JsonSchemaObject;
    /** Convert the input to an OpenAPI Schema Object or document. */
    toOpenApi(options?: ToOpenApiOptions): unknown;
    /** Convert the input to the resolved untyped config schema shape. */
    toUntyped(options?: SchemaConversionOptions): Record<string, unknown>;
}

/** Conversion inputs accepted by the internal pipeline. */
export type AnySchemaInput =
    | ZodType
    | JsonSchema
    | JsonSchemaObject
    | OpenApiDocument
    | Record<string, unknown>
    | string
    | number
    | boolean
    | bigint
    | null
    | undefined
    | unknown[];
