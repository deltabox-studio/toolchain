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

const JSON_SCHEMA_TYPES = new Set([
    'string',
    'number',
    'integer',
    'boolean',
    'object',
    'array',
    'null',
    'any',
    'unknown',
]);

function isSchemaTypeValue(value: unknown): boolean {
    if (typeof value === 'string') return JSON_SCHEMA_TYPES.has(value);
    return (
        Array.isArray(value) &&
        value.length > 0 &&
        value.every(item => typeof item === 'string' && JSON_SCHEMA_TYPES.has(item))
    );
}

function isSchemaNodeLike(value: unknown, seen: Set<object>): boolean {
    if (typeof value === 'boolean') return true;
    if (!isRecord(value) || seen.has(value)) return false;
    seen.add(value);
    try {
        return isSchemaObjectLikeInner(value, seen);
    } finally {
        seen.delete(value);
    }
}

/** Whether an object carries JSON Schema / untyped schema markers. */
export function isSchemaObjectLike(value: unknown): value is JsonSchemaObject {
    if (!isRecord(value)) return false;
    if (isOpenApiDocument(value)) return true;
    if (typeof value.safeParse === 'function') return false;
    return isSchemaObjectLikeInner(value, new Set([value]));
}

function isSchemaObjectLikeInner(value: Record<string, unknown>, seen: Set<object>): boolean {
    if (typeof value.$schema === 'string' || typeof value.$id === 'string') return true;
    if (typeof value.$ref === 'string') return true;
    if (isRecord(value.$defs) || isRecord(value.definitions)) return true;
    if (value.type !== undefined) {
        if (isSchemaTypeValue(value.type)) return true;
    }
    if (isRecord(value.properties)) {
        const children = Object.values(value.properties);
        if (children.length === 0 || children.some(child => isSchemaNodeLike(child, seen))) {
            return true;
        }
    }
    if (value.items !== undefined) {
        if (typeof value.items === 'boolean' || isSchemaNodeLike(value.items, seen)) return true;
        if (
            Array.isArray(value.items) &&
            value.items.length > 0 &&
            value.items.every(child => isSchemaNodeLike(child, seen))
        ) {
            return true;
        }
    }
    if (
        Array.isArray(value.prefixItems) &&
        value.prefixItems.every(child => isSchemaNodeLike(child, seen))
    ) {
        return true;
    }
    for (const key of ['allOf', 'anyOf', 'oneOf'] as const) {
        if (
            Array.isArray(value[key]) &&
            value[key].length > 0 &&
            value[key].every(child => isSchemaNodeLike(child, seen))
        ) {
            return true;
        }
    }
    if (value.not !== undefined && isSchemaNodeLike(value.not, seen)) return true;
    if (value.if !== undefined && isSchemaNodeLike(value.if, seen)) return true;
    if (Array.isArray(value.enum)) return true;
    if (value.const !== undefined) return true;
    if (typeof value.nullable === 'boolean') return true;
    if (typeof value.tsType === 'string') return true;
    if (
        typeof value.minLength === 'number' ||
        typeof value.maxLength === 'number' ||
        typeof value.pattern === 'string' ||
        typeof value.minimum === 'number' ||
        typeof value.maximum === 'number' ||
        typeof value.exclusiveMinimum === 'number' ||
        typeof value.exclusiveMinimum === 'boolean' ||
        typeof value.exclusiveMaximum === 'number' ||
        typeof value.exclusiveMaximum === 'boolean' ||
        typeof value.multipleOf === 'number' ||
        typeof value.minItems === 'number' ||
        typeof value.maxItems === 'number' ||
        typeof value.minProperties === 'number' ||
        typeof value.maxProperties === 'number'
    ) {
        return true;
    }
    if (Array.isArray(value.required) && value.required.every(item => typeof item === 'string')) {
        return true;
    }
    if (
        typeof value.additionalProperties === 'boolean' ||
        isSchemaNodeLike(value.additionalProperties, seen)
    ) {
        return true;
    }
    if (isRecord(value.patternProperties) || isRecord(value.propertyNames)) return true;
    if (value.dependentRequired !== undefined && isRecord(value.dependentRequired)) return true;
    if (isRecord(value.dependentSchemas)) return true;
    if (typeof value.$anchor === 'string' || typeof value.$dynamicRef === 'string') return true;
    if (value.unevaluatedProperties !== undefined || value.unevaluatedItems !== undefined) {
        return true;
    }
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
