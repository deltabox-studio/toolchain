# Markdown docs meta

The markdown docs generators (`config-docs`, `fetch-docs`, `code-docs`,
`cli-docs` and custom templates) take their defaults from the **general config
meta** on the schema and its fields. Template-specific `docs` metadata is
optional: use it to fine-tune titles, API details, SDK methods, CLI/TUI sections
and cross-links when the general meta does not carry that information.

```ts
import { z } from 'zod';

import { generateConfigMarkdown } from '@deltabox/toolchain/config';

const serverFields = {
    port: z
        .number()
        .default(3000)
        .describe('HTTP port.')
        .meta({
            envName: 'APP_PORT',
            cli: { flag: '--port', short: '-p', description: 'Port to listen on.' },
            example: 8080,
        }),
    host: z
        .string()
        .default('127.0.0.1')
        .describe('Bind host.')
        .meta({
            envName: 'APP_HOST',
            cli: { flag: '--host' },
            example: 'api.example.com',
        }),
    mode: z
        .enum(['dev', 'prod'])
        .default('dev')
        .describe('Runtime mode.')
        .meta({
            envName: 'APP_MODE',
            cli: { flag: '--mode', choices: ['dev', 'prod'] },
        }),
    catalogs: z
        .boolean()
        .default(false)
        .describe('Enable package catalogs.')
        .meta({ envName: 'APP_CATALOGS', example: true }),
};
```

These fields are enough for every built-in template to render useful docs:
descriptions and examples populate option tables and inferred examples, env/CLI
meta populates flags, and `cliCommand` on the scope schema supplies an inferred
CLI command.

## How metadata is resolved

1. **General config meta** is read first, guarded for missing `meta`/`docs`:
    - scope description, `id`/`typeName` -> page title/summary;
    - field descriptions, `tsType`, defaults, `required`, env/CLI flags,
      `cli` overrides, `example`, choices -> option/config tables;
    - explicit `example` values (secret fields skipped) -> inferred example
      config blocks and request bodies;
    - `cliCommand` + field `cli`/env flags -> inferred `cli-docs` commands.
2. **Template `docs` meta** overrides/augments those defaults. It lives under
   the `docs` key on a scope schema (Zod `.meta({ docs })`, JSON Schema/untyped
   `docs`, or GraphQL `@dbx(docs: { ... })`).
3. **Generator options** win over metadata where applicable, e.g. an explicit
   `template` option wins over `docs.template`.

| General meta                                                                                                                   | Where          | Markdown effect                                                                                |
| ------------------------------------------------------------------------------------------------------------------------------ | -------------- | ---------------------------------------------------------------------------------------------- |
| `description` / `.describe()`                                                                                                  | scope + fields | summary and option descriptions                                                                |
| `example`                                                                                                                      | scope + fields | inferred examples, request bodies, table examples                                              |
| `default`, `required`, `secret: true`                                                                                          | fields         | default/required cells, secret-safe examples                                                   |
| `public` / `secret` `{ env, cli, file }`                                                                                       | scope + fields | hides the env var, the flag or the field itself from the generated docs                        |
| `envName`/`envAliases`/`envPath`                                                                                               | fields         | env column for fields that opt in (aliases listed next to the env name) and local option links |
| `cli` (`flag`, `short`, `description`, `type`, `default`, `required`, `choices`, `hidden`) and legacy `cliFlag`/`cliFlagShort` | fields         | CLI option flags and labels (only for fields that opt in)                                      |
| `cliCommand` (`name`, `description`, `aliases`, `args`, `hidden`)                                                              | scope/object   | inferred CLI command                                                                           |
| `tsType`, `typeName`, `id`                                                                                                     | fields/scopes  | type labels, title fallback, type links                                                        |
| `deprecated`, `since`, `see`, `remarks`, `experimental`, `alpha`, `beta`                                                       | fields         | annotations and descriptions                                                                   |

```ts
// Works without any template-specific docs metadata.
const files = generateConfigMarkdown(
    z.object(serverFields).meta({
        description: 'Application server configuration.',
        id: 'ServerConfig',
        cliCommand: {
            name: 'serve',
            description: 'Serve the application.',
            aliases: ['s'],
        },
    }),
    { template: 'code-docs' }
);
```

The same metadata can be provided on untyped/JSON Schema nodes (`description`,
`example`, `envName`, `cli`, `cliCommand`, `tsType`, `docs`, ...) or GraphQL
input fields/directives:

