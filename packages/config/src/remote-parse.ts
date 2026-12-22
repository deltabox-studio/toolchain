/** Schema text/content format detection, fallback parsing and sanitization. */

import { createRequire } from 'node:module';

import { parseGraphQLSchema } from './convert/graphql.js';
import { parseYamlSource } from './loader/import.js';
import {
    DEFAULT_REMOTE_SCHEMA_MAX_BYTES,
    DEFAULT_REMOTE_SCHEMA_MAX_DEPTH,
    DEFAULT_REMOTE_SCHEMA_MAX_NODES,
    DEFAULT_SCHEMA_INPUT_FORMATS,
    SchemaParseError,
} from './remote-types.js';
import type { SchemaInputFormat, SchemaTextParseOptions } from './remote-types.js';
function formatFromContentType(value: string | null | undefined): SchemaInputFormat | undefined {
    if (!value) return undefined;
    const mime = value.split(';')[0]!.trim().toLowerCase();
    if (mime === 'application/jsonc' || mime === 'text/jsonc') return 'jsonc';
    if (mime.endsWith('+json') || mime === 'application/json' || mime === 'text/json') {
        return 'json';
    }
    if (
        mime.endsWith('+yaml') ||
        mime === 'application/yaml' ||
        mime === 'text/yaml' ||
        mime === 'application/x-yaml' ||
        mime === 'text/x-yaml'
    ) {
        return 'yaml';
    }
    if (mime === 'application/toml' || mime === 'text/toml') return 'toml';
    if (
        mime === 'application/graphql' ||
        mime === 'application/graphql-schema' ||
        mime === 'text/graphql'
    ) {
        return 'graphql';
    }
    return undefined;
}

