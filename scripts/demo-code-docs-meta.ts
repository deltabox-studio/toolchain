/** Docs metadata for the code-docs template demo. */

import type { ConfigDocsMeta } from '@deltabox/toolchain/config';

import { demoRealWorldConfig } from './demo-real-world-config.js';
export const codeDocsMeta: ConfigDocsMeta = {
    template: 'code-docs',
    title: 'dbx.config SDK',
    summary:
        'SDK guide generated from the extended toolchain Zod schema. Shows package/import details, real-world quick-start code samples with language tabs, API reference methods with options and return values, SDK types, full configuration options and full real-world config/output examples.',
    apiVersion: 'v3.3',
    tags: ['SDK', 'TypeScript'],
    configDocsUrl: '/config/template-demos/config-docs',
    links: {
        'config-docs': '/config/template-demos/config-docs',
        'fetch-docs': '/config/template-demos/fetch-docs',
        'code-docs': '/config/template-demos/code-docs',
    },
    sdk: {
        package: '@deltabox/toolchain/config',
        import: "import { createConfigEngine, generateConfigMarkdown, parseConfig } from '@deltabox/toolchain/config';",
        description:
            'The config generator SDK lets you bind any supported schema (Zod, JSON Schema, OpenAPI or GraphQL), validate env/CLI values, generate types at init and render the built-in markdown templates.',
        methods: [
            {
                name: 'createConfigEngine',
                signature:
                    'createConfigEngine<TSchema, TConfig = InferConfig<TSchema>>(options: ConfigEngineOptions<TSchema>): ConfigEngine<TSchema, TConfig>',
                description:
                    'Bind a config schema, optionally codegen TypeScript types during initialization, and return typed parse helpers.',
                params: [
                    {
                        name: 'schema',
                        type: 'ConfigSchemaInput',
                        required: true,
                        description:
                            'Zod, untyped, JSON Schema, OpenAPI 3.x+ or GraphQL schema input.',
                    },
                    {
                        name: 'types',
                        type: 'GenerateTypesOptions | boolean',
                        required: false,
                        description: 'Run the config type generator during initialization.',
                    },
                    {
                        name: 'envPrefix',
                        type: 'string',
                        required: false,
                        description: 'Environment variable prefix (defaults to `APP_`).',
                    },
                ],
                returns: 'ConfigEngine<TSchema, TConfig>',
                returnDescription:
                    'Typed `parse`, `parseEnv`, `parseCli` helpers plus the generators (`types`, `markdown`, `jsonSchema`, ...) and initialization `typeFiles`/`typePaths`.',
                examples: [
                    {
                        language: 'ts',
                        label: 'TypeScript',
                        code: `import { createConfigEngine } from '@deltabox/toolchain/config';
import { toolchainConfigSchema } from '@deltabox/toolchain/shared/config';

const engine = createConfigEngine({
  schema: { toolchain: toolchainConfigSchema },
  envPrefix: 'DBX_',
  types: {
    outputDir: 'types',
    extension: 'ts',
    interfaceNames: { toolchain: 'ToolchainConfig' },
    includeEnv: true,
    includeExamples: true,
  },
});

const config = engine.parse({
  toolchain: {
    project: { name: 'acme-platform', scope: '@acme' },
    ci: { ci: true, changelog: true },
    fmt: { oxc: { semi: true, singleQuote: true } },
    lint: { oxc: true },
    tsconfig: { refs: true, aliases: true },
    watch: { debounce: 150 },
  },
});`,
                    },
                ],
            },
            {
                name: 'generateConfigMarkdown',
                signature:
                    'generateConfigMarkdown(schema: ConfigSchema, options?: GenerateMarkdownOptions): Record<string, string>',
                description:
                    'Render markdown reference pages from the schema. Use `template` to pick `config-docs`, `fetch-docs` (REST/GraphQL), `code-docs` (SDK guides) or `cli-docs` (CLI/TUI), or pass custom templates.',
                params: [
                    {
                        name: 'schema',
                        type: 'ConfigSchema',
                        required: true,
                        description: 'The scoped config schema or schema map.',
                    },
                    {
                        name: 'options.template',
                        type: 'ConfigMarkdownTemplate',
                        required: false,
                        description:
                            'Built-in template name, registered template name or renderer function.',
                    },
                    {
                        name: 'options.combined',
                        type: 'boolean',
                        required: false,
                        description: 'Render every scope into a single `index.md` page.',
                    },
                    {
                        name: 'options.outputDir',
                        type: 'string | false',
                        required: false,
                        description: 'Write the rendered markdown files below this directory.',
                    },
                ],
                returns: 'Record<string, string>',
                returnDescription: 'Generated markdown contents keyed by file name.',
                examples: [
                    {
                        language: 'ts',
                        label: 'TypeScript',
                        code: `import { generateConfigMarkdown } from '@deltabox/toolchain/config';
import { toolchainConfigSchema } from '@deltabox/toolchain/shared/config';

const files = generateConfigMarkdown(
  { toolchain: toolchainConfigSchema },
  {
    combined: true,
    template: 'fetch-docs',
    title: 'Acme platform API reference',
    intro: 'Generated from the toolchain config schema.',
    outputDir: 'docs/reference/configuration',
  }
);
console.log(files['index.md']);`,
                    },
                ],
            },
        ],
        types: {
            ConfigEngine: `interface ConfigEngine<TSchema, TConfig> {
  schema: TSchema;
  typeFiles: Record<string, string>;
  typePaths: string[];
  parse(overrides?: Record<string, any>, options?: ParseConfigOptions): TConfig;
  parseEnv(env?: EnvSource, options?: ParseConfigOptions): TConfig;
  parseCli(argv?: string[], options?: ParseConfigOptions): TConfig;
  types: ConfigEngineTypes<TSchema>;
  env: ConfigEngineEnv;
  markdown: ConfigEngineMarkdown<TSchema>;
  jsonSchema: ConfigEngineJsonSchema<TSchema>;
}`,
            ConfigEngineOptions: `interface ConfigEngineOptions<TSchema extends ConfigSchema = ConfigSchema> {
  schema: TSchema;
  envPrefix?: string;
  baseGroup?: ConfigGroup;
  root?: string;
  envPathOf?: (env: string) => string;
  types?: GenerateTypesOptions | boolean;
}`,
            ConfigSchema: `type ConfigSchema =
  | ConfigSchemaInput
  | ConfigSchemaInput[]
  | Record<string, ConfigSchemaInput | ConfigSchemaInput[]>;`,
            ConfigSchemaInput: `type ConfigSchemaInput =
  | ZodType
  | ConfigSchemaType
  | JsonSchema
  | OpenApiSchemaObject
  | OpenApiDocument
  | SchemaInputWrapper
  | ConfigPlainValue;`,
            GenerateTypesOptions: `interface GenerateTypesOptions {
  outputDir?: string | false;
  interfaceNames?: Record<string, string>;
  aliases?: Record<string, string>;
  extension?: string;
  header?: string;
}`,
            GenerateMarkdownOptions: `interface GenerateMarkdownOptions extends RenderMarkdownOptions {
  title?: string;
  indexFilename?: string;
  template?: ConfigMarkdownTemplate;
  templates?: Record<string, MarkdownTemplateRenderer>;
  linkReferences?: boolean;
}`,
            ConfigMarkdownTemplate: `type ConfigMarkdownTemplate =
  | 'config-docs'
  | 'fetch-docs'
  | 'code-docs'
  | MarkdownTemplateRenderer
  | (string & {});`,
        },
    },
    codeExamples: [
        {
            language: 'ts',
            label: 'TypeScript',
            code: `import {
  createConfigEngine,
  generateConfigMarkdown,
  parseConfig,
} from '@deltabox/toolchain/config';
import { toolchainConfigSchema } from '@deltabox/toolchain/shared/config';

const schema = { toolchain: toolchainConfigSchema };

const engine = createConfigEngine({
  schema,
  envPrefix: 'DBX_',
  types: {
    outputDir: 'types',
    extension: 'ts',
    interfaceNames: { toolchain: 'ToolchainConfig' },
    includeEnv: true,
    includeExamples: true,
  },
});

const config = engine.parse({
  toolchain: {
    project: { type: 'monorepo-root', name: 'acme-platform', scope: '@acme' },
    ci: { ci: true, changelog: true, release: true, issues: true, sync: true },
    fmt: { vscode: true, oxc: { semi: true, singleQuote: true } },
    lint: { vscode: true, oxc: true },
    tsconfig: { refs: true, aliases: true, composite: true, auto: true },
    catalogs: { packages: { typescript: '^5.9.0', zod: '^4.0.0' } },
    vite: { config: 'vite.config.ts', shim: 'runtime', fmt: true, lint: true },
    watch: { enabled: true, debounce: 150 },
    sync: { enabled: true, format: true },
    logger: { level: 'info', color: true, name: 'dbx' },
    mcp: { enabled: true, skills: true },
    docsDemo: { enabled: true, label: 'code-docs' },
  },
});

const validated = parseConfig(schema, config, { envPrefix: 'DBX_' });

const files = generateConfigMarkdown(engine.schema, {
  combined: true,
  template: 'fetch-docs',
  title: 'Acme platform API reference',
  outputDir: 'docs/reference/configuration',
});

console.log(engine.typeFiles, validated, files['index.md']);`,
        },
        {
            language: 'js',
            label: 'JavaScript',
            code: `import { createConfigEngine } from '@deltabox/toolchain/config';
import { toolchainConfigSchema } from '@deltabox/toolchain/shared/config';

const engine = createConfigEngine({
  schema: { toolchain: toolchainConfigSchema },
  envPrefix: 'DBX_',
  types: { outputDir: 'types', extension: 'ts' },
});

const config = engine.parse({
  toolchain: {
    project: { type: 'monorepo-root', name: 'acme-platform', scope: '@acme' },
    ci: { ci: true, changelog: true, release: true },
    fmt: { vscode: true, oxc: { semi: true, singleQuote: true } },
    lint: { oxc: true },
    tsconfig: { refs: true, aliases: true },
    watch: { debounce: 150 },
    mcp: { skills: true },
    docsDemo: { enabled: true, label: 'code-docs' },
  },
});

console.log(engine.typeFiles, config);`,
        },
    ],
    examples: {
        fullConfig: { toolchain: demoRealWorldConfig },
        generatedOutputs: {
            types: [
                'types/config.ts',
                'types/env.ts',
                'types/dbx-env.d.ts',
                'types/vendor/github-workflow.ts',
                'types/vendor/gitlab-ci.ts',
                'types/vendor/azure-pipelines.ts',
            ],
            docs: [
                'docs/reference/configuration/index.md',
                'docs/reference/configuration/cli.md',
                'docs/reference/configuration/env.md',
            ],
            metadata: ['config.json', 'cli-options.json'],
            schema: ['config.schema.json'],
            env: ['.env.example'],
            vite: ['vite.config.ts'],
            workflows: [
                '.github/workflows/ci.yml',
                '.github/workflows/changelog.yml',
                '.github/workflows/release.yml',
                '.github/workflows/sync.yml',
            ],
        },
    },
};
