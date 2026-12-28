import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, expectTypeOf, it } from 'vite-plus/test';

import {
    createConfigEngine,
    jsonSchema,
    openApiDocument,
    parseConfig,
    parseEnvConfig,
} from '../src/index.js';

const tempDirs: string[] = [];

function tempDir(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dbx-config-engine-typed-'));
    tempDirs.push(dir);
    return dir;
}

afterEach(() => {
    while (tempDirs.length > 0) {
        fs.rmSync(tempDirs.pop()!, { recursive: true, force: true });
    }
});

describe('static schema type inference', () => {
    it('infers JSON Schema config types from literal inputs', () => {
        const schema = jsonSchema({
            $schema: 'https://json-schema.org/draft/2020-12/schema',
            type: 'object',
            properties: {
                port: { type: 'integer', default: 3000, envName: 'APP_PORT' },
                mode: { enum: ['dev', 'prod'] },
                extra: { $ref: '#/$defs/Extra' },
            },
            required: ['port'],
            additionalProperties: false,
            $defs: {
                Extra: {
                    type: 'object',
                    properties: { flag: { type: 'boolean' } },
                    required: ['flag'],
                    additionalProperties: false,
                },
            },
        });

        const parsed = parseEnvConfig(schema, { APP_PORT: '4000' });
        expectTypeOf(parsed).toEqualTypeOf<{
            port: number;
            mode?: 'dev' | 'prod';
            extra?: { flag: boolean };
        }>();
        expect(parsed).toEqual({ port: 4000 });

        const direct = parseConfig(schema, undefined);
        expectTypeOf(direct).toEqualTypeOf<{
            port: number;
            mode?: 'dev' | 'prod';
            extra?: { flag: boolean };
        }>();
    });

    it('infers OpenAPI document component types', () => {
        const document = {
            openapi: '3.1.1',
            info: { title: 'Test', version: '1.0.0' },
            paths: {},
            components: {
                schemas: {
                    Host: {
                        type: 'object',
                        properties: {
                            id: { type: 'string' },
                            name: { type: ['string', 'null'] },
                            engine: { type: 'string', enum: ['caddy', 'nginx'] },
                            tags: { type: 'array', items: { type: 'string' } },
                            nested: {
                                type: 'object',
                                properties: { enabled: { type: 'boolean' } },
                                required: ['enabled'],
                                additionalProperties: false,
                            },
                        },
                        required: ['id'],
                        additionalProperties: false,
                    },
                },
            },
        } as const;

        const selected = openApiDocument(document, { schema: 'Host' });
        const sample = {
            id: 'host-1',
            name: null,
            engine: 'caddy' as const,
            tags: [],
            nested: { enabled: true },
        };
        const parsed = parseConfig(selected, sample);
        expect(parsed).toEqual(sample);
        const selectedTypedParse = () => parseConfig(selected, undefined);
        expectTypeOf(selectedTypedParse).returns.toEqualTypeOf<{
            id: string;
            name?: string | null;
            engine?: 'caddy' | 'nginx';
            tags?: string[];
            nested?: { enabled: boolean };
        }>();

        const direct = parseConfig(document, sample);
        expect(direct).toEqual(sample);
        const directTypedParse = () => parseConfig(document, undefined);
        expectTypeOf(directTypedParse).returns.toEqualTypeOf<{
            id: string;
            name?: string | null;
            engine?: 'caddy' | 'nginx';
            tags?: string[];
            nested?: { enabled: boolean };
        }>();
    });
});

describe('createConfigEngine typed init', () => {
    const schema = jsonSchema({
        type: 'object',
        properties: {
            // `envName` opts into the env var; `cli` opts into the CLI flag.
            port: { type: 'integer', default: 3000, envName: 'APP_PORT', cli: {} },
            host: { type: 'string', default: 'localhost', envName: 'APP_HOST' },
        },
        required: ['port'],
        additionalProperties: false,
    });

    it('codegens types at initialization and exposes typed parse helpers', () => {
        const outputDir = tempDir();
        const engine = createConfigEngine({
            schema,
            types: { outputDir, header: '// generated' },
        });

        expect(engine.typeFiles?.config).toContain('// generated');
        expect(engine.typeFiles?.config).toContain('port?: number');
        expect(engine.typePaths).toEqual([path.resolve(outputDir, 'config.ts')]);
        expect(fs.existsSync(engine.typePaths![0]!)).toBe(true);
        expect(fs.readFileSync(engine.typePaths![0]!, 'utf-8')).toBe(engine.typeFiles?.config);

        const parsed = engine.parse({ port: 4000 });
        expectTypeOf(parsed).toEqualTypeOf<{ port: number; host?: string }>();
        expect(parsed).toEqual({ port: 4000, host: 'localhost' });

        const fromEnv = engine.parseEnv({ APP_PORT: '5000' });
        expectTypeOf(fromEnv).toEqualTypeOf<{ port: number; host?: string }>();
        expect(fromEnv).toEqual({ port: 5000, host: 'localhost' });

        const fromCli = engine.parseCli(['--port', '6000']);
        expect(fromCli.port).toBe(6000);

        expect(engine.schema).toBe(schema);
        expect(engine.collect().some(def => def.path === 'port')).toBe(true);
    });

    it('accepts a generated/custom config type as the second generic', () => {
        interface HostConfig {
            id: string;
            name?: string;
        }
        const document = {
            openapi: '3.1.1',
            info: { title: 'Test', version: '1.0.0' },
            paths: {},
            components: {
                schemas: {
                    Host: {
                        type: 'object',
                        properties: {
                            id: { type: 'string' },
                            name: { type: 'string' },
                        },
                        required: ['id'],
                        additionalProperties: false,
                    },
                },
            },
        };
        const engine = createConfigEngine<ReturnType<typeof openApiDocument>, HostConfig>({
            schema: openApiDocument(document, { schema: 'Host' }),
            types: true,
        });
        const parsed = engine.parse({ id: 'h1' });
        expectTypeOf(parsed).toEqualTypeOf<HostConfig>();
        expect(parsed).toEqual({ id: 'h1' });
        expect(engine.typeFiles?.config).toContain('id: string');
    });

    it('writes types through createConfigEngine init options', () => {
        const outputDir = tempDir();
        const engine = createConfigEngine({
            schema,
            envPrefix: 'APP_',
            types: { outputDir, extension: 'mts' },
        });
        expect(engine.typeFiles?.config).toContain('export interface ConfigConfig');
        const file = path.resolve(outputDir, 'config.mts');
        expect(fs.existsSync(file)).toBe(true);
        expect(fs.readFileSync(file, 'utf-8')).toContain('export interface ConfigConfig');
        expect(engine.typePaths).toEqual([file]);
        expect(engine.types.generate({ extension: 'mts' }).config).toContain('port?: number');
    });
});
