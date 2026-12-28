import { describe, expect, it } from 'vite-plus/test';
import { z } from 'zod';

import {
    createConfigEngine,
    generateConfigMarkdown,
    graphqlSchema,
    jsonSchema,
    openApiDocument,
} from '../src/index.js';
import type { MarkdownTemplateContext } from '../src/types/index.js';

const docsMeta = {
    title: 'Fetch Host',
    summary: 'Fetch one host by id.',
    apiVersion: 'v1',
    apiVersions: ['v1', 'v2'],
    auth: {
        type: 'bearer',
        scheme: 'bearer',
        header: 'Authorization',
        env: 'API_TOKEN',
        description: 'Use a bearer token.',
    },
    method: 'GET',
    path: '/v1/hosts/{id}',
    baseUrl: 'https://api.example.com',
    tags: ['Hosts'],
    operationId: 'getHost',
    params: [
        {
            name: 'id',
            in: 'path',
            type: 'string',
            required: true,
            description: 'Host id',
            example: 'h1',
        },
        { name: 'include', in: 'query', type: 'string', description: 'Fields to include' },
    ],
    data: { id: 'h1', name: 'Example Host' },
    statusCodes: { '200': 'Host returned', '404': 'Host not found' },
    codeExamples: [
        { language: 'bash', label: 'curl', code: 'curl https://api.example.com/v1/hosts/h1' },
        {
            language: 'js',
            label: 'fetch',
            code: 'await fetch("https://api.example.com/v1/hosts/h1")',
        },
    ],
    examples: {
        success: { id: 'h1', name: 'Example Host' },
    },
    links: {
        '200': 'https://example.com/status/200',
    },
} as const;

