/** Input detection and explicit format wrappers for mixed schema inputs. */

import type { ZodType } from 'zod';

import { isRemoteSchemaInput, remoteInputRequiresAsyncError } from '../remote-types.js';
import type {
    JsonSchemaObject,
    OpenApiDocument,
    SchemaConversionOptions,
    SchemaFormat,
    SchemaInputWrapper,
} from '../types/json-schema.js';

/** Whether a value is a plain non-array object. */
export function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Whether a value is a Zod schema. */
export function isZodSchemaValue(value: unknown): value is ZodType {
    return typeof value === 'object' && value !== null && 'safeParse' in value;
}

/** Whether a value is an explicit schema-format wrapper. */
export function isSchemaInputWrapper(value: unknown): value is SchemaInputWrapper {
    return isRecord(value) && value.__dbxSchema === true && typeof value.format === 'string';
}

/** Unwrap an explicit wrapper, returning the inner value and its options. */
export function unwrapSchemaInput(input: unknown): {
    value: unknown;
    format?: Exclude<SchemaFormat, 'auto'>;
    options?: SchemaConversionOptions;
} {
    if (isRemoteSchemaInput(input)) throw remoteInputRequiresAsyncError(input);
    if (!isSchemaInputWrapper(input)) return { value: input };
    const inner = unwrapSchemaInput(input.value);
    return {
        value: inner.value,
        format: input.format,
        ...(input.options || inner.options
            ? { options: { ...inner.options, ...input.options } }
            : {}),
    };
}

/** Whether a value looks like an OpenAPI document. */
export function isOpenApiDocument(value: unknown): value is OpenApiDocument {
    return (
        isRecord(value) && (typeof value.openapi === 'string' || typeof value.swagger === 'string')
    );
}

const JSON_SCHEMA_ONLY_KEYS = [
    '$schema',
    '$id',
    '$ref',
    '$defs',
    'definitions',
    'allOf',
    'anyOf',
    'oneOf',
    'not',
    'if',
    'then',
    'else',
    'enum',
    'const',
    'items',
    'prefixItems',
    'additionalProperties',
    'additionalItems',
    'patternProperties',
    'propertyNames',
    'unevaluatedProperties',
    'unevaluatedItems',
    'dependentRequired',
    'dependentSchemas',
    '$anchor',
    '$dynamicRef',
] as const;

const SCHEMA_MARKER_KEYS = [
    '$schema',
    '$id',
    '$ref',
    '$defs',
    'definitions',
    'type',
    'properties',
    'tsType',
    'id',
    'items',
    'prefixItems',
    'additionalProperties',
    'allOf',
    'anyOf',
    'oneOf',
    'nullable',
    'enum',
    'const',
] as const;

/** Whether an object carries JSON Schema / untyped schema markers. */
export function isSchemaObjectLike(value: unknown): value is JsonSchemaObject {
    if (!isRecord(value)) return false;
    if (isOpenApiDocument(value)) return true;
    if (typeof value.safeParse === 'function') return false;
    for (const key of SCHEMA_MARKER_KEYS) {
        if (key in value) {
            if (key === 'type' && !(typeof value.type === 'string' || Array.isArray(value.type))) {
                continue;
            }
            if (key === 'id' && typeof value.id !== 'string') continue;
            return true;
        }
    }
    if (Array.isArray(value.required)) return true;
    return false;
}

/** Whether a JSON-schema-like object uses JSON Schema-only keywords. */
export function hasJsonSchemaKeywords(value: Record<string, unknown>): boolean {
    return JSON_SCHEMA_ONLY_KEYS.some(key => key in value) || typeof value.$schema === 'string';
}

/** Whether a value is a JSON Schema document/node. */
export function isJsonSchema(value: unknown): boolean {
    if (typeof value === 'boolean') return true;
    return isSchemaObjectLike(value) && !isOpenApiDocument(value);
}

/** Whether a value is a bare OpenAPI Schema Object. */
export function isOpenApiSchema(value: unknown): boolean {
    return isSchemaObjectLike(value) && !isOpenApiDocument(value);
}