```ts
const untyped = {
    type: 'object',
    description: 'Application server configuration.',
    properties: {
        port: {
            type: 'number',
            default: 3000,
            description: 'HTTP port.',
            example: 8080,
            envName: 'APP_PORT',
            cliFlag: '--port',
        },
    },
    docs: {
        template: 'fetch-docs',
        method: 'PUT',
        path: '/v1/servers/{id}',
        baseUrl: 'https://api.example.com',
    },
};

const sdl = `
input ServerConfig @dbx(description: "Application server configuration.", docs: { template: "fetch-docs", method: "PUT", path: "/v1/servers/{id}" }) {
  port: Int = 3000
}
`;
```

## Shared `docs` fields

All built-in templates read these optional fields under `docs`:

- `template`: `'config-docs' | 'fetch-docs' | 'code-docs' | 'cli-docs'` or a
  custom/registered template name.
- `title`, `summary`, `description`.
- `examples`: named example blocks rendered under `## Examples`.
- `codeExamples` / `codeSamples`: quick-start / code-sample blocks (`Record<language, code>`
  or `{ language, label?, title?, code }[]`).
- `links`: `Record<token, url-or-anchor>` used to link inline code tokens such
  as type names, options, commands and custom names.
- `configDocsUrl`: base URL of a generated `config-docs` page. Config option
  rows/flags link to `${configDocsUrl}#option-<dotted.path>`.
- `apiVersion` / `apiVersions`, `tags`.

Link targets must be valid: internal `#anchors` are only kept when that section
is rendered on the page, union type columns link valid type tokens (for example
`boolean | ServerCatalogsConfig` in a Type column), and `linkReferences: false`
turns off clickable reference links while keeping anchors.

## `config-docs` (default)

`config-docs` is generated entirely from the general config meta: scope
description, field sections, types, defaults, env/CLI equivalents and annotation
blocks. Use `docs.links` to cross-link inline type tokens and
`configDocsUrl` on other templates to point back to this page.

```ts
const configSchema = z.object(serverFields).meta({
    description: 'Application server configuration.',
    docs: {
        links: {
            ServerCatalogConfig: '/types#servercatalogconfig',
        },
    },
});

const files = generateConfigMarkdown(configSchema, {
    template: 'config-docs',
    envPrefix: 'APP_',
    outputDir: 'docs/config',
});

// docs/config/config.md + docs/config/index.md
```

## `fetch-docs` (REST/GraphQL API pages)

`fetch-docs` renders endpoint, authentication, request parameters, GraphQL
request, request body, code examples, responses, schema-derived configuration
options and examples. Use the template-specific fields as fine-tuning:

```ts
const apiSchema = z.object(serverFields).meta({
    description: 'Application server configuration.',
    docs: {
        template: 'fetch-docs',
        title: 'Server Configuration API',
        summary: 'Read and update the application server configuration.',
        apiVersion: 'v1',
        tags: ['Servers', 'Config'],
        auth: {
            type: 'bearer',
            scheme: 'bearer',
            header: 'Authorization',
            env: 'API_TOKEN',
            description: 'Use a token with the `servers:write` scope.',
        },
        method: 'PUT',
        path: '/v1/servers/{id}',
        baseUrl: 'https://api.example.com',
        params: [
            {
                name: 'id',
                in: 'path',
                type: 'string',
                required: true,
                example: 'srv_123',
                description: 'Server id.',
            },
            {
                name: 'dryRun',
                in: 'query',
                type: 'boolean',
                required: false,
                default: false,
                description: 'Validate without writing.',
                example: false,
            },
        ],
        request: {
            contentType: 'application/json',
            body: { port: 3000, host: '127.0.0.1', mode: 'dev' },
        },
        responses: [
            {
                status: 200,
                description: 'Server configuration updated.',
                body: { id: 'srv_123', port: 3000, host: '127.0.0.1', mode: 'dev' },
            },
            {
                status: 400,
                description: 'Invalid configuration payload.',
                body: { error: 'Invalid port', code: 'INVALID_PORT' },
            },
        ],
        examples: {
            updated: { id: 'srv_123', port: 3000, host: '127.0.0.1', mode: 'dev' },
        },
        codeExamples: [
            {
                language: 'bash',
                label: 'curl',
                code: `curl --request PUT \\
  --url "https://api.example.com/v1/servers/srv_123" \\
  --header "Authorization: Bearer $API_TOKEN" \\
  --header "Content-Type: application/json" \\
  --data '{"port":3000,"host":"127.0.0.1","mode":"dev"}'`,
            },
            {
                language: 'js',
                label: 'fetch',
                code: `const response = await fetch("https://api.example.com/v1/servers/srv_123", {
  method: "PUT",
  headers: {
    Authorization: \`Bearer \${process.env.API_TOKEN}\`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ port: 3000, host: "127.0.0.1", mode: "dev" }),
});
const server = await response.json();`,
            },
        ],
        links: {
            ErrorResponse: '/reference/errors#error-response',
        },
    },
});

