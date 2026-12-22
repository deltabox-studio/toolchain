import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import {
    createConfigEngineAsync,
    createSchemaConverter,
    createSchemaConverterAsync,
    fetchRemoteSchemaInput,
    loadRemoteSchemaInput,
    parseConfig,
    resolveSchemaRefs,
    SchemaConversionError,
} from '../src/index.js';
import type { SchemaFetch } from '../src/index.js';

const tempDirs: string[] = [];

function tempDir(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dbx-external-refs-'));
    tempDirs.push(dir);
    return dir;
}

afterEach(() => {
    while (tempDirs.length > 0) {
        fs.rmSync(tempDirs.pop()!, { recursive: true, force: true });
    }
});

function yamlResponse(text: string): Response {
    return new Response(text, {
        status: 200,
        headers: { 'content-type': 'application/yaml' },
    });
}

function mockFetch(
    handler: (url: string, init: RequestInit) => Response | Promise<Response>
): SchemaFetch {
    return async (input, init) => handler(String(input), init ?? {});
}

const commonYaml = `components:
  schemas:
    User:
      type: object
      required: [id]
      additionalProperties: false
      properties:
        id:
          type: string
        role:
          $ref: '#/components/schemas/Role'
    Role:
      type: string
      enum: [admin, user]
`;

