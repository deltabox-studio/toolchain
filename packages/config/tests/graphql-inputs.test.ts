import { describe, expect, it } from 'vite-plus/test';

import {
    createConfigEngine,
    createConfigEngineAsync,
    createSchemaConverter,
    detectSchemaFormat,
    generateConfigMarkdown,
    generateConfigTypes,
    graphqlSchema,
    loadRemoteSchemaInput,
    parseConfig,
    parseSchemaText,
    SchemaConversionError,
} from '../src/index.js';
import type { SchemaFetch } from '../src/index.js';

const sdl = `
scalar DateTime

"""Server configuration input."""
input Config @dbx(title: "Server Settings", apiVersion: "v1") {
  "HTTP port"
  port: Int! = 3000 @dbx(envName: "APP_PORT", description: "Port to listen on", cliFlag: "--port")
  "Bind host"
  host: String = "localhost" @dbx(envName: "APP_HOST")
  mode: Mode = dev
  tags: [String!]
  secretToken: String! @dbx(secret: true, envName: "APP_TOKEN")
  when: DateTime
  legacy: String @deprecated(reason: "Use mode instead")
}

"Runtime mode"
enum Mode {
  "Development"
  dev
  "Production"
  prod
}
`;

describe('GraphQL SDL schema inputs', () => {
    it('detects, converts, validates and exposes GraphQL schema types', () => {
        const schema = graphqlSchema(sdl, { graphql: { type: 'Config' } });
        expect(detectSchemaFormat(schema)).toBe('graphql');
        const converter = createSchemaConverter(schema);
        const json = converter.toJsonSchema();
        const properties = json.properties as Record<string, Record<string, unknown>>;
        expect(properties.port).toMatchObject({
            type: 'integer',
            default: 3000,
            description: 'Port to listen on',
            envName: 'APP_PORT',
            cliFlag: '--port',
        });
        expect(properties.mode).toMatchObject({ $ref: '#/$defs/Mode' });
        expect(properties.tags).toMatchObject({ type: 'array', items: { type: 'string' } });
        expect(properties.secretToken).toMatchObject({ type: 'string', secret: true });
        expect(properties.legacy).toMatchObject({
            deprecated: true,
            deprecationMessage: 'Use mode instead',
        });
        expect(json.$defs).toMatchObject({
            Mode: { type: 'string', enum: ['dev', 'prod'], description: 'Runtime mode' },
        });

        const zod = converter.toZod();
        expect(
            zod.safeParse({ port: 4000, host: '0.0.0.0', mode: 'prod', tags: ['a'] }).success
        ).toBe(false); // missing required secretToken
        expect(
            zod.safeParse({
                port: 4000,
                secretToken: 'x',
                mode: 'prod',
                tags: ['a'],
                when: '2026-01-01',
            }).success
        ).toBe(true);
        expect(zod.safeParse({ port: 4000, secretToken: 'x', mode: 'invalid' }).success).toBe(
            false
        );
        expect(zod.parse({ secretToken: 'x' })).toMatchObject({
            port: 3000,
            host: 'localhost',
            mode: 'dev',
        });
    });

    it('works with config engine, typed init, metadata and generators', () => {
        const schema = graphqlSchema(sdl, { graphql: { type: 'Config' } });
        const factory = createConfigEngine({ schema, envPrefix: 'APP_', types: true });
        expect(factory.typeFiles.config).toContain('export interface ConfigConfig');
        expect(factory.parse({ port: 5000, secretToken: 'tok' })).toMatchObject({
            port: 5000,
            host: 'localhost',
            secretToken: 'tok',
            mode: 'dev',
        });
        const engine = createConfigEngine({ schema, envPrefix: 'APP_' });
        const port = engine.collect().find(def => def.path === 'port');
        expect(port?.name).toBe('APP_PORT');
        expect(port?.description).toBe('Port to listen on');
        expect(port?.cliFlag).toBe('--port');
        const token = engine.collect().find(def => def.path === 'secretToken');
        expect(token?.secret).toBe(true);
        expect(token?.name).toBe('APP_TOKEN');
        expect(generateConfigTypes(schema).config).toContain("mode?: 'dev' | 'prod'");
        expect(() => parseConfig(schema, { secretToken: 'x', mode: 'bad' })).toThrow();
    });

    it('supports root selection, custom scalars, unions, interfaces and recursion', () => {
        const multiple = `
type Alpha { a: String }
type Beta { b: Int }
`;
        expect(() => createSchemaConverter(graphqlSchema(multiple)).toJsonSchema()).toThrow(
            /multiple candidate root types/i
        );
        const beta = createSchemaConverter(
            graphqlSchema(multiple, { graphql: { type: 'Beta' } })
        ).toJsonSchema();
        expect(Object.keys(beta.properties as Record<string, unknown>)).toEqual(['b']);

        const advanced = `
scalar DateTime
input Config {
  created: DateTime
  kind: Kind
  node: Node
}
enum Kind { A B }
type Node { value: String! next: Node }
union SearchResult = Alpha | Beta
type Alpha { a: String }
type Beta { b: Int }
type Query { search: [SearchResult!]! }
`;
        const json = createSchemaConverter(
            graphqlSchema(advanced, {
                graphql: {
                    type: 'Config',
                    scalars: { DateTime: { type: 'string', format: 'date-time' } },
                },
            })
        ).toJsonSchema();
        const props = json.properties as Record<string, Record<string, unknown>>;
        expect(props.created).toMatchObject({ type: 'string', format: 'date-time' });
        expect(JSON.stringify(json)).toContain('#/$defs/Node');
        expect(JSON.stringify(json)).toContain('#/$defs/Kind');

        const zod = createSchemaConverter(
            graphqlSchema(advanced, { graphql: { type: 'Config' } })
        ).toZod();
        expect(
            zod.safeParse({ kind: 'A', node: { value: 'a', next: { value: 'b' } } }).success
        ).toBe(true);
        expect(zod.safeParse({ node: { value: 'a', next: { value: 1 } } }).success).toBe(false);
        expect(() =>
            createSchemaConverter(
                graphqlSchema(multiple, { graphql: { type: 'Nope' } })
            ).toJsonSchema()
        ).toThrow(SchemaConversionError);
        expect(() => createSchemaConverter(graphqlSchema('type Broken {')).toJsonSchema()).toThrow(
            /GraphQL/i
        );
    });

    it('loads remote .graphql SDL inputs through the remote loaders', async () => {
        const fetch: SchemaFetch = async input => {
            expect(String(input)).toBe('https://example.com/schema.graphql');
            return new Response(sdl, {
                status: 200,
                headers: { 'content-type': 'application/graphql' },
            });
        };
        const loaded = await loadRemoteSchemaInput('https://example.com/schema.graphql', { fetch });
        expect(loaded.format).toBe('graphql');
        expect(detectSchemaFormat(loaded.schema)).toBe('graphql');
        const factory = await createConfigEngineAsync({
            schema: 'https://example.com/schema.graphql',
            remote: { fetch },
            types: true,
        });
        expect(factory.parse({ secretToken: 'x' })).toMatchObject({ port: 3000 });
        expect(factory.typeFiles.config).toContain('export interface ConfigConfig');

        expect(parseSchemaText('type Config { a: String }', { format: 'graphql' })).toBe(
            'type Config { a: String }'
        );
        expect(() => parseSchemaText('type Config {', { format: 'graphql' })).toThrow();
        expect(
            generateConfigMarkdown(graphqlSchema(sdl, { graphql: { type: 'Config' } }))['config.md']
        ).toContain('Port to listen on');
    });
});