const files = generateConfigMarkdown(apiSchema, {
    template: 'fetch-docs',
    combined: true,
    outputDir: 'docs/api',
});

// docs/api/index.md with:
// - Endpoint, Authentication, Request Parameters
// - Request Body, Code Examples, Responses
// - Configuration Options (derived from serverFields)
// - Examples
```

For GraphQL, declare the operation under `docs.graphql` instead of REST
fields:

```ts
const graphqlSchema = z.object(serverFields).meta({
    description: 'Application server configuration.',
    docs: {
        template: 'fetch-docs',
        title: 'Server GraphQL API',
        auth: { type: 'bearer', env: 'API_TOKEN' },
        graphql: {
            endpoint: 'https://api.example.com/graphql',
            operationName: 'GetServerConfig',
            query: `query GetServerConfig { server { port host mode } }`,
            variables: { id: 'srv_123' },
        },
        responses: [
            {
                status: 200,
                description: 'Current configuration.',
                body: { data: { server: { port: 3000, host: '127.0.0.1', mode: 'dev' } } },
            },
        ],
    },
});

generateConfigMarkdown(graphqlSchema, { template: 'fetch-docs' });
```

## `code-docs` (SDK guides)

`code-docs` renders quick-start examples, an API reference (`sdk.methods`),
types (`sdk.types`), schema-derived configuration options and examples. Named
type definitions referenced by config field `tsType` values can also be inferred
from schema `$defs` automatically; define them explicitly in `sdk.types` to
override.

```ts
const sdkSchema = z
    .object({
        ...serverFields,
        catalogs: z.boolean().default(false).describe('Enable package catalogs.').meta({
            envName: 'APP_CATALOGS',
            tsType: 'boolean | ServerCatalogsConfig',
            example: true,
        }),
    })
    .meta({
        description: 'Application server configuration.',
        docs: {
            template: 'code-docs',
            title: 'Server SDK',
            summary: 'Typed client for the server configuration API.',
            apiVersion: 'v2',
            tags: ['SDK', 'TypeScript'],
            configDocsUrl: '/config/server',
            links: { ClientError: '/reference/errors#client-error' },
            codeExamples: [
                {
                    language: 'ts',
                    label: 'TypeScript',
                    code: `import { createServerClient } from '@acme/server-client';

const client = createServerClient({ baseUrl: 'https://api.example.com' });
const config = await client.config.get();`,
                },
            ],
            sdk: {
                package: '@acme/server-client',
                import: "import { createServerClient } from '@acme/server-client';",
                description: 'Typed client for the server configuration API.',
                methods: [
                    {
                        name: 'createServerClient',
                        signature: 'createServerClient(options: ClientOptions): ServerClient',
                        description: 'Create a client bound to `ServerConfig` endpoints.',
                        params: [
                            {
                                name: 'options',
                                type: 'ClientOptions',
                                required: true,
                                description: 'Base URL, auth and retry options.',
                            },
                        ],
                        returns: 'ServerClient',
                        returnDescription: 'A configured client instance.',
                        throws: ['ClientError'],
                        since: '2.0.0',
                        examples: [
                            {
                                language: 'ts',
                                label: 'TypeScript',
                                code: `const client = createServerClient({
  baseUrl: 'https://api.example.com',
});`,
                            },
                        ],
                    },
                ],
                types: {
                    ClientOptions: `interface ClientOptions {
  baseUrl: string;
  token?: string;
}`,
                    ServerClient: `interface ServerClient {
  config: {
    get(): Promise<ServerConfig>;
  };
}`,
                    ServerConfig: `interface ServerConfig {
  port: number;
  host: string;
  mode: 'dev' | 'prod';
}`,
                    ServerCatalogsConfig: `interface ServerCatalogsConfig {
  packages?: Record<string, string>;
}`,
                },
            },
            examples: {
                response: { port: 3000, host: '127.0.0.1', mode: 'dev' },
            },
        },
    });