/** A parsed OpenAPI version number. */
export interface ParsedOpenApiVersion {
    major: number;
    minor: number;
    patch: number;
}

/** Parse an OpenAPI version string (`3.1`, `3.1.1`, `3.2`, `4.0.0`, ...). */
export function parseOpenApiVersion(version: string | undefined): ParsedOpenApiVersion | undefined {
    if (typeof version !== 'string') return undefined;
    const match = /^(\d+)(?:\.(\d+))?(?:\.(\d+))?/.exec(version.trim());
    if (!match) return undefined;
    return {
        major: Number(match[1]),
        minor: Number(match[2] ?? 0),
        patch: Number(match[3] ?? 0),
    };
}

/** Whether a version belongs to the OpenAPI 3.0 dialect (needs 3.0 transforms). */
export function isOpenApi30Version(version: string | undefined): boolean {
    const parsed = parseOpenApiVersion(version);
    return parsed !== undefined && parsed.major === 3 && parsed.minor === 0;
}

/** Whether a version is OpenAPI 3.x or later (the supported input range). */
export function isSupportedOpenApiVersion(version: string | undefined): boolean {
    const parsed = parseOpenApiVersion(version);
    return parsed !== undefined && parsed.major >= 3;
}

/** Detect an OpenAPI document version from its `openapi`/`swagger` field. */
export function openApiVersionOf(
    document: OpenApiDocument
): 'openapi-2.0' | 'openapi-3.0' | 'openapi-3.1' {
    if (typeof document.swagger === 'string') return 'openapi-2.0';
    const version = typeof document.openapi === 'string' ? document.openapi.trim() : '';
    const parsed = parseOpenApiVersion(version);
    if (parsed && parsed.major === 3 && parsed.minor === 0) return 'openapi-3.0';
    if (parsed && parsed.major >= 3) return 'openapi-3.1';
    // Unknown/unparseable future version strings use the modern dialect bucket.
    return parsed ? 'openapi-2.0' : 'openapi-3.1';
}

/** Detect the format of an input schema. */
export function detectSchemaFormat(
    input: unknown,
    options: SchemaConversionOptions = {}
): Exclude<SchemaFormat, 'auto'> {
    const unwrapped = unwrapSchemaInput(input);
    if (isRemoteSchemaInput(unwrapped.value)) throw remoteInputRequiresAsyncError(unwrapped.value);
    if (unwrapped.format) return unwrapped.format;
    if (options.from && options.from !== 'auto') return options.from;
    if (isZodSchemaValue(unwrapped.value)) return 'zod';
    if (isOpenApiDocument(unwrapped.value)) return openApiVersionOf(unwrapped.value);
    if (Array.isArray(unwrapped.value)) return 'plain';
    if (!isRecord(unwrapped.value)) return 'plain';
    if (!isSchemaObjectLike(unwrapped.value)) return 'plain';

    const record = unwrapped.value;
    if (options.openApi?.version !== undefined) {
        return isOpenApi30Version(options.openApi.version) ? 'openapi-3.0' : 'openapi-3.1';
    }
    if (record.nullable === true) return 'openapi-3.0';
    if (hasJsonSchemaKeywords(record)) return 'json-schema';
    return 'untyped';
}

/** Merge wrapper options with call-site options (call-site wins). */
export function inputOptionsOf(
    input: unknown,
    options: SchemaConversionOptions = {}
): SchemaConversionOptions {
    const unwrapped = unwrapSchemaInput(input);
    return { ...unwrapped.options, ...options };
}

/** Tag any input with an explicit schema format. */
export function tagSchemaInput<
    T,
    F extends Exclude<SchemaFormat, 'auto'>,
    O extends SchemaConversionOptions = SchemaConversionOptions,
>(format: F, value: T, options?: O): SchemaInputWrapper<T, F, O> {
    return {
        __dbxSchema: true,
        format,
        value,
        ...(options ? { options } : {}),
    };
}