function formatFromPath(value: string | URL | undefined): SchemaInputFormat | undefined {
    if (!value) return undefined;
    let pathname: string;
    if (value instanceof URL) pathname = value.pathname;
    else {
        const raw = value.trim();
        if (/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) {
            try {
                pathname = new URL(raw).pathname;
            } catch {
                return undefined;
            }
        } else {
            pathname = raw.split(/[?#]/)[0]!;
        }
    }
    const lower = pathname.toLowerCase();
    if (lower.endsWith('.jsonc')) return 'jsonc';
    if (lower.endsWith('.json')) return 'json';
    if (lower.endsWith('.yaml') || lower.endsWith('.yml')) return 'yaml';
    if (lower.endsWith('.toml')) return 'toml';
    if (lower.endsWith('.graphql') || lower.endsWith('.gql')) return 'graphql';
    return undefined;
}

function candidateFormats(text: string, options: SchemaTextParseOptions): SchemaInputFormat[] {
    if (options.format && options.format !== 'auto') return [options.format];
    const candidates: SchemaInputFormat[] = [];
    const add = (format: SchemaInputFormat | undefined): void => {
        if (format && !candidates.includes(format)) candidates.push(format);
    };
    const hint =
        formatFromContentType(options.contentType) ??
        formatFromPath(options.url ?? options.fileName);
    add(hint);
    if (!hint) {
        const trimmed = text.trimStart();
        if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
            add('json');
            add('jsonc');
        } else {
            add('yaml');
        }
    }
    for (const format of options.formats ?? DEFAULT_SCHEMA_INPUT_FORMATS) add(format);
    // Ensure at least the default formats remain as a final fallback.
    for (const format of DEFAULT_SCHEMA_INPUT_FORMATS) add(format);
    return candidates;
}

function stripBom(value: string): string {
    return value.startsWith('\uFEFF') ? value.slice(1) : value;
}

/** Strip JSONC comments and trailing commas without touching string contents. */
export function stripJsonComments(value: string): string {
    let stripped = '';
    let inString = false;
    let escaped = false;
    for (let index = 0; index < value.length; index += 1) {
        const char = value[index]!;
        const next = value[index + 1];
        if (inString) {
            stripped += char;
            if (escaped) escaped = false;
            else if (char === '\\') escaped = true;
            else if (char === '"') inString = false;
            continue;
        }
        if (char === '"') {
            inString = true;
            stripped += char;
            continue;
        }
        if (char === '/' && next === '/') {
            while (index < value.length && value[index] !== '\n' && value[index] !== '\r') {
                index += 1;
            }
            stripped += '\n';
            continue;
        }
        if (char === '/' && next === '*') {
            index += 2;
            while (index < value.length) {
                if (value[index] === '*' && value[index + 1] === '/') {
                    index += 1;
                    break;
                }
                if (value[index] === '\n' || value[index] === '\r') stripped += '\n';
                index += 1;
            }
            stripped += ' ';
            continue;
        }
        stripped += char;
    }
    // Remove trailing commas before `}` or `]` outside strings.
    let out = '';
    inString = false;
    escaped = false;
    for (let index = 0; index < stripped.length; index += 1) {
        const char = stripped[index]!;
        if (inString) {
            out += char;
            if (escaped) escaped = false;
            else if (char === '\\') escaped = true;
            else if (char === '"') inString = false;
            continue;
        }
        if (char === '"') {
            inString = true;
            out += char;
            continue;
        }
        if (char === ',') {
            let lookahead = index + 1;
            while (lookahead < stripped.length && /\s/.test(stripped[lookahead]!)) lookahead += 1;
            const next = stripped[lookahead];
            if (next === '}' || next === ']') continue;
        }
        out += char;
    }
    return out;
}

function tomlParser(mod: unknown): ((value: string) => unknown) | undefined {
    const candidates = [mod, (mod as { default?: unknown } | undefined)?.default];
    for (const candidate of candidates) {
        if (!candidate || typeof candidate !== 'object') continue;
        const parse = (candidate as Record<string, unknown>).parse;
        if (typeof parse === 'function') return parse as (value: string) => unknown;
    }
    return undefined;
}

function parseTomlSource(source: string, label: string): unknown {
    const require = createRequire(import.meta.url);
    for (const name of ['smol-toml', '@iarna/toml', 'toml']) {
        try {
            const parse = tomlParser(require(name));
            if (parse) return parse(source);
        } catch {
            // try the next installed TOML parser
        }
    }
    throw new SchemaParseError(
        `Cannot parse ${label} as TOML; install \`smol-toml\`, \`@iarna/toml\` or \`toml\`, or pass a custom format.`,
        { code: 'SCHEMA_FORMAT_UNAVAILABLE', source: label }
    );
}

function parseWithFormat(text: string, format: SchemaInputFormat, label: string): unknown {
    switch (format) {
        case 'json':
            return JSON.parse(stripBom(text));
        case 'jsonc':
            return JSON.parse(stripBom(stripJsonComments(text)));
        case 'yaml':
            return parseYamlSource(stripBom(text), `YAML schema ${label}`);
        case 'toml':
            return parseTomlSource(stripBom(text), `schema ${label}`);
        case 'graphql': {
            const sdl = stripBom(text);
            parseGraphQLSchema(sdl);
            return sdl;
        }
        default:
            throw new SchemaParseError(`Unsupported schema input format "${String(format)}".`, {
                code: 'UNSUPPORTED_SCHEMA_FORMAT',
                source: label,
            });
    }
}

export function byteLength(value: string): number {
    return new TextEncoder().encode(value).byteLength;
}

function sanitizeParsedValue(
    value: unknown,
    options: { source?: string; maxDepth: number; maxNodes: number }
): unknown {
    const active = new WeakSet<object>();
    let nodes = 0;
    const walk = (node: unknown, depth: number): unknown => {
        if (depth > options.maxDepth) {
            throw new SchemaParseError(`Schema input exceeded maxDepth (${options.maxDepth}).`, {
                code: 'SCHEMA_PARSE_LIMIT_EXCEEDED',
                ...(options.source ? { source: options.source } : {}),
            });
        }
        nodes += 1;
        if (nodes > options.maxNodes) {
            throw new SchemaParseError(`Schema input exceeded maxNodes (${options.maxNodes}).`, {
                code: 'SCHEMA_PARSE_LIMIT_EXCEEDED',
                ...(options.source ? { source: options.source } : {}),
            });
        }
        if (node === null || typeof node !== 'object') return node;
        if (active.has(node)) {
            throw new SchemaParseError('Schema input contains a circular reference.', {
                code: 'SCHEMA_PARSE_LIMIT_EXCEEDED',
                ...(options.source ? { source: options.source } : {}),
            });
        }
        if (node instanceof Date) return new Date(node.getTime());
        active.add(node);
        try {
            if (Array.isArray(node)) {
                return node.map(child => walk(child, depth + 1));
            }
            const proto = Object.getPrototypeOf(node);
            if (proto !== Object.prototype && proto !== null) return node;
            const out: Record<string, unknown> = {};
            for (const [key, child] of Object.entries(node as Record<string, unknown>)) {
                if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
                out[key] = walk(child, depth + 1);
            }
            return out;
        } finally {
            active.delete(node);
        }
    };
    return walk(value, 0);
}

function sourceLabel(options: SchemaTextParseOptions): string | undefined {
    if (options.url instanceof URL) return options.url.href;
    if (typeof options.url === 'string') return options.url;
    return options.fileName;
}

export function parseSchemaTextResult(
    text: string,
    options: SchemaTextParseOptions = {}
): { schema: unknown; format: SchemaInputFormat } {
    if (typeof text !== 'string') {
        throw new SchemaParseError('Schema input content must be a string.', {
            code: 'INVALID_SCHEMA_INPUT',
        });
    }
    const maxBytes = options.maxBytes ?? DEFAULT_REMOTE_SCHEMA_MAX_BYTES;
    const bytes = byteLength(text);
    if (bytes > maxBytes) {
        throw new SchemaParseError(
            `Schema input is too large (${bytes} bytes); maximum is ${maxBytes} bytes.`,
            {
                code: 'SCHEMA_PARSE_LIMIT_EXCEEDED',
                ...(sourceLabel(options) ? { source: sourceLabel(options)! } : {}),
            }
        );
    }
    const label = sourceLabel(options) ?? 'input';
    if (stripBom(text).trim() === '') {
        throw new SchemaParseError('Schema input is empty.', {
            code: 'EMPTY_SCHEMA_INPUT',
            source: label,
        });
    }
    const candidates = candidateFormats(text, options);
    const attempts: Array<{ format: SchemaInputFormat; message: string }> = [];
    for (const format of candidates) {
        let parsed: unknown;
        try {
            parsed = parseWithFormat(text, format, label);
        } catch (error) {
            if (
                options.format &&
                options.format !== 'auto' &&
                error instanceof SchemaParseError &&
                error.code === 'SCHEMA_FORMAT_UNAVAILABLE'
            ) {
                throw error;
            }
            attempts.push({
                format,
                message: error instanceof Error ? error.message : String(error),
            });
            continue;
        }
        const sanitized = sanitizeParsedValue(parsed, {
            source: label,
            maxDepth: options.maxDepth ?? DEFAULT_REMOTE_SCHEMA_MAX_DEPTH,
            maxNodes: options.maxNodes ?? DEFAULT_REMOTE_SCHEMA_MAX_NODES,
        });
        return { schema: sanitized, format };
    }
    throw new SchemaParseError(
        `Unable to parse schema input from ${label} as ${candidates.join(', ')}: ${attempts
            .map(attempt => `${attempt.format}: ${attempt.message}`)
            .join('; ')}`,
        {
            code: 'SCHEMA_PARSE_ERROR',
            source: label,
            attempts,
            cause: attempts.length > 0 ? attempts[0]!.message : undefined,
        }
    );
}

/**
 * Parse schema text in JSON, YAML, JSONC or TOML format with format hints and
 * automatic fallbacks.
 */
export function parseSchemaText(text: string, options: SchemaTextParseOptions = {}): unknown {
    return parseSchemaTextResult(text, options).schema;
}

/** Parse schema content from bytes/buffer/string with the same format fallbacks. */
export function parseSchemaContent(
    content: string | ArrayBuffer | ArrayBufferView | Uint8Array,
    options: SchemaTextParseOptions = {}
): unknown {
    if (typeof content === 'string') return parseSchemaText(content, options);
    const bytes =
        content instanceof Uint8Array
            ? content
            : content instanceof ArrayBuffer
              ? new Uint8Array(content)
              : new Uint8Array(content.buffer, content.byteOffset, content.byteLength);
    const maxBytes = options.maxBytes ?? DEFAULT_REMOTE_SCHEMA_MAX_BYTES;
    if (bytes.byteLength > maxBytes) {
        throw new SchemaParseError(
            `Schema input is too large (${bytes.byteLength} bytes); maximum is ${maxBytes} bytes.`,
            {
                code: 'SCHEMA_PARSE_LIMIT_EXCEEDED',
                ...(sourceLabel(options) ? { source: sourceLabel(options)! } : {}),
            }
        );
    }
    const text = new TextDecoder('utf-8').decode(bytes);
    return parseSchemaText(text, options);
}
