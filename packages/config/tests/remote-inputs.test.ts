import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import * as cliApi from '../src/cli/index.js';
import * as generatorsApi from '../src/generators/index.js';
import * as rootApi from '../src/index.js';
import {
    createConfigEngine,
    createConfigEngineAsync,
    createSchemaConverter,
    createSchemaConverterAsync,
    fetchRemoteSchemaInput,
    isRemoteSchemaInput,
    loadRemoteSchemaInput,
    parseConfig,
    parseRemoteSchemaInput,
    parseSchemaContent,
    parseSchemaText,
    remoteSchema,
    RemoteSchemaInputError,
    SchemaParseError,
    stripJsonComments,
} from '../src/index.js';
import type { SchemaFetch } from '../src/index.js';

const tempDirs: string[] = [];

function tempDir(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dbx-remote-schema-'));
    tempDirs.push(dir);
    return dir;
}

afterEach(() => {
    while (tempDirs.length > 0) {
        fs.rmSync(tempDirs.pop()!, { recursive: true, force: true });
    }
});

function response(body: string | null, init: ResponseInit = {}): Response {
    return new Response(body, init);
}

function jsonResponse(value: unknown, init: ResponseInit = {}): Response {
    return new Response(JSON.stringify(value), {
        status: 200,
        ...init,
        headers: { 'content-type': 'application/json', ...init.headers },
    });
}

function mockFetch(
    handler: (url: string, init: RequestInit) => Response | Promise<Response>
): SchemaFetch {
    return async (input, init) => handler(String(input), init ?? {});
}

const remoteOpenApiYaml = `openapi: 3.2.0
info:
  title: Remote API
  version: 1.0.0
paths: {}
components:
  schemas:
    Config:
      type: object
      required: [port]
      additionalProperties: false
      properties:
        port:
          type: integer
          default: 3000
          description: Remote port
          x-envName: APP_PORT
          x-cliFlag: --port
        name:
          type: string
          default: remote
`;

describe('remote schema text parsing', () => {
    it('parses JSON, YAML, JSONC and buffers with BOM', () => {
        expect(parseSchemaText('{"a":1}', { format: 'json' })).toEqual({ a: 1 });
        expect(parseSchemaText('type: object\nproperties:\n  a:\n    type: string')).toEqual({
            type: 'object',
            properties: { a: { type: 'string' } },
        });
        expect(
            parseSchemaText('{ // comment\n "a": 1, /* block */ }', { format: 'jsonc' })
        ).toEqual({ a: 1 });
        expect(stripJsonComments('{"a":"// not a comment", "b": [1, 2,],}')).toBe(
            '{"a":"// not a comment", "b": [1, 2]}'
        );
        expect(parseSchemaContent(new Uint8Array([0xef, 0xbb, 0xbf, 0x7b, 0x7d]))).toEqual({});
        expect(
            parseSchemaContent(new TextEncoder().encode('{"a":2}'), {
                fileName: 'schema.json',
            })
        ).toEqual({ a: 2 });
    });

    it('uses hints and falls back across formats', () => {
        const yamlSchema = 'type: object\nproperties:\n  value:\n    type: string\n';
        // Hint says JSON, but the body is YAML: JSON fails and YAML fallback succeeds.
        expect(
            parseSchemaText(yamlSchema, {
                contentType: 'application/json',
                url: 'https://example.com/schema.json',
            })
        ).toEqual({ type: 'object', properties: { value: { type: 'string' } } });
        // No content type, no extension: sniffing/fallback handles JSON and YAML.
        expect(parseSchemaText('{"type":"string"}')).toEqual({ type: 'string' });
        expect(parseSchemaText(yamlSchema)).toEqual({
            type: 'object',
            properties: { value: { type: 'string' } },
        });
        // JSONC comments fall back from a .json hint to JSONC.
        expect(
            parseSchemaText('{ /* c */ "type": "string", }', { fileName: 'schema.json' })
        ).toEqual({ type: 'string' });
        // Explicit format is strict.
        expect(() => parseSchemaText('type: string', { format: 'json' })).toThrow(SchemaParseError);
    });

    it('reports parse failures with attempts and guards empty/limits', () => {
        try {
            parseSchemaText('{ broken', { format: 'json', url: 'https://example.com/x.json' });
            throw new Error('expected parse failure');
        } catch (error) {
            expect(error).toBeInstanceOf(SchemaParseError);
            const parseError = error as SchemaParseError;
            expect(parseError.code).toBe('SCHEMA_PARSE_ERROR');
            expect(parseError.source).toBe('https://example.com/x.json');
            expect(parseError.attempts[0]?.format).toBe('json');
        }
        expect(() => parseSchemaText('   ')).toThrow(/empty/i);
        expect(() => parseSchemaText('{"a":1}', { maxBytes: 2 })).toThrow(/too large/i);
        expect(() =>
            parseSchemaText('{"a":{"b":{"c":{"d":1}}}}', { format: 'json', maxDepth: 2 })
        ).toThrow(/maxDepth/);
        expect(() => parseSchemaText('[1,2,3,4]', { format: 'json', maxNodes: 3 })).toThrow(
            /maxNodes/
        );
    });

    it('strips dangerous prototype keys from parsed input', () => {
        const parsed = parseSchemaText(
            '{"__proto__":{"polluted":true},"constructor":{"prototype":{"x":1}},"ok":true}',
            { format: 'json' }
        ) as Record<string, unknown>;
        expect(parsed).toEqual({ ok: true });
        expect(Object.prototype.hasOwnProperty.call(parsed, '__proto__')).toBe(false);
        expect(({} as { polluted?: boolean }).polluted).toBeUndefined();
    });

    it('reports unavailable TOML parser cleanly', () => {
        // TOML is optional and only works when a TOML parser package is installed.
        try {
            const parsed = parseSchemaText('a = 1', { format: 'toml' });
            expect(parsed).toEqual({ a: 1 });
        } catch (error) {
            expect(error).toBeInstanceOf(SchemaParseError);
            expect((error as SchemaParseError).code).toBe('SCHEMA_FORMAT_UNAVAILABLE');
        }
    });
});