/** Explicitly mark a value as a JSON Schema. */
export function jsonSchema<const T, const O extends SchemaConversionOptions = {}>(
    value: T,
    options?: O
): SchemaInputWrapper<T, 'json-schema', O> {
    return tagSchemaInput('json-schema', value, options);
}

/** Explicitly mark a GraphQL SDL string as a config schema input. */
export function graphqlSchema<const T extends string, const O extends SchemaConversionOptions = {}>(
    sdl: T,
    options?: O
): SchemaInputWrapper<T, 'graphql', O> {
    return tagSchemaInput('graphql', sdl, options);
}

/** Explicitly mark a value as an untyped config schema. */
export function untypedSchema<const T, const O extends SchemaConversionOptions = {}>(
    value: T,
    options?: O
): SchemaInputWrapper<T, 'untyped', O> {
    return tagSchemaInput('untyped', value, options);
}

/** Explicitly mark a value as a plain/default schema. */
export function plainSchema<const T, const O extends SchemaConversionOptions = {}>(
    value: T,
    options?: O
): SchemaInputWrapper<T, 'plain', O> {
    return tagSchemaInput('plain', value, options);
}

/** Explicitly mark a value as a bare OpenAPI Schema Object. */
type NormalizedOpenApiSchemaOptions<V extends string | undefined> = SchemaConversionOptions & {
    openApi?: { version?: V };
};
type NormalizedOpenApiDocumentOptions<N extends string | undefined> = N extends string
    ? SchemaConversionOptions & { openApi: { schema: N } }
    : SchemaConversionOptions;

export function openApiSchema<const T, const V extends string | undefined = undefined>(
    value: T,
    options?: SchemaConversionOptions & { version?: V }
): SchemaInputWrapper<
    T,
    V extends '3.0' ? 'openapi-3.0' : 'openapi-3.1',
    NormalizedOpenApiSchemaOptions<V>
> {
    const { version, ...rest } = (options ?? {}) as Record<string, unknown> & {
        version?: string;
    };
    const base = rest as SchemaConversionOptions;
    const format = isOpenApi30Version(version)
        ? ('openapi-3.0' as const)
        : ('openapi-3.1' as const);
    const resultOptions = {
        ...base,
        ...(version ? { openApi: { ...base.openApi, version } } : {}),
    } as NormalizedOpenApiSchemaOptions<V>;
    return tagSchemaInput(format, value, resultOptions) as SchemaInputWrapper<
        T,
        V extends '3.0' ? 'openapi-3.0' : 'openapi-3.1',
        NormalizedOpenApiSchemaOptions<V>
    >;
}

/** Explicitly mark a value as an OpenAPI document, optionally selecting a component schema. */
export function openApiDocument<const T, const N extends string | undefined = undefined>(
    value: T,
    options?: SchemaConversionOptions & { schema?: N }
): SchemaInputWrapper<T, 'openapi-3.1', NormalizedOpenApiDocumentOptions<N>> {
    const { schema, ...rest } = (options ?? {}) as Record<string, unknown> & {
        schema?: string;
    };
    const base = rest as SchemaConversionOptions;
    const resultOptions: NormalizedOpenApiDocumentOptions<N> = {
        ...base,
        ...(schema ? { openApi: { ...base.openApi, schema } } : {}),
    } as NormalizedOpenApiDocumentOptions<N>;
    return tagSchemaInput('openapi-3.1', value, resultOptions);
}

/** Alias for `openApiDocument`. */
export const openApi = openApiDocument;

/** Whether a top-level input is a scoped schema map (rather than a single schema). */
export function isScopedSchemaMap(input: unknown): boolean {
    const unwrapped = unwrapSchemaInput(input);
    if (unwrapped.format) return false;
    if (unwrapped.value === null || typeof unwrapped.value !== 'object') return false;
    if (Array.isArray(unwrapped.value)) return false;
    if (isZodSchemaValue(unwrapped.value)) return false;
    if (isOpenApiDocument(unwrapped.value)) return false;
    return !isSchemaObjectLike(unwrapped.value);
}
