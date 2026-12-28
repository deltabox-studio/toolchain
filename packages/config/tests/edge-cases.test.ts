import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, expectTypeOf, it } from 'vite-plus/test';
import { z } from 'zod';

import { renderConfigSectionsMarkdown } from '../src/generators/markdown-config-file.js';
import { formatTypeListWithLinks } from '../src/generators/markdown-links.js';
import { formatTypeWithLinks, linkifyCodeTokens } from '../src/generators/markdown-links.js';
import {
    collectDefinitions,
    createConfigEngine,
    createConfigEngineAsync,
    createSchemaConverter,
    createSchemaConverterAsync,
    generateConfigMarkdown,
    jsonSchemaToZod,
    loadRemoteSchemaInput,
    normalizeConfigSchema,
    parseEnvConfig,
    resolveSchemaRefs,
    metaOf,
} from '../src/index.js';

const tempDirs: string[] = [];

function tempDir(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dbx-config-edge-'));
    tempDirs.push(dir);
    return dir;
}

afterEach(() => {
    while (tempDirs.length > 0) {
        fs.rmSync(tempDirs.pop()!, { recursive: true, force: true });
    }
});

describe('schema conversion edge cases', () => {
    it('keeps plain objects with schema-like field names plain', () => {
        const schema = {
            project: { type: 'monorepo-root', id: 'p1', items: ['a', 'b'] },
        };
        expect(parseEnvConfig(schema as never, {})).toEqual(schema);
    });

    it('preserves root metadata next to a root $ref', () => {
        const base = z.object({ port: z.number().default(3000) }).meta({ id: 'RootConfig' });
        const withDocs = base.meta({
            description: 'Root description',
            docs: { title: 'Root Title', links: { Port: '#option-port' } },
        });
        const normalized = normalizeConfigSchema({ root: withDocs } as never);
        expect(metaOf(normalized.root as never)).toMatchObject({
            description: 'Root description',
            docs: { title: 'Root Title' },
        });
    });

    it('supports boolean items contains, required unknown keys, tuple rest and prototype deps', () => {
        expect(jsonSchemaToZod({ type: 'array', items: false }).safeParse(['x']).success).toBe(
            false
        );
        expect(jsonSchemaToZod({ type: 'array', contains: false }).safeParse([]).success).toBe(
            false
        );
        expect(jsonSchemaToZod({ type: 'array', contains: true }).safeParse(['x']).success).toBe(
            true
        );
        expect(
            jsonSchemaToZod({
                type: 'object',
                properties: { a: { type: 'string' } },
                required: ['a', 'b'],
            }).safeParse({ a: 'x' }).success
        ).toBe(false);
        expect(
            jsonSchemaToZod({
                type: 'array',
                items: [{ type: 'string' }],
                additionalItems: true,
            }).safeParse(['a', 1]).success
        ).toBe(true);
        expect(
            jsonSchemaToZod({
                type: 'object',
                properties: {},
                dependentRequired: { constructor: ['x'] },
            }).safeParse({}).success
        ).toBe(true);
    });

    it('applies allOf validation and type-less constraints', () => {
        expect(
            jsonSchemaToZod({
                allOf: [{ type: 'object', properties: { a: { type: 'string' } } }],
                additionalProperties: false,
            }).safeParse({ a: 'x', b: 1 }).success
        ).toBe(false);
        expect(
            jsonSchemaToZod({
                type: 'string',
                allOf: [{ minLength: 2 }, { maxLength: 4 }],
            }).safeParse('abc').success
        ).toBe(true);
        expect(jsonSchemaToZod({ minLength: 2 }).safeParse('a').success).toBe(false);
    });

    it('inherits description and metadata through Zod wrapper schemas', () => {
        const schema = z.object({
            port: z.number().describe('HTTP port').optional(),
            host: z.string().describe('Bind host').default('localhost'),
        });
        const defs = collectDefinitions(schema);
        expect(defs.find(def => def.path === 'port')?.description).toBe('HTTP port');
        expect(defs.find(def => def.path === 'host')?.description).toBe('Bind host');
        expect(defs.find(def => def.path === 'host')?.default).toBe('localhost');
    });

    it('writes a JSON Schema node when document is false', () => {
        const schema = z.object({ port: z.number() });
        const engine = createConfigEngine({ schema });
        const document = engine.schema;
        expect(document).toBeDefined();
        const node = createSchemaConverter(schema).toJsonSchema({ document: false });
        expect(node.$schema).toBeUndefined();
        expect(node.type).toBe('object');
    });
});