const files = generateConfigMarkdown(sdkSchema, {
    template: 'code-docs',
    combined: true,
    outputDir: 'docs/sdk',
});
```

In `Configuration Options`, the `catalogs` type is rendered with the
`boolean` member plus `ServerCatalogsConfig` linked to its Types entry when the
type docs exist; method/option/param links point to their rendered sections and
`configDocsUrl` links option rows to `/config/server#option-<path>`.

## `cli-docs` (CLI/TUI guides)

`cli-docs` renders install/usage metadata, full CLI examples, command
reference, TUI views/keybindings, global options and schema-derived
configuration flags. Commands are inferred from `cliCommand` + field CLI meta
when `docs.cli.commands` is omitted; add `docs.cli` for full fine-tuning:

```ts
const cliSchema = z.object(serverFields).meta({
    description: 'Application server configuration.',
    cliCommand: {
        name: 'serve',
        description: 'Serve the application.',
        aliases: ['s'],
    },
    docs: {
        template: 'cli-docs',
        title: 'Acme Server CLI',
        summary: 'CLI and TUI for managing the application server.',
        configDocsUrl: '/config/server',
        cli: {
            bin: 'acme-server',
            version: '2.0.0',
            usage: 'acme-server <command> [options]',
            install: ['npm install -D @acme/server-cli', 'pnpm add -D @acme/server-cli'],
            description: 'Manage local and remote server configuration.',
            examples: [
                {
                    title: 'Start with overrides',
                    description: 'Run the server on another port.',
                    code: 'acme-server serve --port 8080 --mode prod',
                },
            ],
            options: [
                {
                    flag: '--json',
                    type: 'boolean',
                    description: 'Emit machine-readable JSON where supported.',
                },
            ],
            commands: [
                {
                    name: 'serve',
                    usage: 'acme-server serve [options]',
                    aliases: ['s'],
                    description: 'Start the server.',
                    options: [
                        {
                            flag: '--port',
                            short: '-p',
                            type: 'number',
                            default: 3000,
                            description: 'Port to listen on.',
                        },
                        {
                            flag: '--mode',
                            type: 'string',
                            choices: ['dev', 'prod'],
                            default: 'dev',
                            description: 'Runtime mode.',
                        },
                    ],
                    examples: [
                        {
                            title: 'Production',
                            code: 'acme-server serve --port 8080 --mode prod',
                        },
                    ],
                },
            ],
            tui: {
                command: 'acme-server tui',
                launch: 'acme-server tui',
                description: 'Interactive server dashboard.',
                features: ['Inspect config', 'Tail logs'],
                views: [
                    {
                        name: 'Config',
                        keys: ['c'],
                        description: 'Edit config values.',
                    },
                ],
                keys: [
                    {
                        key: 'q',
                        action: 'Quit',
                        context: 'Global',
                        description: 'Close the TUI.',
                    },
                ],
                examples: [
                    {
                        title: 'Open the TUI',
                        code: 'acme-server tui',
                    },
                ],
            },
        },
    },
});

const files = generateConfigMarkdown(cliSchema, {
    template: 'cli-docs',
    combined: true,
    outputDir: 'docs/cli',
});
```

If you only need the inferred command/options table, omit `docs.cli.commands`
and enable the template explicitly:

```ts
const files = generateConfigMarkdown(
    z.object(serverFields).meta({
        description: 'Serve the application.',
        cliCommand: { name: 'serve', aliases: ['s'] },
    }),
    { template: 'cli-docs', combined: true }
);
```

## Generator options cheat sheet

```ts
const files = generateConfigMarkdown(schema, {
    template: 'fetch-docs', // or config-docs, code-docs, cli-docs, custom renderer/name
    templates: { 'my-docs': ctx => `# ${ctx.scope ?? 'Configuration'}` },
    combined: true, // one index.md instead of one file per scope
    outputDir: 'docs/reference',
    title: 'Configuration',
    envPrefix: 'APP_',
    linkReferences: true, // false -> plain unlinked markdown, anchors kept
    includeEnv: true,
    includeCli: true,
    includeExamples: true,
    includeRequired: true,
    includeDeprecated: true,
    includeSince: true,
    includeSee: true,
    includeRemarks: true,
    includeExperimental: true,
    includeAlpha: true,
    includeBeta: true,
});
```

Template renderers receive `{ template, scope, scopes, definitions, options,
renderFrontmatter, renderConfigDocs }`; see
[Generated outputs](/guide/config-generator/generated-outputs) for the built-in
template overview and [Generate](/guide/config-generator/generate) for the
engine/standalone call forms.
