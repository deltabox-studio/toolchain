import { describe, expect, it } from 'vite-plus/test';
import { z } from 'zod';

import { generateConfigMarkdown } from '../src/index.js';

function pageOf(result: Record<string, string>): string {
    const entry = Object.entries(result).find(([name]) => name !== 'index.md');
    return entry?.[1] ?? Object.values(result)[0] ?? '';
}

function internalLinksResolve(doc: string): void {
    const anchors = new Set([...doc.matchAll(/<a id="([^"]+)"><\/a>/g)].map(match => match[1]!));
    const links = [...doc.matchAll(/\]\(#([^)]+)\)/g)].map(match => match[1]!);
    expect(links.filter(target => !anchors.has(target))).toEqual([]);
}

describe('markdown template general config meta inference', () => {
    const schema = z
        .object({
            port: z
                .number()
                .default(3000)
                .describe('HTTP port')
                .meta({ envName: 'APP_PORT', cliFlag: '--port', example: 8080 }),
            host: z
                .string()
                .default('localhost')
                .meta({ description: 'Bind host', example: 'example.com' }),
            mode: z
                .enum(['dev', 'prod'])
                .default('dev')
                .describe('Mode selection')
                .meta({
                    cli: {
                        flag: '--mode',
                        short: '-m',
                        description: 'Run mode',
                        choices: ['dev', 'prod'],
                    },
                }),
            secret: z.string().meta({ secret: true, example: 'do-not-document' }),
        })
        .meta({
            description: 'Server configuration',
            cliCommand: { name: 'serve', description: 'Serve the app', aliases: ['s'] },
        });

    it('renders fetch-docs from general config meta without docs metadata', () => {
        const doc = pageOf(generateConfigMarkdown(schema, { template: 'fetch-docs' }));
        expect(doc).toContain('# Config Documentation');
        expect(doc).toContain('Server configuration');
        expect(doc).toContain('## Configuration Options');
        expect(doc).toContain('HTTP port');
        expect(doc).toContain('`APP_PORT / --port`');
        expect(doc).toContain('`8080`');
        expect(doc).toContain('## Examples');
        expect(doc).toContain('"port": 8080');
        expect(doc).toContain('"host": "example.com"');
        expect(doc).not.toContain('do-not-document');
        internalLinksResolve(doc);
    });

    it('renders code-docs from general config meta without docs metadata', () => {
        const doc = pageOf(generateConfigMarkdown(schema, { template: 'code-docs' }));
        expect(doc).toContain('Server configuration');
        expect(doc).toContain('## Configuration Options');
        expect(doc).toContain('HTTP port');
        expect(doc).toContain('Mode selection');
        expect(doc).toContain('-m, --mode');
        expect(doc).toContain('## Examples');
        expect(doc).toContain('"port": 8080');
        internalLinksResolve(doc);
    });

    it('renders cli-docs with commands/options inferred from general CLI meta', () => {
        const doc = pageOf(generateConfigMarkdown(schema, { template: 'cli-docs' }));
        expect(doc).toContain('Server configuration');
        expect(doc).toContain('## Commands');
        expect(doc).toContain('### `dbx serve`');
        expect(doc).toContain('**Aliases:** `s`');
        expect(doc).toContain('Serve the app');
        expect(doc).toContain('`-m, --mode`');
        expect(doc).toContain('Run mode');
        expect(doc).toContain('(choices: `dev`, `prod`)');
        expect(doc).toContain('## Configuration Options');
        expect(doc).toContain('`8080`');
        internalLinksResolve(doc);
    });

    it('renders templates for schemas with no meta at all', () => {
        const bare = z.object({
            port: z.number().default(3000),
            host: z.string().optional(),
        });
        for (const template of ['config-docs', 'fetch-docs', 'code-docs']) {
            const doc = pageOf(generateConfigMarkdown(bare, { template }));
            expect(doc).toContain('port');
        }
        // CLI flags are opt-in, so a bare schema documents no flags.
        expect(pageOf(generateConfigMarkdown(bare, { template: 'cli-docs' }))).not.toContain(
            '--port'
        );
    });

    it('keeps template-specific docs metadata as optional overrides', () => {
        const documented = z.object({ port: z.number().default(3000) }).meta({
            description: 'General description',
            docs: { title: 'Custom API', method: 'GET', path: '/port' },
        });
        const doc = pageOf(
            generateConfigMarkdown(documented, { template: 'fetch-docs', baseGroup: undefined })
        );
        expect(doc).toContain('# Custom API');
        expect(doc).toContain('General description');
        expect(doc).toContain('## Endpoint');
        expect(doc).toContain('GET https://api.example.com/port');
    });
});

describe('markdown template link validity', () => {
    it('only links fetch-docs targets rendered on the page', () => {
        const schema = z.object({ port: z.number().default(3000) }).meta({
            docs: {
                method: 'POST',
                path: '/v1/run',
                baseUrl: 'https://api.example.com',
                params: [
                    {
                        name: 'id',
                        in: 'path',
                        type: 'string',
                        required: true,
                        description: 'Uses `id`, `ConfigEngine`, `Missing` and `Custom`.',
                    },
                ],
                links: {
                    ConfigEngine: '#type-configengine',
                    Missing: '#option-missing',
                    Custom: 'https://example.com/custom',
                },
                sdk: {
                    methods: [{ name: 'run', params: [{ name: 'arg' }] }],
                    types: { ConfigEngine: 'interface ConfigEngine {}' },
                },
            },
        });
        const doc = pageOf(generateConfigMarkdown(schema, { template: 'fetch-docs' }));
        expect(doc).toContain('[`id`](#param-id)');
        expect(doc).toContain('[`Custom`](https://example.com/custom)');
        expect(doc).toContain('`ConfigEngine`');
        expect(doc).not.toContain('#type-configengine');
        expect(doc).not.toContain('#option-missing');
        expect(doc).not.toContain('method-run');
        internalLinksResolve(doc);
    });

    it('only links code-docs targets rendered on the page', () => {
        const schema = z.object({ port: z.number().default(3000) }).meta({
            docs: {
                params: [{ name: 'query', in: 'query', description: 'API query param' }],
                links: {
                    Query: '#param-query',
                    Missing: '#type-missing',
                    Ext: 'https://example.com/ext',
                },
                sdk: {
                    methods: [
                        {
                            name: 'run',
                            description: 'Uses `query`, `Visible`, `Missing` and `Ext`.',
                            params: [{ name: 'arg', type: 'Visible' }],
                            returns: 'Visible',
                        },
                    ],
                    types: { Visible: 'type Visible = string;' },
                },
            },
        });
        const doc = pageOf(generateConfigMarkdown(schema, { template: 'code-docs' }));
        expect(doc).toContain('[`Visible`](#type-visible)');
        expect(doc).toContain('[`Ext`](https://example.com/ext)');
        expect(doc).toContain('Uses `query`');
        expect(doc).not.toContain('#param-query');
        expect(doc).not.toContain('#type-missing');
        expect(doc).not.toContain('## Request Parameters');
        internalLinksResolve(doc);
    });

    it('only links cli-docs targets rendered on the page', () => {
        const schema = z.object({ port: z.number().default(3000) }).meta({
            docs: {
                links: {
                    Missing: '#command-missing',
                    Good: '#command-serve',
                },
                cli: {
                    commands: [
                        {
                            name: 'serve',
                            description: 'Uses `serve`, `Missing` and `Good`.',
                            options: [{ flag: '--port', type: 'number' }],
                        },
                    ],
                },
            },
        });
        const doc = pageOf(generateConfigMarkdown(schema, { template: 'cli-docs' }));
        expect(doc).toContain('[`serve`](#command-serve)');
        expect(doc).toContain('[`Good`](#command-serve)');
        expect(doc).toContain('`Missing`');
        expect(doc).not.toContain('#command-missing');
        internalLinksResolve(doc);
    });

    it('drops invalid internal links from config-docs docs metadata', () => {
        const schema = z.object({ port: z.number().default(3000) }).meta({
            docs: {
                links: {
                    number: '#option-missing',
                },
            },
        });
        const doc = pageOf(generateConfigMarkdown(schema));
        expect(doc).toContain('- **Type**: `number`');
        expect(doc).not.toContain('#option-missing');
    });

    it('links valid union type members in the Type column', () => {
        const createSchema = (docs: Record<string, unknown>) =>
            z
                .object({
                    catalogs: z
                        .union([
                            z.boolean(),
                            z.object({ packages: z.record(z.string(), z.string()) }),
                        ])
                        .meta({
                            tsType: 'boolean | ToolchainCatalogsConfig',
                            envName: 'APP_CATALOGS',
                        }),
                })
                .meta({ docs });

        const external = createSchema({
            links: { ToolchainCatalogsConfig: '/types#type-toolchaincatalogsconfig' },
        });
        for (const template of ['fetch-docs', 'code-docs']) {
            const doc = pageOf(generateConfigMarkdown(external, { template }));
            expect(doc).toContain(
                '[`ToolchainCatalogsConfig`](/types#type-toolchaincatalogsconfig)'
            );
            expect(doc).toContain('boolean \\|');
            internalLinksResolve(doc);
        }

        const internal = createSchema({
            sdk: {
                types: {
                    ToolchainCatalogsConfig:
                        'type ToolchainCatalogsConfig = boolean | { packages?: Record<string, string> };',
                },
            },
        });
        const codeDoc = pageOf(generateConfigMarkdown(internal, { template: 'code-docs' }));
        expect(codeDoc).toContain('[`ToolchainCatalogsConfig`](#type-toolchaincatalogsconfig)');
        expect(codeDoc).toContain('<a id="type-toolchaincatalogsconfig"></a>');
        internalLinksResolve(codeDoc);

        // fetch-docs does not render the SDK Types section, so the internal
        // type link must not be emitted there.
        const fetchDoc = pageOf(generateConfigMarkdown(internal, { template: 'fetch-docs' }));
        expect(fetchDoc).not.toContain('#type-toolchaincatalogsconfig');
        internalLinksResolve(fetchDoc);
    });
});
