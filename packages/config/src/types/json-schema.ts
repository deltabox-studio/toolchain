/** Public JSON Schema and OpenAPI schema input types. */

/** A JSON Schema document or schema node. */
export type JsonSchema = boolean | JsonSchemaObject;

/** The JSON Schema types understood by the config converter. */
export type JsonSchemaTypeName =
    | 'string'
    | 'number'
    | 'integer'
    | 'boolean'
    | 'object'
    | 'array'
    | 'null';

/**
 * A JSON Schema object (draft-04 through 2020-12). Unknown annotation keywords
 * are preserved, including the toolchain's config metadata keys (`envName`,
 * `secret`, `cliFlag`, ...) and their `x-` prefixed forms.
 */
export interface JsonSchemaObject {
    $schema?: string;
    $id?: string;
    $ref?: string;
    $defs?: Record<string, JsonSchema>;
    definitions?: Record<string, JsonSchema>;
    title?: string;
    description?: string;
    default?: unknown;
    examples?: unknown[];
    example?: unknown;
    deprecated?: boolean | string;
    type?: JsonSchemaTypeName | JsonSchemaTypeName[] | 'any' | 'unknown' | string | string[];
    properties?: Record<string, JsonSchema>;
    required?: string[] | boolean;
    items?: JsonSchema | JsonSchema[];
    prefixItems?: JsonSchema[];
    additionalItems?: JsonSchema | boolean;
    additionalProperties?: JsonSchema | boolean;
    patternProperties?: Record<string, JsonSchema>;
    propertyNames?: JsonSchema;
    minProperties?: number;
    maxProperties?: number;
    minItems?: number;
    maxItems?: number;
    uniqueItems?: boolean;
    contains?: JsonSchema;
    minContains?: number;
    maxContains?: number;
    minLength?: number;
    maxLength?: number;
    pattern?: string;
    format?: string;
    minimum?: number;
    maximum?: number;
    exclusiveMinimum?: number | boolean;
    exclusiveMaximum?: number | boolean;
    multipleOf?: number;
    enum?: unknown[];
    const?: unknown;
    anyOf?: JsonSchema[];
    oneOf?: JsonSchema[];
    allOf?: JsonSchema[];
    not?: JsonSchema;
    if?: JsonSchema;
    then?: JsonSchema;
    else?: JsonSchema;
    dependentRequired?: Record<string, string[]>;
    dependentSchemas?: Record<string, JsonSchema>;
    unevaluatedItems?: JsonSchema | boolean;
    unevaluatedProperties?: JsonSchema | boolean;
    nullable?: boolean;
    readOnly?: boolean;
    writeOnly?: boolean;
    [key: string]: unknown;
}

/** An OpenAPI 3.x Schema Object (3.0, 3.1, 3.2+ or a later major version). */
export interface OpenApiSchemaObject extends JsonSchemaObject {
    discriminator?: unknown;
    xml?: unknown;
    externalDocs?: unknown;
}

/** A minimal OpenAPI 3.x document shape. */
export interface OpenApiDocument {
    openapi?: string;
    swagger?: string;
    jsonSchemaDialect?: string;
    info?: Record<string, unknown>;
    paths?: Record<string, unknown>;
    webhooks?: Record<string, unknown>;
    components?: {
        schemas?: Record<string, OpenApiSchemaObject>;
        [key: string]: unknown;
    };
    [key: string]: unknown;
}

/** An OpenAPI version string (`3.0`, `3.1`, `3.2`, `3.2.0`, `4.0`, ...). */
export type OpenApiVersion = '3.0' | '3.1' | '3.2' | (string & {});

/**
 * The schema formats the converter can detect and convert between.
 *
 * `openapi-3.1` is the modern-dialect bucket: it covers OpenAPI 3.1, 3.2 and
 * every later 3.x+ version whose Schema Objects use the JSON Schema 2020-12
 * dialect. OpenAPI 3.0 (the modified subset dialect) uses `openapi-3.0`.
 */
export type SchemaFormat =
    | 'auto'
    | 'zod'
    | 'untyped'
    | 'plain'
    | 'json-schema'
    | 'graphql'
    | 'openapi-2.0'
    | 'openapi-3.0'
    | 'openapi-3.1';

/** Conversion targets exposed by the schema conversion factory. */
export type SchemaTarget =
    | 'zod'
    | 'untyped'
    | 'json-schema'
    | 'openapi-3.0'
    | 'openapi-3.1'
    | `openapi-${string}`;