describe('external $ref resolution', () => {
    it('resolves relative HTTP refs with chained local and relative refs', async () => {
        const fetch = mockFetch(url => {
            if (url === 'https://example.com/api/common.yaml') return yamlResponse(commonYaml);
            if (url === 'https://example.com/api/sub/thing.yaml') {
                return yamlResponse(`Thing:
  type: object
  required: [user, label]
  additionalProperties: false
  properties:
    user:
      $ref: '../common.yaml#/components/schemas/User'
    label:
      type: string
`);
            }
            throw new Error(`unexpected URL ${url}`);
        });
        const root = {
            type: 'object',
            required: ['thing'],
            additionalProperties: false,
            properties: {
                thing: { $ref: 'sub/thing.yaml#/Thing' },
            },
        };
        const resolved = (await resolveSchemaRefs(root, {
            baseUrl: 'https://example.com/api/config.yaml',
            fetch,
            allowedHosts: ['example.com'],
        })) as Record<string, unknown>;
        expect(resolved.$defs).toBeDefined();
        expect(JSON.stringify(resolved)).toContain('#/$defs/External_thing_Thing');

        const factory = await createConfigEngineAsync({
            schema: root,
            refs: {
                externalRefs: 'resolve',
                baseUrl: 'https://example.com/api/config.yaml',
                fetch,
                allowedHosts: ['example.com'],
            },
            types: true,
        });
        expect(factory.typeFiles.config).toContain('thing');
        expect(factory.parse({ thing: { user: { id: 'u1', role: 'admin' }, label: 'x' } })).toEqual(
            {
                thing: { user: { id: 'u1', role: 'admin' }, label: 'x' },
            }
        );
        expect(() =>
            parseConfig(factory.schema, {
                thing: { user: { id: 'u1', role: 'superadmin' }, label: 'x' },
            })
        ).toThrow(/Invalid option|Invalid config/);
    });

    it('supports recursive external refs without infinite recursion', async () => {
        const fetch = mockFetch(() =>
            yamlResponse(`components:
  schemas:
    Node:
      type: object
      required: [value]
      additionalProperties: false
      properties:
        value:
          type: string
        child:
          $ref: '#/components/schemas/Node'
`)
        );
        const root = {
            type: 'object',
            properties: {
                node: { $ref: 'https://example.com/node.yaml#/components/schemas/Node' },
            },
            additionalProperties: false,
        };
        const converter = await createSchemaConverterAsync(
            root,
            { externalRefs: 'resolve', baseUrl: 'https://example.com/config.json' },
            { fetch, allowedHosts: ['example.com'] }
        );
        const zod = converter.toZod();
        expect(zod.safeParse({ node: { value: 'a', child: { value: 'b' } } }).success).toBe(true);
        expect(zod.safeParse({ node: { value: 'a', child: { value: 1 } } }).success).toBe(false);
    });

    it('resolves external refs in remote OpenAPI YAML documents', async () => {
        const fetch = mockFetch(url => {
            if (url === 'https://example.com/openapi.yaml') {
                return yamlResponse(`openapi: 3.2.0
info:
  title: Remote
  version: 1.0.0
paths: {}
components:
  schemas:
    Config:
      type: object
      required: [user]
      additionalProperties: false
      properties:
        user:
          $ref: './common.yaml#/components/schemas/User'
`);
            }
            if (url === 'https://example.com/common.yaml') return yamlResponse(commonYaml);
            throw new Error(`unexpected URL ${url}`);
        });
        const loaded = await loadRemoteSchemaInput('https://example.com/openapi.yaml', {
            fetch,
            externalRefs: 'resolve',
            allowedHosts: ['example.com'],
        });
        expect(loaded.format).toBe('yaml');
        expect((loaded.schema as Record<string, unknown>).$defs).toBeDefined();
        expect(JSON.stringify(loaded.schema)).toContain('#/$defs/External_common_User');

        const schema = await fetchRemoteSchemaInput('https://example.com/openapi.yaml', {
            fetch,
            externalRefs: 'resolve',
            allowedHosts: ['example.com'],
        });
        expect(schema).toBeDefined();
        const factory = await createConfigEngineAsync({
            schema: 'https://example.com/openapi.yaml',
            remote: {
                fetch,
                externalRefs: 'resolve',
                allowedHosts: ['example.com'],
            },
        });
        expect(factory.parse({ user: { id: 'u1', role: 'user' } })).toEqual({
            user: { id: 'u1', role: 'user' },
        });
        expect(factory.typeFiles).toBeDefined();
    });

    it('supports custom resolveRef, ignore policy and async errors in sync APIs', async () => {
        const root = {
            type: 'object',
            properties: { custom: { $ref: 'custom://Thing' } },
            additionalProperties: false,
        };
        const resolveRef = vi.fn((ref: string, context: { depth: number }) => {
            if (ref === 'custom://Thing') {
                return { type: 'string', enum: ['a', 'b'], description: `depth ${context.depth}` };
            }
            return undefined;
        });
        const resolved = (await resolveSchemaRefs(root, {
            resolveRef,
            externalRefs: 'resolve',
        })) as Record<string, unknown>;
        expect(resolveRef).toHaveBeenCalledTimes(1);
        expect((resolveRef.mock.calls[0]![1] as { depth: number }).depth).toBe(0);
        expect(JSON.stringify(resolved)).toContain('#/$defs');

        const ignored = createSchemaConverter(root, { externalRefs: 'ignore' }).toZod();
        expect(ignored.safeParse({ custom: 123 }).success).toBe(true);

        expect(() => createSchemaConverter(root).toZod()).toThrow(SchemaConversionError);
        expect(() => createSchemaConverter(root, { externalRefs: 'resolve' }).toZod()).toThrow(
            /async/i
        );
        await expect(
            createSchemaConverterAsync(
                { type: 'object', properties: { a: { $ref: './a.yaml' } } },
                { externalRefs: 'resolve' }
            )
        ).rejects.toMatchObject({
            code: 'EXTERNAL_REF_BASE_URL_REQUIRED',
        });
    });

    it('enforces ref limits, missing refs and remote security guards', async () => {
        const fetch = mockFetch(url => {
            if (url === 'https://example.com/private-target.yaml')
                return yamlResponse('type: string');
            if (url === 'https://example.com/missing.yaml') return yamlResponse('type: object');
            return yamlResponse('type: string');
        });
        const root = {
            type: 'object',
            properties: {
                a: { $ref: 'https://example.com/a.yaml' },
                b: { $ref: 'https://example.com/b.yaml' },
            },
        };
        await expect(
            resolveSchemaRefs(root, { fetch, maxRefs: 1, allowedHosts: ['example.com'] })
        ).rejects.toMatchObject({ code: 'EXTERNAL_REF_LIMIT_EXCEEDED' });
        await expect(
            resolveSchemaRefs(
                { type: 'object', properties: { a: { $ref: 'https://example.com/a.yaml' } } },
                { fetch, maxRefDepth: 0, allowedHosts: ['example.com'] }
            )
        ).rejects.toMatchObject({ code: 'EXTERNAL_REF_DEPTH_EXCEEDED' });
        await expect(
            resolveSchemaRefs(
                {
                    type: 'object',
                    properties: {
                        a: { $ref: 'https://example.com/missing.yaml#/does/not/exist' },
                    },
                },
                { fetch, allowedHosts: ['example.com'] }
            )
        ).rejects.toMatchObject({ code: 'EXTERNAL_REF_NOT_FOUND' });
        await expect(
            resolveSchemaRefs(
                {
                    type: 'object',
                    properties: {
                        a: { $ref: 'https://127.0.0.1/private.yaml' },
                    },
                },
                { fetch }
            )
        ).rejects.toMatchObject({ code: 'PRIVATE_HOST_BLOCKED' });
        await expect(
            resolveSchemaRefs(
                {
                    type: 'object',
                    properties: {
                        a: { $ref: 'https://example.com/a.yaml' },
                    },
                },
                { fetch, allowedHosts: ['other.example'] }
            )
        ).rejects.toMatchObject({ code: 'HOST_NOT_ALLOWED' });
        await expect(
            resolveSchemaRefs(
                {
                    type: 'object',
                    properties: {
                        a: { $ref: 'http://example.com/a.yaml' },
                    },
                },
                { fetch, allowedHosts: ['example.com'] }
            )
        ).rejects.toMatchObject({ code: 'DISALLOWED_PROTOCOL' });
    });

    it('supports opt-in local file refs with file-root guards', async () => {
        const dir = tempDir();
        const rootFile = path.join(dir, 'root.yaml');
        const commonFile = path.join(dir, 'common.yaml');
        const outsideDir = tempDir();
        fs.writeFileSync(rootFile, '');
        fs.writeFileSync(
            commonFile,
            `type: object
properties:
  flag:
    type: boolean
`
        );
        const root = {
            type: 'object',
            properties: { common: { $ref: './common.yaml' } },
            additionalProperties: false,
        };
        await expect(
            resolveSchemaRefs(root, {
                baseUrl: rootFile,
                externalRefs: 'resolve',
            })
        ).rejects.toMatchObject({ code: 'EXTERNAL_REF_FILE_NOT_ALLOWED' });

        const resolved = (await resolveSchemaRefs(root, {
            baseUrl: rootFile,
            externalRefs: 'resolve',
            allowFileRefs: true,
        })) as Record<string, unknown>;
        expect(JSON.stringify(resolved)).toContain('#/$defs/External_common_Schema');

        await expect(
            resolveSchemaRefs(
                { type: 'object', properties: { common: { $ref: './common.yaml' } } },
                {
                    baseUrl: rootFile,
                    allowFileRefs: true,
                    allowedFileRoots: [outsideDir],
                }
            )
        ).rejects.toMatchObject({ code: 'EXTERNAL_REF_FILE_OUTSIDE_ROOTS' });

        const converter = await createSchemaConverterAsync(
            root,
            { externalRefs: 'resolve', baseUrl: rootFile },
            { allowFileRefs: true }
        );
        expect(converter.toZod().safeParse({ common: { flag: true } }).success).toBe(true);
    });
});
