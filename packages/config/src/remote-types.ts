import type { ExternalRefOptions } from './types/json-schema.js';

export type SchemaInputFormat = 'json' | 'yaml' | 'jsonc' | 'toml' | 'graphql';

/** The default format fallback order tried when auto-detecting remote/local schema text. */
export const DEFAULT_SCHEMA_INPUT_FORMATS: readonly SchemaInputFormat[] = [
    'json',
    'jsonc',
    'yaml',
    'toml',
];

/** Default safety limits. */
export const DEFAULT_REMOTE_SCHEMA_MAX_BYTES = 5 * 1024 * 1024;
export const DEFAULT_REMOTE_SCHEMA_TIMEOUT_MS = 15_000;
export const DEFAULT_REMOTE_SCHEMA_MAX_REDIRECTS = 5;
export const DEFAULT_REMOTE_SCHEMA_MAX_DEPTH = 100;
export const DEFAULT_REMOTE_SCHEMA_MAX_NODES = 200_000;

/** Options for parsing schema text/content (remote or local). */
export interface SchemaTextParseOptions {
    /**
     * Force a specific format. When omitted/`'auto'`, format hints from the
     * content type, URL extension or file name are tried first, followed by the
     * `formats` fallback list.
     */
    format?: SchemaInputFormat | 'auto';
    /** Fallback formats to try in order when auto-detecting. */
    formats?: readonly SchemaInputFormat[];
    /** Source URL (used for extension and error labels). */
    url?: string | URL;
    /** Source file name/path (used for extension hints). */
    fileName?: string;
    /** Content-Type header value (used for media-type hints). */
    contentType?: string | null;
    /** Maximum UTF-8 byte size of schema content. @default 5 MiB */
    maxBytes?: number;
    /** Maximum nesting depth of the parsed value. @default 100 */
    maxDepth?: number;
    /** Maximum number of parsed values/containers. @default 200000 */
    maxNodes?: number;
}

/** Fetch implementation accepted by the remote loader. */
export type SchemaFetch = (input: string | URL, init?: RequestInit) => Promise<Response>;

/** Security and parsing options for remote schema inputs. */
export interface RemoteSchemaInputOptions extends SchemaTextParseOptions, ExternalRefOptions {
    /** Custom fetch implementation (defaults to global `fetch`). */
    fetch?: SchemaFetch;
    /** Extra request headers (header-injection guarded). */
    headers?: Record<string, string>;
    /** Request timeout in milliseconds. Use `0` to disable. @default 15000 */
    timeoutMs?: number;
    /** Maximum number of redirects to follow. @default 5 */
    maxRedirects?: number;
    /** Follow HTTP redirects (each redirect target is re-validated). @default true */
    followRedirects?: boolean;
    /** Allowed URL protocols (default only `https:`). */
    allowedProtocols?: readonly string[];
    /** Allow `http:` in addition to the default HTTPS-only policy. @default false */
    allowHttp?: boolean;
    /** Allowed hostnames: exact entries or `*.example.com` wildcards, or a predicate. */
    allowedHosts?: readonly string[] | ((hostname: string, url: URL) => boolean | Promise<boolean>);
    /** Allow loopback/private/link-local hosts (blocked by default for SSRF safety). */
    allowPrivateHosts?: boolean;
    /** Custom URL validator called for the initial URL and every redirect target. */
    validateUrl?: (
        url: URL,
        context: { redirect: boolean; redirectCount: number }
    ) => void | boolean | Promise<void | boolean>;
    /** Optional caller abort signal. */
    signal?: AbortSignal;
}

/** A branded remote schema input usable with async config factory/engine wrappers. */
export interface RemoteSchemaInputDescriptor {
    readonly __dbxRemoteSchema: true;
    readonly url: string | URL;
    readonly options?: RemoteSchemaInputOptions;
}

/** A remote schema source accepted by remote loaders. */
export type RemoteSchemaInput = string | URL | RemoteSchemaInputDescriptor;

/** Metadata returned by {@link loadRemoteSchemaInput}. */
export interface LoadedRemoteSchemaInput {
    /** The parsed schema value. */
    schema: unknown;
    /** The requested URL. */
    url: string;
    /** The final URL after redirects. */
    finalUrl: string;
    /** HTTP status code. */
    status: number;
    /** Response content type, when provided. */
    contentType?: string;
    /** The format that successfully parsed the content. */
    format: SchemaInputFormat;
    /** Decompressed response size in bytes. */
    bytes: number;
    /** Number of redirects followed. */
    redirects: number;
    /** Response headers as a plain record. */
    headers: Record<string, string>;
}