describe('remote schema loading and security guards', () => {
    it('loads YAML with metadata and fetches JSON fallbacks', async () => {
        const fetch = mockFetch((url, init) => {
            expect(url).toBe('https://example.com/schema.yaml');
            expect((init.headers as Record<string, string>).accept).toContain('application/yaml');
            return response(remoteOpenApiYaml, {
                status: 200,
                headers: { 'content-type': 'application/yaml' },
            });
        });
        const loaded = await loadRemoteSchemaInput('https://example.com/schema.yaml', { fetch });
        expect(loaded.format).toBe('yaml');
        expect(loaded.url).toBe('https://example.com/schema.yaml');
        expect(loaded.finalUrl).toBe('https://example.com/schema.yaml');
        expect(loaded.status).toBe(200);
        expect(loaded.contentType).toContain('application/yaml');
        expect(loaded.bytes).toBeGreaterThan(0);
        expect(loaded.redirects).toBe(0);
        expect((loaded.schema as { openapi: string }).openapi).toBe('3.2.0');
        expect(await fetchRemoteSchemaInput('https://example.com/schema.yaml', { fetch })).toEqual(
            loaded.schema
        );
        expect(await parseRemoteSchemaInput('https://example.com/schema.yaml', { fetch })).toEqual(
            loaded.schema
        );

        const fallbackFetch = mockFetch(() =>
            response('type: object\nproperties:\n  value:\n    type: string\n', {
                status: 200,
                headers: { 'content-type': 'application/json' },
            })
        );
        const fallback = await loadRemoteSchemaInput('https://example.com/schema.json', {
            fetch: fallbackFetch,
        });
        expect(fallback.format).toBe('yaml');
        expect(fallback.schema).toEqual({
            type: 'object',
            properties: { value: { type: 'string' } },
        });
    });

    it('recursively follows validated redirects and enforces redirect limits', async () => {
        const visited: string[] = [];
        const fetch = mockFetch((url, init) => {
            visited.push(url);
            expect(init.redirect).toBe('manual');
            if (url === 'https://example.com/start') {
                return response(null, {
                    status: 302,
                    headers: { location: '/middle' },
                });
            }
            if (url === 'https://example.com/middle') {
                return response(null, {
                    status: 301,
                    headers: { location: 'https://cdn.example.com/schema.json' },
                });
            }
            return jsonResponse({ type: 'string' });
        });
        const loaded = await loadRemoteSchemaInput('https://example.com/start', {
            fetch,
            allowedHosts: ['example.com', 'cdn.example.com'],
        });
        expect(visited).toEqual([
            'https://example.com/start',
            'https://example.com/middle',
            'https://cdn.example.com/schema.json',
        ]);
        expect(loaded.redirects).toBe(2);
        expect(loaded.finalUrl).toBe('https://cdn.example.com/schema.json');
        expect(loaded.format).toBe('json');

        const tooManyFetch = mockFetch(() =>
            response(null, { status: 302, headers: { location: 'https://example.com/loop' } })
        );
        await expect(
            loadRemoteSchemaInput('https://example.com/start', {
                fetch: tooManyFetch,
                maxRedirects: 1,
            })
        ).rejects.toMatchObject({ code: 'TOO_MANY_REDIRECTS' });

        const noFollow = mockFetch(() =>
            response(null, { status: 302, headers: { location: 'https://example.com/next' } })
        );
        await expect(
            loadRemoteSchemaInput('https://example.com/start', {
                fetch: noFollow,
                followRedirects: false,
            })
        ).rejects.toMatchObject({ code: 'REDIRECT_NOT_FOLLOWED' });

        await expect(
            loadRemoteSchemaInput('https://example.com/start', {
                fetch: mockFetch(() => response(null, { status: 302 })),
            })
        ).rejects.toMatchObject({ code: 'INVALID_REDIRECT' });

        // A redirect target is re-validated against protocol/private-host guards.
        const redirectToHttp = mockFetch(() =>
            response(null, { status: 302, headers: { location: 'http://example.com/schema.json' } })
        );
        await expect(
            loadRemoteSchemaInput('https://example.com/start', { fetch: redirectToHttp })
        ).rejects.toMatchObject({ code: 'DISALLOWED_PROTOCOL' });

        const redirectToPrivate = mockFetch(() =>
            response(null, {
                status: 302,
                headers: { location: 'https://127.0.0.1/schema.json' },
            })
        );
        await expect(
            loadRemoteSchemaInput('https://example.com/start', { fetch: redirectToPrivate })
        ).rejects.toMatchObject({ code: 'PRIVATE_HOST_BLOCKED' });
    });

    it('blocks unsafe protocols, credentials, private hosts and disallowed hosts', async () => {
        const fetch = vi.fn(mockFetch(() => jsonResponse({ type: 'string' })));
        await expect(
            loadRemoteSchemaInput('http://example.com/schema.json', { fetch })
        ).rejects.toMatchObject({ code: 'DISALLOWED_PROTOCOL' });
        expect(fetch).not.toHaveBeenCalled();

        for (const blocked of [
            'https://localhost/schema.json',
            'https://127.0.0.1/schema.json',
            'https://10.0.0.8/schema.json',
            'https://192.168.1.2/schema.json',
            'https://169.254.169.254/latest/meta-data',
            'https://[::1]/schema.json',
            'https://metadata.google.internal/schema.json',
        ]) {
            await expect(loadRemoteSchemaInput(blocked, { fetch })).rejects.toMatchObject({
                code: 'PRIVATE_HOST_BLOCKED',
            });
        }
        await expect(
            loadRemoteSchemaInput('https://user:pass@example.com/schema.json', { fetch })
        ).rejects.toMatchObject({ code: 'CREDENTIALS_NOT_ALLOWED' });
        await expect(
            loadRemoteSchemaInput('https://example.com/schema.json', {
                fetch,
                allowedHosts: ['*.allowed.example'],
            })
        ).rejects.toMatchObject({ code: 'HOST_NOT_ALLOWED' });

        // Explicit opt-ins allow HTTP and private hosts for development.
        const devFetch = mockFetch(() => jsonResponse({ type: 'string' }));
        await expect(
            loadRemoteSchemaInput('http://127.0.0.1:8080/schema.json', {
                fetch: devFetch,
                allowHttp: true,
                allowPrivateHosts: true,
            })
        ).resolves.toMatchObject({ finalUrl: 'http://127.0.0.1:8080/schema.json' });

        const validateUrl = vi.fn(() => false);
        await expect(
            loadRemoteSchemaInput('https://example.com/schema.json', {
                fetch,
                validateUrl,
            })
        ).rejects.toMatchObject({ code: 'URL_REJECTED' });
        expect(validateUrl).toHaveBeenCalledTimes(1);
        expect(isRemoteSchemaInput('https://example.com/schema.json')).toBe(true);
        expect(isRemoteSchemaInput(remoteSchema('https://example.com/schema.json'))).toBe(true);
        expect(isRemoteSchemaInput('{"type":"object"}')).toBe(false);
    });

    it('rejects invalid headers, HTTP errors, empty bodies and oversized bodies', async () => {
        const fetch = mockFetch(() => jsonResponse({ type: 'string' }));
        await expect(
            loadRemoteSchemaInput('https://example.com/schema.json', {
                fetch,
                headers: { 'bad name': 'x' },
            })
        ).rejects.toMatchObject({ code: 'INVALID_HEADER' });
        await expect(
            loadRemoteSchemaInput('https://example.com/schema.json', {
                fetch,
                headers: { 'x-test': 'a\nb' },
            })
        ).rejects.toMatchObject({ code: 'INVALID_HEADER' });

        const notFound = mockFetch(() => response('not found', { status: 404 }));
        await expect(
            loadRemoteSchemaInput('https://example.com/missing.json', { fetch: notFound })
        ).rejects.toMatchObject({ code: 'HTTP_ERROR', status: 404 });

        const empty = mockFetch(() => response('', { status: 200 }));
        await expect(
            loadRemoteSchemaInput('https://example.com/empty.json', { fetch: empty })
        ).rejects.toMatchObject({ code: 'EMPTY_SCHEMA_INPUT' });

        const declaredLarge = mockFetch(() =>
            response('{"type":"string"}', {
                status: 200,
                headers: {
                    'content-type': 'application/json',
                    'content-length': '1000',
                },
            })
        );
        await expect(
            loadRemoteSchemaInput('https://example.com/large.json', {
                fetch: declaredLarge,
                maxBytes: 10,
            })
        ).rejects.toMatchObject({ code: 'MAX_BYTES_EXCEEDED' });

        const stream = new ReadableStream<Uint8Array>({
            start(controller) {
                controller.enqueue(new TextEncoder().encode('{"type":"'));
                controller.enqueue(new TextEncoder().encode('string"}'));
                controller.close();
            },
        });
        const streamedLarge = mockFetch(
            () =>
                new Response(stream, {
                    status: 200,
                    headers: { 'content-type': 'application/json' },
                })
        );
        await expect(
            loadRemoteSchemaInput('https://example.com/stream.json', {
                fetch: streamedLarge,
                maxBytes: 5,
            })
        ).rejects.toMatchObject({ code: 'MAX_BYTES_EXCEEDED' });
    });

    it('enforces timeouts and caller abort signals', async () => {
        const hangingFetch: SchemaFetch = (_url, init) =>
            new Promise((_resolve, reject) => {
                const signal = init?.signal;
                if (signal?.aborted) {
                    reject(signal.reason ?? new Error('aborted'));
                    return;
                }
                signal?.addEventListener(
                    'abort',
                    () => reject(signal.reason ?? new Error('aborted')),
                    { once: true }
                );
            });
        await expect(
            loadRemoteSchemaInput('https://example.com/slow.json', {
                fetch: hangingFetch,
                timeoutMs: 20,
            })
        ).rejects.toMatchObject({ code: 'REMOTE_TIMEOUT' });

        const abort = new AbortController();
        const pending = loadRemoteSchemaInput('https://example.com/slow.json', {
            fetch: hangingFetch,
            signal: abort.signal,
            timeoutMs: 0,
        });
        abort.abort(new Error('cancelled'));
        await expect(pending).rejects.toMatchObject({ code: 'REMOTE_ABORTED' });
    });
});

