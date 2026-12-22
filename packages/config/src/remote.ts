/** Public remote schema input facade: parsing, loading, ref resolution and types. */

import { resolveSchemaRefs } from './refs.js';
import { loadRemoteDocumentRaw } from './remote-fetch.js';
import { resolveRemoteSource } from './remote-types.js';
import type {
    LoadedRemoteSchemaInput,
    RemoteSchemaInput,
    RemoteSchemaInputOptions,
} from './remote-types.js';

export * from './remote-types.js';
export * from './remote-parse.js';
export { resolveSchemaRefs } from './refs.js';
export type { RemoteSchemaInputOptions as ResolveSchemaRefsOptions } from './remote-types.js';

/**
 * Fetch and parse a remote schema input with format detection/fallbacks,
 * optional external `$ref` resolution and security guards.
 */
export async function loadRemoteSchemaInput(
    source: RemoteSchemaInput,
    options: RemoteSchemaInputOptions = {}
): Promise<LoadedRemoteSchemaInput> {
    const mergedOptions = resolveRemoteSource(source, options).options;
    const raw = await loadRemoteDocumentRaw(source, options);
    let schema = raw.schema;
    if (raw.format === 'graphql' && typeof schema === 'string') {
        schema = {
            __dbxSchema: true,
            format: 'graphql',
            value: schema,
        };
    } else if (mergedOptions.externalRefs === 'resolve') {
        schema = await resolveSchemaRefs(schema, {
            ...mergedOptions,
            baseUrl: mergedOptions.baseUrl ?? raw.finalUrl,
        });
    }
    return { ...raw, schema };
}

/** Fetch and parse a remote schema input, returning only the parsed schema value. */
export async function fetchRemoteSchemaInput(
    source: RemoteSchemaInput,
    options: RemoteSchemaInputOptions = {}
): Promise<unknown> {
    return (await loadRemoteSchemaInput(source, options)).schema;
}

/** Alias for {@link fetchRemoteSchemaInput}. */
export const parseRemoteSchemaInput = fetchRemoteSchemaInput;
