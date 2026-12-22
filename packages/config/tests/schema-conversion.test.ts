import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vite-plus/test';
import { z } from 'zod';

import {
    ConfigParseError,
    convertOpenApi,
    convertSchema,
    createConfigEngine,
    createSchemaConverter,
    detectSchemaFormat,
    generateConfigJsonSchema,
    generateConfigMarkdown,
    generateConfigTypes,
    jsonSchema,
    jsonSchemaToOpenApi,
    jsonSchemaToZod,
    openApiDocument,
    openApiSchema,
    openApiToJsonSchema,
    parseConfig,
    plainSchema,
    plainToZod,
    SchemaConversionError,
    untypedSchema,
    untypedToZod,
    zodToOpenApi,
} from '../src/index.js';
import type { ConfigSchema } from '../src/types/index.js';

const proxifiedPath = fileURLToPath(new URL('./fixtures/proxified-openapi.json', import.meta.url));
const proxifiedDoc = JSON.parse(fs.readFileSync(proxifiedPath, 'utf-8')) as {
    openapi: string;
    info: Record<string, unknown>;
    components: { schemas: { Host: Record<string, unknown> } };
};
const hostSchema = proxifiedDoc.components.schemas.Host;

const validHost = {
    id: 'host-1',
    name: 'Local',
    enabled: true,
    hosts: [],
    upstreams: [],
    settings: { headers: [], extra: '', extraNginx: '', plugins: [] },
    engine: 'caddy',
    groupId: null,
    port: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('JSON Schema inputs', () => {
    const jsonSchemaInput = {
        $schema: 'https://json-schema.org/draft/2020-12/schema',
        type: 'object',
        properties: {
            port: {
                type: 'integer',
                minimum: 1,
                maximum: 65535,
                default: 3000,
                description: 'HTTP port',
                envName: 'MYAPP_PORT',
            },
            mode: { $ref: '#/$defs/Mode', description: 'Runtime mode' },
            extra: { $ref: '#/$defs/Extra' },
            name: { type: 'string', pattern: '^[a-z]+$' },
        },
        required: ['port'],
        additionalProperties: false,
        $defs: {
            Mode: { type: 'string', enum: ['dev', 'prod'] },
            Extra: {
                type: 'object',
                properties: { flag: { type: 'boolean', default: false } },
                additionalProperties: false,
            },
        },
    } as const;

    it('detects, validates and parses JSON Schema inputs', () => {
        expect(detectSchemaFormat(jsonSchemaInput)).toBe('json-schema');
        const zodSchema = jsonSchemaToZod(jsonSchemaInput);
        expect(zodSchema.safeParse({ port: 4000, mode: 'dev' }).success).toBe(true);
        expect(zodSchema.safeParse({ port: 0, mode: 'dev' }).success).toBe(false);
        expect(zodSchema.safeParse({ port: 4000, mode: 'staging' }).success).toBe(false);
        expect(zodSchema.safeParse({ port: 4000, name: 'UPPER' }).success).toBe(false);
        expect(zodSchema.safeParse({ port: 4000, extra: { flag: true } }).success).toBe(true);
    });

    it('collects metadata and generates config artifacts', async () => {
        const schema = { config: jsonSchemaInput } as unknown as ConfigSchema;
        const types = generateConfigTypes(schema);
        expect(types.config).toContain('port?: number');
        expect(types.config).toContain("mode?: 'dev' | 'prod'");

        const env = createConfigEngine({ schema, envPrefix: 'MYAPP_' });
        expect(env.collect().find(def => def.path === 'port')?.description).toBe('HTTP port');
        expect(env.collect().find(def => def.path === 'port')?.name).toBe('MYAPP_PORT');
        await expect(generateConfigJsonSchema(schema)).resolves.toBeDefined();

        const doc = await generateConfigJsonSchema(schema, { preserveDefs: true });
        expect(doc.$defs).toBeDefined();
        expect((doc.properties as Record<string, unknown>).config).toBeDefined();

        const markdown = generateConfigMarkdown(schema, { combined: true });
        expect(markdown['index.md']).toContain('HTTP port');
        expect(markdown['index.md']).toContain('Runtime mode');
    });

    it('supports draft-07 definitions and recursive refs in both directions', () => {
        const recursive = {
            $schema: 'http://json-schema.org/draft-07/schema#',
            $ref: '#/definitions/Node',
            definitions: {
                Node: {
                    type: 'object',
                    properties: {
                        value: { type: 'string' },
                        child: { $ref: '#/definitions/Node' },
                    },
                    additionalProperties: false,
                },
            },
        };
        const zodSchema = jsonSchemaToZod(recursive);
        expect(zodSchema.safeParse({ value: 'root', child: { value: 'leaf' } }).success).toBe(true);
        expect(zodSchema.safeParse({ value: 'root', child: { value: 1 } }).success).toBe(false);

        const out = convertSchema(recursive, 'json-schema');
        expect(out.$schema).toBe('https://json-schema.org/draft/2020-12/schema');
        expect((out.$defs as Record<string, unknown>).Node).toBeDefined();
        expect(JSON.stringify(out)).toContain('#/$defs/Node');
    });

    it('converts JSON Schema to OpenAPI 3.1 and 3.0', () => {
        const oas31 = convertSchema(jsonSchemaInput, 'openapi-3.1', {
            document: true,
            name: 'Config',
        }) as { openapi: string; components: { schemas: Record<string, any> } };
        expect(oas31.openapi).toBe('3.1.0');
        expect(oas31.components.schemas.Config.properties.mode.$ref).toBe(
            '#/components/schemas/Mode'
        );

        const nullableSchema = {
            type: 'object',
            properties: {
                name: { type: ['string', 'null'], examples: ['abc'] },
                count: { type: 'integer', exclusiveMinimum: 0 },
            },
            additionalProperties: false,
        };
        const oas30 = jsonSchemaToOpenApi(nullableSchema, {
            version: '3.0',
            document: true,
            name: 'Config',
        }) as { openapi: string; components: { schemas: Record<string, any> } };
        expect(oas30.openapi).toBe('3.0.3');
        expect(oas30.components.schemas.Config.properties.name).toMatchObject({
            type: 'string',
            nullable: true,
            example: 'abc',
        });
        expect(oas30.components.schemas.Config.properties.count).toMatchObject({
            type: 'integer',
            minimum: 0,
            exclusiveMinimum: true,
        });

        const zodVersion = zodToOpenApi(z.object({ name: z.string().nullable() }), {
            version: '3.0',
            document: true,
            name: 'Config',
        }) as { components: { schemas: Record<string, any> } };
        expect(zodVersion.components.schemas.Config.properties.name.nullable).toBe(true);
    });

    it('preserves config metadata on JSON Schema inputs', () => {
        const schema = {
            config: jsonSchema({
                type: 'object',
                required: ['port'],
                additionalProperties: false,
                properties: {
                    port: {
                        type: 'integer',
                        default: 3000,
                        description: 'HTTP port',
                        envName: 'MYAPP_PORT',
                        'x-cliFlag': '--port',
                        examples: [3000, 8080],
                    },
                    token: {
                        type: 'string',
                        required: true,
                        secret: true,
                        'x-envName': 'MYAPP_TOKEN',
                    },
                    mode: {
                        $ref: '#/$defs/Mode',
                        description: 'Runtime mode',
                    },
                },
                $defs: {
                    Mode: {
                        type: 'string',
                        enum: ['dev', 'prod'],
                        deprecated: 'Use NODE_ENV instead',
                    },
                },
            }),
        } as unknown as ConfigSchema;
        const engine = createConfigEngine({ schema, envPrefix: 'MYAPP_' });
        const defs = engine.collect();
        const port = defs.find(def => def.path === 'port');
        expect(port?.description).toBe('HTTP port');
        expect(port?.name).toBe('MYAPP_PORT');
        expect(port?.cliFlag).toBe('--port');
        expect(port?.default).toBe(3000);
        expect(port?.meta?.example).toEqual([3000, 8080]);
        const token = defs.find(def => def.path === 'token');
        expect(token?.name).toBe('MYAPP_TOKEN');
        expect(token?.secret).toBe(true);
        expect(token?.required).toBe(true);
        const mode = defs.find(def => def.path === 'mode');
        expect(mode?.description).toBe('Runtime mode');
        expect(mode?.meta?.deprecated).toBe(true);
        expect(mode?.meta?.deprecationMessage).toBe('Use NODE_ENV instead');
    });

    it('rejects external refs and unsupported keywords by policy', () => {
        expect(() => jsonSchemaToZod({ $ref: 'https://example.com/schema.json' })).toThrow(
            SchemaConversionError
        );
        const unsupported = {
            type: 'object',
            properties: { value: { type: 'string' } },
            unevaluatedProperties: false,
        };
        expect(() => jsonSchemaToZod(unsupported)).toThrow(SchemaConversionError);
        const ignored = jsonSchemaToZod(unsupported, { onUnsupported: 'ignore' });
        expect(ignored.safeParse({ value: 'ok' }).success).toBe(true);
    });
});

describe('OpenAPI 3.0/3.1 inputs', () => {
    it('converts OpenAPI 3.0 nullable/exclusive/example constructs', () => {
        const document = {
            openapi: '3.0.3',
            info: { title: 'Test', version: '1.0.0' },
            paths: {},
            components: {
                schemas: {
                    Server: {
                        type: 'object',
                        properties: {
                            name: { type: 'string', nullable: true, example: 'api' },
                            count: {
                                type: 'integer',
                                minimum: 0,
                                exclusiveMinimum: true,
                                maximum: 10,
                                exclusiveMaximum: true,
                            },
                            kind: { type: 'string', enum: ['a', 'b'], nullable: true },
                        },
                        required: ['name'],
                        additionalProperties: false,
                    },
                },
            },
        };
        expect(detectSchemaFormat(document)).toBe('openapi-3.0');
        const json = openApiToJsonSchema(document);
        const properties = json.properties as Record<string, Record<string, unknown>>;
        expect(properties.name).toMatchObject({ type: ['string', 'null'], examples: ['api'] });
        expect(properties.count).toMatchObject({ exclusiveMinimum: 0, exclusiveMaximum: 10 });
        expect(properties.kind).toMatchObject({
            type: ['string', 'null'],
            enum: ['a', 'b', null],
        });

        const zodSchema = createSchemaConverter(document).toZod();
        expect(zodSchema.safeParse({ name: null, count: 5, kind: null }).success).toBe(true);
        expect(zodSchema.safeParse({ name: 'api', count: 0 }).success).toBe(false);
        expect(zodSchema.safeParse({ name: 'api', count: 11 }).success).toBe(false);

        const upgraded = convertSchema(document, 'openapi-3.1', {
            document: true,
            name: 'Server',
        }) as { openapi: string; components: { schemas: Record<string, any> } };
        expect(upgraded.openapi).toBe('3.1.0');
        expect(upgraded.components.schemas.Server.properties.name.type).toEqual(['string', 'null']);
    });

    it('selects component schemas and requires a selector when ambiguous', () => {
        const document = {
            openapi: '3.1.1',
            info: { title: 'Multi', version: '1.0.0' },
            paths: {},
            components: {
                schemas: {
                    Alpha: {
                        type: 'object',
                        properties: { a: { type: 'string' } },
                        required: ['a'],
                    },
                    Beta: {
                        type: 'object',
                        properties: { b: { type: 'number' } },
                        required: ['b'],
                    },
                },
            },
        };
        expect(() => openApiToJsonSchema(document)).toThrow(/multiple schemas/i);
        expect(() => openApiToJsonSchema(document, { openApi: { schema: 'Missing' } })).toThrow(
            /not found/i
        );
        const beta = openApiDocument(document, { schema: 'Beta' });
        const json = createSchemaConverter(beta).toJsonSchema();
        expect(Object.keys(json.properties as Record<string, unknown>)).toEqual(['b']);
        const viaOptions = jsonSchemaToZod(document, { openApi: { schema: 'Alpha' } });
        expect(viaOptions.safeParse({ a: 'x' }).success).toBe(true);
        expect(viaOptions.safeParse({ b: 1 }).success).toBe(false);
    });

    it('supports OpenAPI 3.x+ input and output versions', () => {
        for (const version of ['3.1.0', '3.1.1', '3.2.0', '3.3.1', '4.0.0']) {
            const document = {
                openapi: version,
                info: { title: 'Modern', version: '1.0.0' },
                paths: {},
                components: {
                    schemas: {
                        Config: {
                            type: 'object',
                            properties: { value: { type: 'string' } },
                            required: ['value'],
                            additionalProperties: false,
                        },
                    },
                },
            };
            expect(detectSchemaFormat(document)).toBe('openapi-3.1');
            const zodSchema = createSchemaConverter(document).toZod();
            expect(zodSchema.safeParse({ value: 'ok' }).success).toBe(true);
            expect(zodSchema.safeParse({ value: 1 }).success).toBe(false);
            expect(openApiToJsonSchema(document).type).toBe('object');
        }

        const legacy = {
            openapi: '3.0.3',
            info: { title: 'Legacy', version: '1.0.0' },
            paths: {},
            components: {
                schemas: {
                    Config: {
                        type: 'object',
                        properties: { value: { type: 'string', nullable: true } },
                        additionalProperties: false,
                    },
                },
            },
        };
        expect(detectSchemaFormat(legacy)).toBe('openapi-3.0');
        expect(createSchemaConverter(legacy).toZod().safeParse({ value: null }).success).toBe(true);
        expect(() =>
            openApiToJsonSchema({
                openapi: '2.0',
                info: { title: 'Old', version: '1.0.0' },
                paths: {},
                components: {},
            })
        ).toThrow(SchemaConversionError);

        const input = {
            type: 'object',
            properties: { value: { type: 'string' } },
            additionalProperties: false,
        };
        const expectVersion = (version: string, expected: string) => {
            const document = jsonSchemaToOpenApi(input, {
                version,
                document: true,
                name: 'Config',
            }) as { openapi: string };
            expect(document.openapi).toBe(expected);
        };
        expectVersion('3.0', '3.0.3');
        expectVersion('3.1', '3.1.0');
        expectVersion('3.2', '3.2.0');
        expectVersion('3.2.0', '3.2.0');
        expectVersion('4.0', '4.0.0');

        const generic = convertSchema(input, 'openapi-3.2', {
            document: true,
            name: 'Config',
        }) as { openapi: string };
        expect(generic.openapi).toBe('3.2.0');
        expect(() => jsonSchemaToOpenApi(input, { version: '2.0' })).toThrow(SchemaConversionError);
    });

    it('preserves config metadata on OpenAPI inputs', () => {
        const document = {
            openapi: '3.2.0',
            info: { title: 'Meta', version: '1.0.0' },
            paths: {},
            components: {
                schemas: {
                    Config: {
                        type: 'object',
                        required: ['port'],
                        additionalProperties: false,
                        properties: {
                            port: {
                                type: 'integer',
                                default: 3000,
                                description: 'HTTP port',
                                'x-envName': 'APP_PORT',
                                'x-cliFlag': '--port',
                                example: 3000,
                            },
                            token: {
                                type: 'string',
                                required: true,
                                'x-secret': true,
                                'x-envName': 'APP_TOKEN',
                            },
                            mode: {
                                $ref: '#/components/schemas/Mode',
                                description: 'Runtime mode',
                            },
                        },
                    },
                    Mode: {
                        type: 'string',
                        enum: ['dev', 'prod'],
                        deprecated: 'Use NODE_ENV instead',
                    },
                },
            },
        };
        const schema = {
            config: openApiDocument(document, { schema: 'Config' }),
        } as unknown as ConfigSchema;
        const engine = createConfigEngine({ schema, envPrefix: 'APP_' });
        const defs = engine.collect();
        const port = defs.find(def => def.path === 'port');
        expect(port?.description).toBe('HTTP port');
        expect(port?.name).toBe('APP_PORT');
        expect(port?.cliFlag).toBe('--port');
        expect(port?.meta?.example).toBe(3000);
        const token = defs.find(def => def.path === 'token');
        expect(token?.name).toBe('APP_TOKEN');
        expect(token?.secret).toBe(true);
        expect(token?.required).toBe(true);
        const mode = defs.find(def => def.path === 'mode');
        expect(mode?.description).toBe('Runtime mode');
        expect(mode?.meta?.deprecationMessage).toBe('Use NODE_ENV instead');
    });

    it('provides explicit format wrappers for ambiguous inputs', () => {
        const wrapped = jsonSchema({ type: 'object', properties: { value: { type: 'string' } } });
        expect(detectSchemaFormat(wrapped)).toBe('json-schema');
        expect(createSchemaConverter(wrapped).toZod().safeParse({ value: 'ok' }).success).toBe(
            true
        );

        const untyped = untypedSchema({
            type: 'object',
            properties: { port: { type: 'number', default: 3000 } },
        });
        expect(createSchemaConverter(untyped).toZod().parse({})).toEqual({ port: 3000 });

        const plain = createSchemaConverter(plainSchema({ port: 3000 })).toZod();
        expect(plain.parse({})).toEqual({ port: 3000 });

        const inlineOpenApi = openApiSchema({ type: 'string', nullable: true }, { version: '3.0' });
        expect(detectSchemaFormat(inlineOpenApi)).toBe('openapi-3.0');
        expect(createSchemaConverter(inlineOpenApi).toZod().safeParse(null).success).toBe(true);
    });
});

describe('proxified OpenAPI 3.1 parity', () => {
    it('extracts the Host schema as JSON Schema with full structural parity', () => {
        expect(proxifiedDoc.openapi).toBe('3.1.1');
        expect(detectSchemaFormat(proxifiedDoc)).toBe('openapi-3.1');
        const json = openApiToJsonSchema(proxifiedDoc);
        expect(json.$schema).toBe('https://json-schema.org/draft/2020-12/schema');
        const { $schema: _schema, $defs: defs, ...root } = json;
        expect(defs).toBeUndefined();
        expect(root).toEqual(hostSchema);
    });

    it('round-trips through Zod to an identical OpenAPI 3.1 Host component', () => {
        const converter = createSchemaConverter(proxifiedDoc);
        const zodSchema = converter.toZod();
        expect(proxifiedDoc.components.schemas.Host.required).toContain('id');
        expect(zodSchema.safeParse(validHost).success).toBe(true);
        expect(zodSchema.safeParse({ ...validHost, engine: 'apache' }).success).toBe(false);
        expect(
            zodSchema.safeParse({
                ...validHost,
                hosts: [{ value: 'example.com' }],
            }).success
        ).toBe(false);
        expect(
            zodSchema.safeParse({
                ...validHost,
                hosts: [{ value: 'example.com', label: 'Example' }],
            }).success
        ).toBe(true);

        const direct = convertOpenApi(proxifiedDoc, {
            version: '3.1',
            document: true,
            name: 'Host',
        }) as { components: { schemas: Record<string, unknown> } };
        expect(direct.components.schemas.Host).toEqual(hostSchema);

        const viaZod = convertOpenApi(zodSchema, {
            version: '3.1',
            document: true,
            name: 'Host',
        }) as { components: { schemas: Record<string, unknown> } };
        expect(viaZod.components.schemas.Host).toEqual(hostSchema);
    });

    it('works end-to-end in the config engine, parsers and generators', () => {
        const schema = { config: openApiDocument(proxifiedDoc, { schema: 'Host' }) };
        const engine = createConfigEngine({ schema, envPrefix: 'PROXIFIED_' });
        expect(engine.collect().some(def => def.path === 'id')).toBe(true);
        expect(engine.collect().find(def => def.path === 'id')?.description).toBe(
            'Stable, auto-generated host id.'
        );

        const types = generateConfigTypes(schema);
        expect(types.config).toContain("engine: 'caddy' | 'nginx'");
        expect(types.config).toContain('groupId?: string | null');

        const markdown = generateConfigMarkdown(schema, { combined: true });
        expect(markdown['index.md']).toContain('Stable, auto-generated host id.');

        expect(parseConfig(schema, { config: validHost })).toEqual({ config: validHost });
        expect(() => parseConfig(schema, { config: { ...validHost, engine: 'apache' } })).toThrow(
            ConfigParseError
        );
    });
});

describe('conversion factory helpers', () => {
    const schema = z.object({
        port: z.number().default(3000),
        host: z.string().default('localhost'),
    });

    it('creates reusable converters between every supported target', () => {
        const converter = createSchemaConverter(schema);
        expect(converter.format).toBe('zod');
        expect(converter.toZod()).toBe(schema);
        const json = converter.toJsonSchema();
        expect(json.$schema).toBe('https://json-schema.org/draft/2020-12/schema');
        expect((json.properties as Record<string, unknown>).port).toBeDefined();
        const oas = converter.toOpenApi({ version: '3.1', document: true }) as {
            openapi: string;
        };
        expect(oas.openapi).toBe('3.1.0');
        expect(converter.toUntyped().properties).toBeDefined();

        const fromJson = createSchemaConverter(json);
        expect(fromJson.format).toBe('json-schema');
        expect(fromJson.toZod().safeParse({}).success).toBe(true);

        const fromPlain = createSchemaConverter(plainSchema({ port: 3000 }));
        expect(fromPlain.toZod().parse({})).toEqual({ port: 3000 });
        expect(convertSchema({ port: 3000 }, 'zod').safeParse({ port: 4000 }).success).toBe(true);
    });

    it('exports named conversion helpers', () => {
        expect(
            untypedToZod({
                type: 'object',
                properties: { port: { type: 'number', default: 3000 } },
            }).parse({})
        ).toEqual({ port: 3000 });
        expect(plainToZod({ port: 3000 }).parse({})).toEqual({ port: 3000 });
        const oas = jsonSchemaToOpenApi(schema, { version: '3.1' }) as Record<string, unknown>;
        expect(oas.type).toBe('object');
        const json = openApiToJsonSchema(oas);
        expect((json.properties as Record<string, unknown>).port).toBeDefined();
    });
});