describe('async local schemas and external refs', () => {
    it('does not corrupt local Zod schemas when externalRefs is resolve', async () => {
        const schema = z.object({ port: z.number().default(3000).meta({ envPath: 'port' }) });
        const engine = await createConfigEngineAsync({
            schema,
            refs: { externalRefs: 'resolve' },
        });
        expect(engine.parseEnv({ APP_PORT: '4000' })).toEqual({ port: 4000 });

        const converter = await createSchemaConverterAsync(schema, {
            externalRefs: 'resolve',
        });
        expect(converter.toZod().safeParse({ port: 5000 }).success).toBe(true);
    });

    it('resolves external refs in a local JSON Schema while keeping local refs', async () => {
        const resolved = (await resolveSchemaRefs(
            {
                type: 'object',
                properties: {
                    local: { $ref: '#/$defs/Local' },
                    remote: { $ref: 'https://example.com/common.yaml#/Thing' },
                },
                $defs: { Local: { type: 'string' } },
            },
            {
                baseUrl: 'https://example.com/config.json',
                fetch: async () =>
                    new Response('{"Thing":{"type":"number"}}', {
                        status: 200,
                        headers: { 'content-type': 'application/json' },
                    }),
            }
        )) as Record<string, unknown>;
        expect(JSON.stringify(resolved)).toContain('#/$defs/Local');
        expect(JSON.stringify(resolved)).toContain('External_common_Thing');
    });
});

describe('engine bound parsing and output roots', () => {
    it('uses engine envPrefix and envPathOf for parse helpers', () => {
        const engine = createConfigEngine({
            schema: z.object({ port: z.number().default(1).meta({ envPath: 'port' }) }),
            envPrefix: 'MYAPP_',
        });
        expect(engine.parseEnv({ MYAPP_PORT: '4000' })).toEqual({ port: 4000 });
        expectTypeOf(engine.parse()).toEqualTypeOf<{ port: number }>();

        const customPath = createConfigEngine({
            schema: z.object({ port: z.number().default(1).meta({ envPath: 'port' }) }),
            envPrefix: 'MYAPP_',
            envPathOf: env => env.replace(/^MYAPP_/, '').toLowerCase(),
        });
        expect(customPath.parseEnv({ MYAPP_PORT: '5000' })).toEqual({ port: 5000 });
    });

    it('resolves relative generate output paths against the engine root', async () => {
        const root = tempDir();
        const engine = createConfigEngine({
            schema: z.object({ port: z.number().default(3000) }),
            root,
        });
        engine.markdown.generate({ outputDir: 'docs' });
        expect(fs.existsSync(path.join(root, 'docs', 'config.md'))).toBe(true);
        engine.types.generate({ outputDir: 'types' });
        expect(fs.existsSync(path.join(root, 'types', 'config.ts'))).toBe(true);
        engine.env.types.generate({ outputDir: 'env-types' });
        expect(fs.existsSync(path.join(root, 'env-types', 'env.ts'))).toBe(true);
        await engine.jsonSchema.generate({ output: 'schema.json' });
        expect(fs.existsSync(path.join(root, 'schema.json'))).toBe(true);
    });
});