describe('config markdown templates', () => {
    const schema = z
        .object({
            port: z.number().default(3000).meta({ envName: 'APP_PORT', description: 'HTTP port' }),
            mode: z.enum(['dev', 'prod']).default('dev'),
        })
        .meta({ docs: docsMeta });

    it('renders the default config-docs template unchanged', () => {
        const files = generateConfigMarkdown(schema);
        expect(files['config.md']).toContain('# Config Configuration');
        expect(files['config.md']).toContain('<a id="option-port"></a>');
        expect(files['config.md']).toContain('### `port`');
        expect(files['config.md']).toContain('- **Type**: `number`');
        expect(files['config.md']).not.toContain('## Code Examples');
        expect(files['index.md']).toBeDefined();
    });

    it('omits reference links and anchors when linkReferences is false', () => {
        const linked = z
            .object({
                port: z.number().default(3000),
            })
            .meta({
                docs: { links: { number: 'https://example.com/number' } },
            });

        const withLinks = generateConfigMarkdown(linked)['config.md']!;
        expect(withLinks).toContain('[`number`](https://example.com/number)');
        expect(withLinks).toContain('<a id="option-port"></a>');

        const plain = generateConfigMarkdown(linked, { linkReferences: false })['config.md']!;
        expect(plain).not.toContain('https://example.com/number');
        expect(plain).toContain('<a id="option-port"></a>');
        expect(plain).toContain('- **Type**: `number`');

        const combined = generateConfigMarkdown(linked, {
            combined: true,
            linkReferences: false,
        })['index.md']!;
        expect(combined).not.toContain('https://example.com/number');
        expect(combined).toContain('<a id="option-port"></a>');
    });

    it('renders fetch-docs with endpoint, params, code tabs, responses and versions', () => {
        const files = generateConfigMarkdown(schema, { template: 'fetch-docs' });
        const doc = files['config.md']!;
        expect(doc).toContain('# Fetch Host');
        expect(doc).toContain('Fetch one host by id.');
        expect(doc).toContain('- **API Versions:** `v1`, `v2`');
        expect(doc).toContain('- **Tags:** `Hosts`');
        expect(doc).toContain('- **Operation ID:** `getHost`');
        expect(doc).toContain('- **Base URL:** `https://api.example.com`');
        expect(doc).toContain('## Authentication');
        expect(doc).toContain('Authorization');
        expect(doc).toContain('API_TOKEN');
        expect(doc).toContain('## Endpoint');
        expect(doc).toContain('GET https://api.example.com/v1/hosts/{id}');
        expect(doc).toContain('## Request Parameters');
        expect(doc).toContain('| <a id="param-id"></a>[`id`](#param-id) | path | `string` | Yes |');
        expect(doc).toContain('## Code Examples');
        expect(doc).toContain('::: code-group');
        expect(doc).toContain('```bash [curl]');
        expect(doc).toContain('```js [fetch]');
        expect(doc).toContain('## Responses');
        expect(doc).toContain('| `200` | OK | Host returned |');
        expect(doc).toContain('| `404` | Not Found | Host not found |');
        expect(doc).not.toContain('https://example.com/status/200');
        expect(doc).toContain('### 200 Host returned');
        expect(doc).toContain('"id": "h1"');
        expect(doc).toContain('## Examples');
        expect(doc).toContain('### Success');
        expect(doc).not.toContain('Request Body');

        const plain = generateConfigMarkdown(schema, {
            template: 'fetch-docs',
            linkReferences: false,
        })['config.md']!;
        expect(plain).not.toContain('](#');
        expect(plain).toContain('| <a id="param-id"></a>`id` | path | `string` | Yes |');
        expect(plain).toContain('| <a id="param-include"></a>`include` | query | `string` | No |');
    });

    it('renders code-docs as an SDK guide with package, methods, options, types and examples', () => {
        const sdkSchema = z
            .object({
                port: z
                    .number()
                    .default(3000)
                    .meta({ envName: 'APP_PORT', description: 'HTTP port', cliFlag: '--port' }),
                mode: z.enum(['dev', 'prod']).default('dev'),
            })
            .meta({
                docs: {
                    template: 'code-docs',
                    title: 'Toolchain SDK',
                    summary: 'SDK guide generated from the config schema.',
                    apiVersion: 'v3.3',
                    tags: ['SDK', 'TypeScript'],
                    configDocsUrl: '/config/docs',
                    sdk: {
                        package: '@deltabox/toolchain/config',
                        import: "import { createConfigEngine } from '@deltabox/toolchain/config';",
                        description: 'The config generator SDK.',
                        methods: [
                            {
                                name: 'createConfigEngine',
                                signature:
                                    'createConfigEngine(options: ConfigEngineOptions): ConfigEngine',
                                description: 'Create a typed config factory.',
                                params: [
                                    {
                                        name: 'schema',
                                        type: 'ConfigSchemaInput',
                                        required: true,
                                        description: 'Schema input',
                                    },
                                    {
                                        name: 'types',
                                        type: 'GenerateTypesOptions | boolean',
                                        required: false,
                                        description: 'Run typegen at init',
                                    },
                                ],
                                returns: 'ConfigEngine',
                                returnDescription: 'Typed config engine.',
                                throws: ['SchemaConversionError'],
                                since: '3.3.0',
                                examples: [
                                    {
                                        language: 'ts',
                                        label: 'TypeScript',
                                        code: 'const factory = createConfigEngine({ schema });',
                                    },
                                ],
                            },
                        ],
                        types: {
                            ConfigEngine: 'interface ConfigEngine { parse(): unknown }',
                            ConfigSchemaInput: 'type ConfigSchemaInput = unknown;',
                            GenerateTypesOptions: 'interface GenerateTypesOptions {}',
                        },
                    },
                    codeExamples: [
                        {
                            language: 'ts',
                            label: 'TypeScript',
                            code: "import { createConfigEngine } from '@deltabox/toolchain/config';",
                        },
                        {
                            language: 'js',
                            label: 'JavaScript',
                            code: "import { createConfigEngine } from '@deltabox/toolchain/config';",
                        },
                    ],
                    examples: { generatedOutputs: { files: ['types/config.ts'] } },
                },
            });
        const files = generateConfigMarkdown(sdkSchema, {
            combined: true,
            template: 'code-docs',
        });
        const doc = files['index.md']!;
        expect(doc).toContain('# Configuration');
        expect(doc).toContain('## Toolchain SDK');
        expect(doc).toContain('| **Package** | `@deltabox/toolchain/config` |');
        expect(doc).toContain(
            "| **Import** | `import { createConfigEngine } from '@deltabox/toolchain/config';` |"
        );
        expect(doc).toContain('| **API Version** | `v3.3` |');
        expect(doc).toContain('| **Tags** | `SDK`, `TypeScript` |');
        expect(doc).toContain('The config generator SDK.');
        expect(doc).toContain('## Quick Start');
        expect(doc).toContain('::: code-group');
        expect(doc).toContain('```ts [TypeScript]');
        expect(doc).toContain('```js [JavaScript]');
        expect(doc).toContain('## API Reference');
        expect(doc).toContain('### `createConfigEngine`');
        expect(doc).toContain('```ts [signature]');
        expect(doc).toContain('#### Options');
        expect(doc).toContain(
            '| <a id="sdk-option-createconfigengine-schema"></a>[`schema`](#sdk-option-createconfigengine-schema) | [`ConfigSchemaInput`](#type-configschemainput) | Yes |'
        );
        expect(doc).toContain(
            '[`types`](#sdk-option-createconfigengine-types) | [`GenerateTypesOptions`](#type-generatetypesoptions)'
        );
        expect(doc).toContain('`\\| boolean` | No |');
        expect(doc).not.toContain('` \\| boolean`');
        expect(doc).not.toContain('GenerateTypesOptions | boolean');
        expect(doc).toContain(
            '**Returns:** [`ConfigEngine`](#type-configengine) — Typed config engine.'
        );
        expect(doc).toContain('**Throws:** `SchemaConversionError`');
        expect(doc).toContain('**Since:** `3.3.0`');
        expect(doc).toContain('#### Example');
        expect(doc).toContain('## Types');
        expect(doc).toContain('<a id="type-configengine"></a>');
        expect(doc).toContain('### `ConfigEngine`');
        expect(doc).toContain('## Configuration Options');
        expect(doc).toContain('[`port`](/config/docs#option-port) | `number` | No |');
        expect(doc).toContain('APP_PORT / --port');
        expect(doc).toContain('## Examples');
        expect(doc).toContain('### Generated Outputs');
        expect(doc).not.toContain('## Endpoint');
        expect(doc).not.toContain('## Request Parameters');
        expect(doc).not.toContain('## Responses');
        expect(doc).not.toContain('## Authentication');

        const plain = generateConfigMarkdown(sdkSchema, {
            combined: true,
            template: 'code-docs',
            linkReferences: false,
        })['index.md']!;
        expect(plain).not.toContain('](#');
        expect(plain).toContain('<a id="method-createconfigengine"></a>');
        expect(plain).toContain('### `createConfigEngine`');
        expect(plain).toContain(
            '| <a id="sdk-option-createconfigengine-schema"></a>`schema` | `ConfigSchemaInput` | Yes |'
        );
        expect(plain).toContain('**Returns:** `ConfigEngine` — Typed config engine.');
        expect(plain).toContain('**Throws:** `SchemaConversionError`');
        expect(plain).toContain('| <a id="option-port"></a>`port` | `number` | No |');
    });

    it('renders cli-docs with full CLI examples, commands, TUI and schema flags', () => {
        const cliSchema = z
            .object({
                port: z
                    .number()
                    .default(3000)
                    .meta({ envName: 'APP_PORT', cliFlag: '--port', description: 'HTTP port' }),
                verbose: z
                    .boolean()
                    .default(false)
                    .meta({ envName: 'APP_VERBOSE', cli: {}, description: 'Verbose logs' }),
            })
            .meta({
                docs: {
                    template: 'cli-docs',
                    title: 'Acme CLI',
                    summary: 'CLI and TUI reference.',
                    configDocsUrl: '/config/docs',
                    cli: {
                        bin: 'acme',
                        version: '1.2.3',
                        usage: 'acme <command> [options]',
                        install: ['npm install -D acme-cli', 'pnpm add -D acme-cli'],
                        description: 'Manage Acme projects.',
                        examples: [
                            {
                                title: 'Sync all workspaces',
                                description: 'Run a full sync.',
                                code: 'acme sync --recursive --verbose',
                            },
                            {
                                title: 'Preview changelog',
                                code: 'acme changelog --dry-run',
                            },
                        ],
                        options: [
                            {
                                flag: '--json',
                                type: 'boolean',
                                description: 'Emit JSON output.',
                            },
                        ],
                        commands: [
                            {
                                name: 'sync',
                                usage: 'acme sync [options]',
                                aliases: ['s'],
                                description: 'Write managed files.',
                                options: [
                                    {
                                        flag: '--check',
                                        type: 'boolean',
                                        description: 'Check drift only.',
                                    },
                                    {
                                        flag: '--config <file>',
                                        short: '-c',
                                        type: 'string',
                                        description: 'Config file.',
                                    },
                                ],
                                examples: [
                                    {
                                        title: 'CI check',
                                        code: 'acme sync --check -c acme.config.ts',
                                    },
                                ],
                            },
                        ],
                        tui: {
                            command: 'acme tui',
                            launch: 'acme tui --config acme.config.ts',
                            description: 'Interactive dashboard.',
                            features: ['Browse projects', 'Run tasks'],
                            views: [
                                { name: 'Projects', keys: ['Tab'], description: 'Project graph.' },
                            ],
                            keys: [
                                {
                                    key: 'q',
                                    action: 'Quit',
                                    context: 'Global',
                                    description: 'Exit.',
                                },
                            ],
                            examples: [
                                {
                                    title: 'Open the TUI',
                                    code: 'acme tui --config acme.config.ts',
                                },
                            ],
                        },
                    },
                },
            });

        const files = generateConfigMarkdown(cliSchema, {
            template: 'cli-docs',
            title: 'cli-docs',
        });
        const doc = files['config.md']!;
        expect(doc).toContain('# Acme CLI');
        expect(doc).toContain('CLI and TUI reference.');
        expect(doc).toContain('| **Binary** | `acme` |');
        expect(doc).toContain('| **Version** | `1.2.3` |');
        expect(doc).toContain('| **Install** | `npm install -D acme-cli` `pnpm add -D acme-cli` |');
        expect(doc).toContain('## Usage Examples');
        expect(doc).toContain('### Sync all workspaces');
        expect(doc).toContain('acme sync --recursive --verbose');
        expect(doc).toContain('### Preview changelog');
        expect(doc).toContain('acme changelog --dry-run');

        expect(doc).toContain('<a id="command-sync"></a>');
        expect(doc).toContain('### `acme sync`');
        expect(doc).toContain('**Aliases:** `s`');
        expect(doc).toContain('#### Options');
        expect(doc).toContain('`--check`');
        expect(doc).toContain('`-c, --config <file>`');
        expect(doc).toContain('#### Examples');
        expect(doc).toContain('acme sync --check -c acme.config.ts');

        expect(doc).toContain('## TUI');
        expect(doc).toContain('**Launch:** `acme tui --config acme.config.ts`');
        expect(doc).toContain('### Features');
        expect(doc).toContain('- Browse projects');
        expect(doc).toContain('### Views');
        expect(doc).toContain('| **Projects** | `Tab` | Project graph. |');
        expect(doc).toContain('### Keybindings');
        expect(doc).toContain('| `q` | Quit | Global | Exit. |');
        expect(doc).toContain('### TUI Examples');
        expect(doc).toContain('#### Open the TUI');

        expect(doc).toContain('## Global Options');
        expect(doc).toContain('`--json`');
        expect(doc).toContain('## Configuration Options');
        expect(doc).toContain('<a id="cli-flag-port"></a>[`--port`](/config/docs#option-port)');
        expect(doc).toContain(
            '<a id="cli-flag-verbose"></a>[`--verbose`](/config/docs#option-verbose)'
        );
        expect(doc).toContain('`APP_VERBOSE`');

        const plain = generateConfigMarkdown(cliSchema, {
            template: 'cli-docs',
            linkReferences: false,
        })['config.md']!;
        expect(plain).not.toContain('](#');
        expect(plain).toContain('<a id="command-sync"></a>');
        expect(plain).toContain('### `acme sync`');
        expect(plain).toContain('| <a id="cli-flag-port"></a>`--port` | `number` | `APP_PORT` |');
    });

    it('auto-generates curl/fetch examples and flattens a single language block', () => {
        const http = z.object({ port: z.number().default(3000) }).meta({
            docs: {
                title: 'Create Port',
                template: 'fetch-docs',
                method: 'POST',
                path: '/v1/ports',
                baseUrl: 'https://api.example.com',
                request: { body: { port: 3000 }, contentType: 'application/json' },
                responses: [{ status: 201, description: 'Created', body: { ok: true } }],
            },
        });
        const doc = generateConfigMarkdown(http)['config.md']!;
        expect(doc).toContain('## Request Body');
        expect(doc).toContain('"port": 3000');
        expect(doc).toContain('```bash [curl]');
        expect(doc).toContain('```js [fetch]');
        expect(doc).toContain('curl --request POST');
        expect(doc).toContain('await fetch("https://api.example.com/v1/ports"');
        expect(doc).toContain('### 201 Created');

        const single = z.object({ port: z.number().default(3000) }).meta({
            docs: {
                title: 'Single Example',
                template: 'code-docs',
                codeExamples: [{ language: 'bash', code: 'curl https://example.com' }],
            },
        });
        const singleDoc = generateConfigMarkdown(single)['config.md']!;
        expect(singleDoc).toContain('```bash\ncurl https://example.com');
        expect(singleDoc).not.toContain('::: code-group');
    });

    it('generates GraphQL request code examples', () => {
        const graphqlDoc = jsonSchema({
            type: 'object',
            additionalProperties: false,
            properties: { port: { type: 'integer', default: 3000 } },
            docs: {
                title: 'GraphQL Config',
                template: 'fetch-docs',
                graphql: {
                    endpoint: 'https://api.example.com/graphql',
                    query: 'query GetConfig { config { port } }',
                    variables: { id: 'h1' },
                },
                data: { config: { port: 3000 } },
                statusCodes: { '200': 'OK' },
            },
        } as const);
        const doc = generateConfigMarkdown(graphqlDoc)['config.md']!;
        expect(doc).toContain('## GraphQL Request');
        expect(doc).toContain('```graphql');
        expect(doc).toContain('### Variables');
        expect(doc).toContain('https://api.example.com/graphql');
        expect(doc).toContain('"variables"');
        expect(doc).toContain('### 200 OK');
    });

    it('supports custom template functions, named templates and meta template selection', () => {
        const seen: MarkdownTemplateContext[] = [];
        const custom = (context: MarkdownTemplateContext): string => {
            seen.push(context);
            return `${context.renderFrontmatter('Custom Title')}\n# Custom ${context.scope ?? 'all'}\n${context.scopes.length} scope(s)\n`;
        };
        const files = generateConfigMarkdown(schema, { template: custom });
        expect(files['config.md']).toContain('# Custom config');
        expect(files['config.md']).toContain('1 scope(s)');
        expect(seen[0]?.template).toBe('custom');
        expect(seen[0]?.scopes[0]?.docs?.title).toBe('Fetch Host');
        expect(seen[0]?.definitions.length).toBeGreaterThan(0);

        const named = generateConfigMarkdown(schema, {
            template: 'my-template',
            templates: {
                'my-template': context => `# Named ${context.scope}\n${context.renderConfigDocs()}`,
            },
        });
        expect(named['config.md']).toContain('# Named config');
        expect(named['config.md']).toContain('Config Configuration');

        const metaSelected = z.object({ port: z.number().default(3000) }).meta({
            docs: { template: 'code-docs', title: 'Meta Selected' },
        });
        expect(generateConfigMarkdown(metaSelected)['config.md']).toContain(
            '## Configuration Options'
        );
        expect(generateConfigMarkdown(metaSelected)['config.md']).not.toContain('## Endpoint');

        // Explicit option wins over meta.docs.template.
        const overridden = generateConfigMarkdown(metaSelected, {
            template: 'fetch-docs',
        })['config.md']!;
        expect(overridden).toContain('# Meta Selected');
        expect(overridden).toContain('## Request Body');
        expect(() => generateConfigMarkdown(schema, { template: 'missing-template' })).toThrow(
            /Unknown config markdown template/
        );
    });

    it('reads docs metadata from JSON Schema, OpenAPI and GraphQL inputs', () => {
        const jsonDoc = jsonSchema({
            type: 'object',
            properties: { port: { type: 'integer', default: 3000 } },
            additionalProperties: false,
            docs: { title: 'JSON Docs', template: 'fetch-docs', method: 'GET', path: '/json' },
        });
        expect(generateConfigMarkdown(jsonDoc)['config.md']).toContain('# JSON Docs');

        const openApi = openApiDocument(
            {
                openapi: '3.2.0',
                info: { title: 'API', version: '1.0.0' },
                paths: {},
                components: {
                    schemas: {
                        Config: {
                            type: 'object',
                            properties: { port: { type: 'integer', default: 3000 } },
                            additionalProperties: false,
                            docs: { title: 'OpenAPI Docs', template: 'code-docs' },
                        },
                    },
                },
            },
            { schema: 'Config' }
        );
        expect(generateConfigMarkdown(openApi)['config.md']).toContain('# OpenAPI Docs');
        expect(generateConfigMarkdown(openApi)['config.md']).toContain('## Configuration Options');

        const graphqlSdl = `
input Config @dbx(docs: { template: "fetch-docs", title: "GraphQL Docs", method: "POST", path: "/graphql" }) {
  port: Int = 3000
}
`;
        const markdown = generateConfigMarkdown(graphqlSchema(graphqlSdl))['config.md']!;
        expect(markdown).toContain('# GraphQL Docs');
        expect(markdown).toContain('## Endpoint');

        const engine = createConfigEngine({ schema });
        expect(engine.markdown.generate({ template: 'fetch-docs' })['config.md']).toContain(
            '# Fetch Host'
        );
    });

    it('escapes code fences when examples contain backticks', () => {
        const schemaWithFence = z.object({ port: z.number().default(1) }).meta({
            docs: {
                template: 'code-docs',
                codeExamples: [{ language: 'md', code: '```js\nconsole.log(1)\n```' }],
            },
        });
        const doc = generateConfigMarkdown(schemaWithFence)['config.md']!;
        expect(doc).toContain('````md');
        expect(doc).toContain('```js');
    });
});

describe('envAliases in the generated docs', () => {
    const schema = {
        cli: z.object({
            outDir: z
                .string()
                .optional()
                .meta({
                    envName: 'X_CLI_OUT',
                    envAliases: ['X_OUT', 'X_O'],
                    cliFlag: '--out-dir',
                    description: 'Out.',
                }),
        }),
    };

    it('lists the aliases next to the env name in every template', () => {
        const plain = generateConfigMarkdown(schema, { envPrefix: 'X_' });
        expect(plain['cli.md']).toContain('- **Env**: `X_CLI_OUT`');
        expect(plain['cli.md']).toContain('- **Env aliases**: `X_OUT`, `X_O`');
        expect(plain['index.md']).toContain('| `X_CLI_OUT` (aliases: `X_OUT`, `X_O`) |');

        const table = generateConfigMarkdown(schema, { envPrefix: 'X_', template: 'fetch-docs' });
        expect(table['cli.md']).toContain('X_CLI_OUT (aliases: X_OUT, X_O) / --out-dir');

        const cli = generateConfigMarkdown(schema, { envPrefix: 'X_', template: 'cli-docs' });
        expect(cli['cli.md']).toContain('`X_CLI_OUT` (aliases: `X_OUT`, `X_O`)');
    });
});
