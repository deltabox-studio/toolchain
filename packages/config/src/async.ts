/**
 * Async wrappers for config generator initialization with remote schema inputs.
 * Synchronous factories/engines reject remote inputs with a clear error.
 */

import {
    createSchemaConverter,
    isSchemaInputWrapper,
    isZodSchemaValue,
    unwrapSchemaInput,
} from './convert/index.js';
import type { SchemaConverter } from './convert/types.js';
import { createConfigEngine } from './engine.js';
import {
    isRemoteSchemaInput,
    loadRemoteSchemaInput,
    resolveSchemaRefs,
    type LoadedRemoteSchemaInput,
    type RemoteSchemaInput,
    type RemoteSchemaInputOptions,
} from './remote.js';
import type {
    ConfigEngine,
    ConfigEngineOptions,
    ConfigSchema,
    InferConfig,
    SchemaConversionOptions,
} from './types/index.js';

/** Options for {@link createConfigEngineAsync}. */
export interface ConfigEngineAsyncOptions<TSchema extends ConfigSchema = ConfigSchema> extends Omit<
    ConfigEngineOptions<TSchema>,
    'schema'
> {
    /** A local schema or a remote schema input (URL, URL string or `remoteSchema()`). */
    schema: TSchema | RemoteSchemaInput;
    /** Remote fetch/parse/security options applied when `schema` is remote. */
    remote?: RemoteSchemaInputOptions;
    /** External `$ref` resolution options (merged over `remote`). */
    refs?: RemoteSchemaInputOptions;
}

function containsZodInput(value: unknown, seen = new Set<object>(), depth = 0): boolean {
    if (depth > 16 || value === null || typeof value !== 'object') return false;
    if (isZodSchemaValue(value)) return true;
    if (seen.has(value)) return false;
    seen.add(value);
    if (Array.isArray(value)) {
        return value.some(item => containsZodInput(item, seen, depth + 1));
    }
    if (isSchemaInputWrapper(value)) {
        return containsZodInput(value.value, seen, depth + 1);
    }
    return Object.values(value as Record<string, unknown>).some(child =>
        containsZodInput(child, seen, depth + 1)
    );
}

function shouldResolveExternalRefs(schema: unknown): boolean {
    if (isZodSchemaValue(schema)) return false;
    if (isSchemaInputWrapper(schema)) {
        if (schema.format === 'zod' || schema.format === 'plain' || schema.format === 'graphql') {
            return false;
        }
        return !containsZodInput(schema.value);
    }
    const unwrapped = unwrapSchemaInput(schema);
    if (
        unwrapped.format === 'zod' ||
        unwrapped.format === 'plain' ||
        unwrapped.format === 'graphql'
    ) {
        return false;
    }
    return !containsZodInput(unwrapped.value);
}

/** Load a remote schema when needed, otherwise return the local schema unchanged. */
export async function resolveConfigSchemaInput<TSchema extends ConfigSchema = ConfigSchema>(
    schema: TSchema | RemoteSchemaInput,
    options?: RemoteSchemaInputOptions
): Promise<{ schema: TSchema; remote?: LoadedRemoteSchemaInput }> {
    if (!isRemoteSchemaInput(schema)) {
        if (options?.externalRefs === 'resolve' && shouldResolveExternalRefs(schema)) {
            const resolved = await resolveSchemaRefs(schema, options);
            return { schema: resolved as TSchema };
        }
        return { schema: schema as TSchema };
    }
    const remote = await loadRemoteSchemaInput(schema, options);
    return { schema: remote.schema as TSchema, remote };
}

/**
 * Async variant of `createConfigEngine` that accepts remote schema inputs
 * (JSON/YAML/JSONC/TOML over HTTP(S)) with format fallbacks and safety guards.
 */
export async function createConfigEngineAsync<
    const TSchema extends ConfigSchema = ConfigSchema,
    TConfig = InferConfig<TSchema>,
>(options: ConfigEngineAsyncOptions<TSchema>): Promise<ConfigEngine<TSchema, TConfig>> {
    const { schema, remote: remoteOptions, refs, ...rest } = options;
    const resolved = await resolveConfigSchemaInput(schema, { ...remoteOptions, ...refs });
    const engine = createConfigEngine<TSchema, TConfig>({
        ...rest,
        schema: resolved.schema,
    } as ConfigEngineOptions<TSchema>);
    return resolved.remote ? Object.assign(engine, { remote: resolved.remote }) : engine;
}

/**
 * Async variant of `createSchemaConverter` that accepts remote schema inputs.
 */
export async function createSchemaConverterAsync(
    input: unknown,
    options: SchemaConversionOptions = {},
    remoteOptions?: RemoteSchemaInputOptions
): Promise<SchemaConverter> {
    const mergedRemote: RemoteSchemaInputOptions = { ...options, ...remoteOptions };
    let source = input;
    if (isRemoteSchemaInput(input)) {
        const loaded = await loadRemoteSchemaInput(input, mergedRemote);
        source = loaded.schema;
    } else if (
        (mergedRemote.externalRefs === 'resolve' || options.externalRefs === 'resolve') &&
        shouldResolveExternalRefs(input)
    ) {
        source = await resolveSchemaRefs(input, {
            ...mergedRemote,
            externalRefs: 'resolve',
        });
    }
    return createSchemaConverter(source, options);
}