describe('markdown template edge cases', () => {
    it('links union type members only when valid', () => {
        const schema = z
            .object({
                catalogs: z.boolean().meta({
                    tsType: 'boolean | ToolchainCatalogsConfig',
                    envName: 'APP_CATALOGS',
                }),
            })
            .meta({
                docs: { links: { ToolchainCatalogsConfig: 'https://example.com/types' } },
            });
        const doc = Object.values(generateConfigMarkdown(schema, { template: 'code-docs' }))[0]!;
        expect(doc).toContain('[`ToolchainCatalogsConfig`](https://example.com/types)');
    });

    it('does not walk object prototypes for links or inferred examples', () => {
        expect(formatTypeWithLinks('constructor', {})).toBe('`constructor`');
        expect(formatTypeWithLinks('toString', {})).toBe('`toString`');
        expect(linkifyCodeTokens('Use `constructor` and `Foo`', { Foo: '/foo' })).toBe(
            'Use `constructor` and [`Foo`](/foo)'
        );
        const schema = z
            .object({
                value: z.string().meta({ envPath: '__proto__.polluted', example: 'x' }),
            })
            .meta({ id: 'Proto' });
        // The path names no field, so it is rejected before anything is written.
        expect(() => generateConfigMarkdown(schema, { template: 'fetch-docs' })).toThrow(
            /names no field/
        );
        expect(({} as { polluted?: string }).polluted).toBeUndefined();
    });

    it('rejects prototype template names and preserves group anchors', () => {
        const schema = z.object({ a: z.string() });
        expect(() =>
            generateConfigMarkdown(schema, { template: 'constructor', templates: {} })
        ).toThrow(/Unknown config markdown template/);

        const grouped = z.object({
            base: z.object({ port: z.number() }),
            auth: z.object({ port: z.number() }),
        });
        const doc = generateConfigMarkdown({ server: grouped })['server.md']!;
        expect(doc).toContain('<a id="option-port"></a>');
        expect(doc).toContain('<a id="option-auth-port"></a>');
    });

    it('hides secret defaults and secret env names but keeps links optional', () => {
        const schema = z
            .object({
                token: z
                    .string()
                    .meta({ secret: true, default: 'top-secret', envName: 'APP_TOKEN' }),
                hidden: z
                    .string()
                    .meta({ envName: 'APP_HIDDEN', secret: { env: true }, default: 'x' }),
            })
            .meta({ docs: { template: 'code-docs' } });
        const doc = Object.values(generateConfigMarkdown(schema, { template: 'code-docs' }))[0]!;
        expect(doc).not.toContain('top-secret');
        expect(doc).toContain('APP_TOKEN');
        expect(doc).not.toContain('APP_HIDDEN');
    });

    it('renders malformed docs metadata without crashing', () => {
        const schema = z.object({ port: z.number().default(1) }).meta({
            docs: {
                responses: [null, { status: 200, description: 'ok' }],
                auth: [null, { type: 'bearer' }],
                params: [null, { name: 'x' }],
                sdk: { methods: [null, { name: 'run' }], exports: 'not-an-array' },
                cli: {
                    commands: [null, { name: 'serve' }],
                    install: [123, null],
                    tui: { views: [null], keys: [null] },
                },
                links: { Missing: '#missing-anchor' },
            },
        });
        for (const template of ['config-docs', 'fetch-docs', 'code-docs', 'cli-docs']) {
            expect(() => generateConfigMarkdown(schema, { template })).not.toThrow();
        }
    });

    it('guards malformed params/responses and escapes code fences in templates', () => {
        const schema = z.object({ port: z.number() }).meta({
            docs: {
                template: 'fetch-docs',
                method: 'POST',
                path: '/x',
                params: [
                    {
                        name: 'p',
                        in: 123,
                        type: 456,
                        description: 789,
                        required: true,
                    },
                ],
                graphql: {
                    query: 'query { field(arg: "```") }',
                    variables: { a: 1 },
                },
                responses: [
                    {
                        status: 200,
                        description: 'ok',
                        headers: { 'X-Num': 123, 'X-Obj': { nested: true } },
                        body: { ok: true },
                    },
                ],
            },
        });
        const doc = Object.values(generateConfigMarkdown(schema, { template: 'fetch-docs' }))[0]!;
        expect(doc).toContain('<a id="param-p"></a>');
        expect(doc).toContain('| 123 | `456` | Yes |  | 789 |');
        expect(doc).toContain('````graphql');
        expect(doc).toContain('| `X-Num` | `123` |');
        expect(doc).toContain('| `X-Obj` |');
    });

    it('guards CLI docs options and avoids double-escaping choices', () => {
        const schema = z.object({ port: z.number() }).meta({
            docs: {
                template: 'cli-docs',
                cli: {
                    commands: [
                        {
                            name: 'serve',
                            options: [
                                {
                                    flag: 123,
                                    type: 456,
                                    required: true,
                                    choices: ['a|b', 'c'],
                                },
                            ],
                            args: [{ name: 5, type: 6 }],
                        },
                    ],
                    examples: [null, 12, { code: 'echo ```hi```' }],
                    tui: {
                        launch: 42,
                        views: [null, { name: 'main', keys: ['q', null] }],
                        keys: [null, { key: 'q', action: 1 }],
                    },
                },
            },
        });
        const doc = Object.values(generateConfigMarkdown(schema, { template: 'cli-docs' }))[0]!;
        expect(doc).toContain('`a\\|b`');
        expect(doc).not.toContain('\\\\|');
        expect(doc).toContain('````bash');
    });

    it('flattens groups in every engine output while keeping runtime parsing nested', async () => {
        const schema = {
            config: z.object({
                base: z.object({ host: z.string().default('localhost') }),
                auth: z.object({
                    token: z.string(),
                    oauth: z.object({ clientId: z.number() }),
                }),
            }),
        };
        const engine = createConfigEngine({ schema, flatten: true });
        const types = engine.types.generate().config!;
        expect(types).toContain('host?: string');
        expect(types).toContain('token: string');
        expect(types).not.toContain('base?:');
        expect(types).not.toContain('auth?:');
        expect(types).toContain('oauth: {');
        const markdown = engine.markdown.generate()['config.md']!;
        expect(markdown).toContain('### `host`');
        expect(markdown).toContain('### `token`');
        expect(markdown).not.toContain('## Auth');
        const json = await engine.jsonSchema.generate();
        const node = (json.properties as Record<string, any>).config;
        expect(node.properties.host).toBeDefined();
        expect(node.properties.token).toBeDefined();
        expect(node.properties.oauth).toBeDefined();
        expect(node.properties.base).toBeUndefined();
        expect(node.required).toContain('token');
        expect(
            engine.parse({
                config: {
                    base: { host: 'x' },
                    auth: { token: 't', oauth: { clientId: 1 } },
                },
            })
        ).toEqual({
            config: {
                base: { host: 'x' },
                auth: { token: 't', oauth: { clientId: 1 } },
            },
        });

        const levelTwo = engine.types.generate({
            flatten: { level: 2 },
        }).config!;
        expect(levelTwo).toContain('clientId: number');
        expect(levelTwo).not.toContain('oauth:');
    });

    it('renders config-file defaults, tuples and allOf fields safely', () => {
        const cyclic: Record<string, unknown> = { a: 1 };
        cyclic.self = cyclic;
        const doc = renderConfigSectionsMarkdown({
            config: {
                type: 'object',
                properties: {
                    big: { type: 'bigint', default: BigInt(1) },
                    cyc: { type: 'object', default: cyclic },
                    tuple: {
                        type: 'array',
                        prefixItems: [{ type: 'string' }, { type: 'number' }],
                        items: { type: 'boolean' },
                    },
                    all: {
                        allOf: [
                            {
                                type: 'object',
                                properties: { a: { type: 'string' } },
                                required: ['a'],
                            },
                            { type: 'object', properties: { b: { type: 'number' } } },
                        ],
                    },
                },
            } as never,
        });
        expect(doc).toContain('`[string, number, ...Array<boolean>]`');
        expect(doc).toContain('#### `a`');
        expect(doc).toContain('#### `b`');
        expect(doc).toContain('**Default**');
        expect(doc).not.toContain('```');
    });

    it('auto-generates auth headers correctly for API key fetch examples', () => {
        const schema = z.object({ port: z.number().default(3000) }).meta({
            docs: {
                template: 'fetch-docs',
                method: 'POST',
                path: '/x',
                baseUrl: 'https://api.example.com',
                auth: { type: 'apiKey', header: 'X-API-Key', env: 'MY_KEY' },
            },
        });
        const doc = Object.values(generateConfigMarkdown(schema, { template: 'fetch-docs' }))[0]!;
        expect(doc).toContain('--header "X-API-Key: $MY_KEY"');
        expect(doc).toContain('"X-API-Key": `${process.env.MY_KEY}`');
        expect(doc).toContain('--url "https://api.example.com/x" \\');
        expect(doc).not.toContain('Bearer $API_TOKEN');
    });

    it('renders config-file refs, escaped literals, nullable types and secret defaults safely', () => {
        const doc = renderConfigSectionsMarkdown({
            config: {
                $defs: {
                    Cycle: { $ref: '#/$defs/Cycle' },
                    Alias: { $ref: '#/$defs/String' },
                    String: { type: 'string', default: null },
                },
                type: 'object',
                properties: {
                    cycle: { $ref: '#/$defs/Cycle' },
                    alias: { $ref: '#/$defs/Alias' },
                    literal: { type: 'string', enum: ["it's", 'a\\b'] },
                    nullable: { type: ['object', 'null'], properties: { y: { type: 'number' } } },
                    secret: { type: 'string', secret: true, default: 'hide' },
                },
            } as never,
        });
        expect(doc).toContain('- **Type**: `Cycle`');
        expect(doc).toContain('- **Type**: `string`');
        expect(doc).toContain('`null`');
        expect(doc).toContain("- **Type**: `'it\\'s' | 'a\\\\b'`");
        expect(doc).toContain('- **Type**: `object | null`');
        expect(doc).toContain('#### `y`');
        expect(doc).not.toContain('hide');
    });

    it('splits throws type lists without breaking generics', () => {
        expect(formatTypeListWithLinks('Record<string, number>, Error', { Error: '/err' })).toBe(
            '`Record<string, number>`, [`Error`](/err)'
        );
    });

    it('renders required JSON Schema fields and escapes table defaults', () => {
        const schema = z.object({
            requiredField: z.string(),
            tricky: z.string().default('a|b\nc`d'),
        });
        const doc = Object.values(generateConfigMarkdown(schema))[0]!;
        expect(doc).toContain('- **Required**');
        expect(doc).toContain('# Config Configuration');
        const index = generateConfigMarkdown(schema)['index.md']!;
        expect(index).not.toContain('| `APP_TRICKY` | `a|b');
    });
});

describe('remote edge cases', () => {
    it('blocks IPv4-mapped IPv6 and localhost with trailing dot', async () => {
        for (const url of [
            'https://[::ffff:7f00:1]/schema.json',
            'https://localhost./schema.json',
        ]) {
            await expect(loadRemoteSchemaInput(url)).rejects.toMatchObject({
                code: 'PRIVATE_HOST_BLOCKED',
            });
        }
    });

    it('uses the final response URL for metadata and relative refs', async () => {
        const loaded = await loadRemoteSchemaInput('https://example.com/a.yaml', {
            allowedHosts: ['example.com', 'cdn.example.com'],
            fetch: async () => {
                const response = new Response('type: object', {
                    status: 200,
                    headers: { 'content-type': 'text/yaml' },
                });
                Object.defineProperty(response, 'url', {
                    value: 'https://cdn.example.com/final.json',
                });
                return response;
            },
        });
        expect(loaded.finalUrl).toBe('https://cdn.example.com/final.json');
    });
});