describe('async config factory/engine with remote inputs', () => {
    it('loads a remote OpenAPI YAML input, codegens types and parses config', async () => {
        const fetch = mockFetch(url => {
            if (url === 'https://example.com/api/openapi.yaml') {
                return response(remoteOpenApiYaml, {
                    status: 200,
                    headers: { 'content-type': 'application/yaml' },
                });
            }
            throw new Error(`unexpected URL ${url}`);
        });
        const outputDir = tempDir();
        const factory = await createConfigEngineAsync({
            schema: remoteSchema('https://example.com/api/openapi.yaml', {
                fetch,
                headers: { authorization: 'Bearer test' },
            }),
            types: { outputDir, extension: 'ts' },
            envPrefix: 'APP_',
        });
        expect(factory.remote?.format).toBe('yaml');
        expect(factory.remote?.finalUrl).toBe('https://example.com/api/openapi.yaml');
        expect(factory.typeFiles.config).toContain('export interface ConfigConfig');
        expect(fs.existsSync(path.join(outputDir, 'config.ts'))).toBe(true);

        const parsed = factory.parse({ port: 4000 });
        expect(parsed).toEqual({ port: 4000, name: 'remote' });
        const fromEnv = factory.parseEnv({ APP_PORT: '5000' });
        expect(fromEnv).toEqual({ port: 5000, name: 'remote' });
        const port = factory.collect().find(def => def.path === 'port');
        expect(port?.description).toBe('Remote port');
        expect(port?.cliFlag).toBe('--port');

        // Remote options can also be passed via the wrapper options.
        const engine = await createConfigEngineAsync({
            schema: 'https://example.com/api/openapi.yaml',
            remote: { fetch },
            envPrefix: 'APP_',
        });
        expect(engine.remote?.format).toBe('yaml');
        expect(engine.collect().some(def => def.path === 'port')).toBe(true);

        const converter = await createSchemaConverterAsync(
            'https://example.com/api/openapi.yaml',
            {},
            { fetch }
        );
        expect(converter.toZod().safeParse({ port: 1234 }).success).toBe(true);
    });

    it('loads remote JSON Schema YAML inputs with config metadata', async () => {
        const schemaYaml = `type: object
required: [port]
additionalProperties: false
properties:
  port:
    type: integer
    default: 3000
    description: Port from remote JSON Schema
    x-envName: APP_PORT
    x-cliFlag: --port
`;
        const fetch = mockFetch(() =>
            response(schemaYaml, {
                status: 200,
                headers: { 'content-type': 'application/yaml' },
            })
        );
        const factory = await createConfigEngineAsync({
            schema: remoteSchema('https://example.com/schemas/config.yaml', { fetch }),
            types: true,
            envPrefix: 'APP_',
        });
        expect(factory.remote?.format).toBe('yaml');
        expect(factory.typeFiles.config).toContain('port?: number');
        expect(factory.parse({})).toEqual({ port: 3000 });
        const port = factory.collect().find(def => def.path === 'port');
        expect(port?.description).toBe('Port from remote JSON Schema');
        expect(port?.name).toBe('APP_PORT');
        expect(port?.cliFlag).toBe('--port');

        // Non-HTTP URL objects are rejected by the protocol guard.
        await expect(
            loadRemoteSchemaInput(new URL('file:///tmp/schema.yaml'), { fetch })
        ).rejects.toMatchObject({ code: 'DISALLOWED_PROTOCOL' });
    });

    it('works with local inputs through the async wrappers', async () => {
        const factory = await createConfigEngineAsync({
            schema: {
                type: 'object',
                properties: { port: { type: 'integer', default: 3000 } },
                additionalProperties: false,
            },
        });
        expect(factory.parse({})).toEqual({ port: 3000 });
        expect(factory.remote).toBeUndefined();
        const engine = await createConfigEngineAsync({
            schema: { type: 'object', properties: { port: { type: 'integer', default: 3000 } } },
        });
        expect(engine.collect().some(def => def.path === 'port')).toBe(true);
    });

    it('rejects remote inputs in synchronous APIs with a clear error', () => {
        const source = remoteSchema('https://example.com/schema.yaml');
        expect(() => createConfigEngine({ schema: source as never })).toThrow(/async/i);
        expect(() => createSchemaConverter(source as never)).toThrow(RemoteSchemaInputError);
        expect(() => parseConfig(source as never, {})).toThrow(RemoteSchemaInputError);
        try {
            createConfigEngine({ schema: source as never });
        } catch (error) {
            expect((error as RemoteSchemaInputError).code).toBe('REMOTE_INPUT_REQUIRES_ASYNC');
        }
    });
});

describe('public API availability', () => {
    it('exports remote parsers and async wrappers from all config API entry points', () => {
        for (const api of [rootApi, cliApi, generatorsApi] as Array<Record<string, unknown>>) {
            expect(typeof api.parseSchemaText).toBe('function');
            expect(typeof api.parseSchemaContent).toBe('function');
            expect(typeof api.loadRemoteSchemaInput).toBe('function');
            expect(typeof api.fetchRemoteSchemaInput).toBe('function');
            expect(typeof api.parseRemoteSchemaInput).toBe('function');
            expect(typeof api.remoteSchema).toBe('function');
            expect(typeof api.isRemoteSchemaInput).toBe('function');
            expect(typeof api.createConfigEngineAsync).toBe('function');
            expect(api.createConfigFactory).toBeUndefined();
            expect(api.createConfigFactoryAsync).toBeUndefined();
            expect(typeof api.createSchemaConverterAsync).toBe('function');
        }
    });
});