/** How to treat JSON Schema keywords that cannot be lowered exactly. */
export type UnsupportedKeywordPolicy = 'throw' | 'warn' | 'ignore';

/** How to treat external (non-local) `$ref` values. @default "error" */
export type ExternalRefPolicy = 'error' | 'resolve' | 'ignore';

/** Context passed to a custom external ref resolver. */
export interface ExternalRefContext {
    /** The raw `$ref` value. */
    ref: string;
    /** The document URL/path the ref was found in. */
    baseUrl?: string;
    /** Current external ref resolution depth. */
    depth: number;
    /** External refs already visited on the current chain. */
    chain: readonly string[];
}

/** Options for resolving external `$ref`s. */
export interface ExternalRefOptions {
    /**
     * How to treat external `$ref`s. `'error'` (default) throws, `'resolve'`
     * resolves them (requires an async API), `'ignore'` drops the constraint.
     */
    externalRefs?: ExternalRefPolicy;
    /** Custom resolver for external refs (called before network/file loading). */
    resolveRef?: (ref: string, context: ExternalRefContext) => unknown | Promise<unknown>;
    /** Maximum external ref nesting depth. @default 10 */
    maxRefDepth?: number;
    /** Maximum number of external ref targets to resolve. @default 100 */
    maxRefs?: number;
    /** Base URL/file path used to resolve relative external `$ref`s. */
    baseUrl?: string | URL;
    /** Allow `file:` external refs (disabled by default). @default false */
    allowFileRefs?: boolean;
    /** Restrict file external refs to these directories. */
    allowedFileRoots?: readonly string[];
}

/** GraphQL SDL input options. */
export interface GraphQLSchemaOptions {
    /** Root GraphQL type name to convert (defaults to Config/Query/single object). */
    type?: string;
    /** Alias for `type`. */
    rootType?: string;
    /** Map custom GraphQL scalars to JSON Schema nodes (default `{ type: 'string' }`). */
    scalars?: Record<string, JsonSchema>;
}

/** Options shared by schema detection and conversion helpers. */
export interface SchemaConversionOptions extends ExternalRefOptions {
    /** Force the source format instead of auto-detecting it. */
    from?: SchemaFormat;
    /** OpenAPI document/component selection options. */
    openApi?: {
        /** The `components.schemas` key to select from an OpenAPI document. */
        schema?: string;
        /** The OpenAPI dialect to use when reading a bare Schema Object. */
        version?: OpenApiVersion;
    };
    /** GraphQL SDL root type/scalar conversion options. */
    graphql?: GraphQLSchemaOptions;
    /** How to handle unsupported JSON Schema keywords. @default "throw" */
    onUnsupported?: UnsupportedKeywordPolicy;
    /** Target JSON Schema dialect. @default "2020-12" */
    dialect?: '2020-12' | 'draft-07';
    /** Bundle referenced `$defs` into the root schema instead of keeping refs. */
    bundle?: boolean;
}

/** Options for JSON Schema output. */
export interface ToJsonSchemaOptions extends SchemaConversionOptions {
    /** Emit a standalone document (`$schema` + `$defs`). @default true */
    document?: boolean;
}

/** Options for OpenAPI output. */
export interface ToOpenApiOptions extends SchemaConversionOptions {
    /**
     * OpenAPI version to emit. `3.0` uses the OpenAPI 3.0 dialect; `3.1`,
     * `3.2`, `4.0`, ... emit the JSON Schema 2020-12 dialect.
     * @default "3.1"
     */
    version?: OpenApiVersion;
    /** Emit a complete OpenAPI document instead of a bare Schema Object. */
    document?: boolean;
    /** Component name used when emitting a document. @default "Config" */
    name?: string;
    /** OpenAPI document metadata used when emitting a document. */
    info?: Record<string, unknown>;
    /** Paths used when emitting a document. @default {} */
    paths?: Record<string, unknown>;
}

/** A schema input explicitly tagged with its format (disambiguates plain objects). */
export interface SchemaInputWrapper<
    T = unknown,
    F extends Exclude<SchemaFormat, 'auto'> = Exclude<SchemaFormat, 'auto'>,
    O extends SchemaConversionOptions = SchemaConversionOptions,
> {
    readonly __dbxSchema: true;
    readonly format: F;
    readonly value: T;
    readonly options?: O;
}