/** Error raised by remote schema input loading/parsing. */
export class RemoteSchemaInputError extends Error {
    readonly code: string;
    readonly url?: string;
    readonly status?: number;

    constructor(
        message: string,
        options: { code?: string; url?: string; status?: number; cause?: unknown } = {}
    ) {
        super(message, options.cause !== undefined ? { cause: options.cause } : undefined);
        this.name = 'RemoteSchemaInputError';
        this.code = options.code ?? 'REMOTE_SCHEMA_INPUT_ERROR';
        this.url = options.url;
        this.status = options.status;
    }
}

/** Error raised when schema text cannot be parsed in any candidate format. */
export class SchemaParseError extends Error {
    readonly code: string;
    readonly source?: string;
    readonly attempts: Array<{ format: SchemaInputFormat; message: string }>;

    constructor(
        message: string,
        options: {
            code?: string;
            source?: string;
            attempts?: Array<{ format: SchemaInputFormat; message: string }>;
            cause?: unknown;
        } = {}
    ) {
        super(message, options.cause !== undefined ? { cause: options.cause } : undefined);
        this.name = 'SchemaParseError';
        this.code = options.code ?? 'SCHEMA_PARSE_ERROR';
        this.source = options.source;
        this.attempts = options.attempts ?? [];
    }
}

/** Error raised when a remote input is passed to a synchronous API. */
export function remoteInputRequiresAsyncError(input: unknown): RemoteSchemaInputError {
    const url = isRemoteSchemaInput(input)
        ? input instanceof URL
            ? input.href
            : typeof input === 'string'
              ? input
              : input.url instanceof URL
                ? input.url.href
                : input.url
        : undefined;
    return new RemoteSchemaInputError(
        'Remote schema inputs require an async API: use `createConfigEngineAsync`, `createSchemaConverterAsync` or `loadRemoteSchemaInput`/`fetchRemoteSchemaInput`.',
        { code: 'REMOTE_INPUT_REQUIRES_ASYNC', ...(url ? { url } : {}) }
    );
}

/** Whether a value is a remote schema input (URL, URL string or `remoteSchema()` descriptor). */
export function isRemoteSchemaInput(value: unknown): value is RemoteSchemaInput {
    if (typeof value === 'string') return /^https?:\/\//i.test(value.trim());
    if (value instanceof URL) return true;
    if (typeof value === 'object' && value !== null) {
        const descriptor = value as Partial<RemoteSchemaInputDescriptor>;
        return (
            descriptor.__dbxRemoteSchema === true &&
            (typeof descriptor.url === 'string' || descriptor.url instanceof URL)
        );
    }
    return false;
}

/** Whether a value is an explicit schema-input wrapper. */
function isSchemaInputWrapperValue(value: object): value is { value: unknown } {
    return '__dbxSchema' in value && 'value' in value;
}

/** Guard synchronous schema APIs against remote inputs. */
export function assertNotRemoteSchemaInput(value: unknown): void {
    if (isRemoteSchemaInput(value)) throw remoteInputRequiresAsyncError(value);
    if (Array.isArray(value)) {
        for (const item of value) assertNotRemoteSchemaInput(item);
        return;
    }
    if (
        value !== null &&
        typeof value === 'object' &&
        !(value instanceof URL) &&
        isSchemaInputWrapperValue(value)
    ) {
        assertNotRemoteSchemaInput(value.value);
    }
}

/** Create a branded remote schema input descriptor. */
export function remoteSchema(
    url: string | URL,
    options?: RemoteSchemaInputOptions
): RemoteSchemaInputDescriptor {
    return {
        __dbxRemoteSchema: true,
        url,
        ...(options ? { options } : {}),
    };
}

export function toUrl(value: string | URL): URL {
    if (value instanceof URL) return new URL(value.href);
    const raw = String(value).trim();
    try {
        return new URL(raw);
    } catch (error) {
        throw new RemoteSchemaInputError(`Invalid remote schema URL: ${raw}`, {
            code: 'INVALID_URL',
            url: raw,
            cause: error,
        });
    }
}

export function resolveRemoteSource(
    source: RemoteSchemaInput,
    options: RemoteSchemaInputOptions
): { url: URL; options: RemoteSchemaInputOptions } {
    if (typeof source === 'object' && !(source instanceof URL)) {
        const descriptor = source as RemoteSchemaInputDescriptor;
        if (descriptor.__dbxRemoteSchema) {
            return {
                url: toUrl(descriptor.url),
                options: { ...descriptor.options, ...options },
            };
        }
    }
    return { url: toUrl(source as string | URL), options };
}
