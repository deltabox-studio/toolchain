---
title: code-docs
outline: [2, 3, 4]
---

# code-docs

## dbx.config SDK

SDK guide generated from the extended toolchain Zod schema. Shows package/import details, real-world quick-start code samples with language tabs, API reference methods with options and return values, SDK types, full configuration options and full real-world config/output examples.

The config generator SDK lets you bind any supported schema (Zod, JSON Schema, OpenAPI or GraphQL), validate env/CLI values, generate types at init and render the built-in markdown templates.

| SDK             | Value                                                                                                   |
| --------------- | ------------------------------------------------------------------------------------------------------- |
| **Package**     | `@deltabox/toolchain/config`                                                                            |
| **Import**      | `import { createConfigEngine, generateConfigMarkdown, parseConfig } from '@deltabox/toolchain/config';` |
| **API Version** | `v3.3`                                                                                                  |
| **Tags**        | `SDK`, `TypeScript`                                                                                     |

## Quick Start

::: code-group

```ts [TypeScript]
import {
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

console.log(engine.typeFiles, validated, files['index.md']);
```

```js [JavaScript]
import { createConfigEngine } from '@deltabox/toolchain/config';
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

console.log(engine.typeFiles, config);
```

:::

## API Reference

<a id="method-createconfigengine"></a>

### `createConfigEngine`

Bind a config schema, optionally codegen TypeScript types during initialization, and return typed parse helpers.

```ts [signature]
createConfigEngine<TSchema, TConfig = InferConfig<TSchema>>(options: ConfigEngineOptions<TSchema>): ConfigEngine<TSchema, TConfig>
```

#### Options

| Name                                                                                                        | Type                                                              | Required | Default | Description                                                      | Example |
| ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | -------- | ------- | ---------------------------------------------------------------- | ------- |
| <a id="sdk-option-createconfigengine-schema"></a>[`schema`](#sdk-option-createconfigengine-schema)          | [`ConfigSchemaInput`](#type-configschemainput)                    | Yes      |         | Zod, untyped, JSON Schema, OpenAPI 3.x+ or GraphQL schema input. |         |
| <a id="sdk-option-createconfigengine-types"></a>[`types`](#sdk-option-createconfigengine-types)             | [`GenerateTypesOptions`](#type-generatetypesoptions)` \| boolean` | No       |         | Run the config type generator during initialization.             |         |
| <a id="sdk-option-createconfigengine-envprefix"></a>[`envPrefix`](#sdk-option-createconfigengine-envprefix) | `string`                                                          | No       |         | Environment variable prefix (defaults to `APP_`).                |         |

**Returns:** [`ConfigEngine`](#type-configengine)`<TSchema, TConfig>` — Typed `parse`, `parseEnv`, `parseCli` helpers plus the generators ([`types`](#sdk-option-createconfigengine-types), `markdown`, `jsonSchema`, ...) and initialization `typeFiles`/`typePaths`.

#### Example

```ts
import { createConfigEngine } from '@deltabox/toolchain/config';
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
});
```

<a id="method-generateconfigmarkdown"></a>

### `generateConfigMarkdown`

Render markdown reference pages from the schema. Use `template` to pick [`config-docs`](/config/template-demos/config-docs), [`fetch-docs`](/config/template-demos/fetch-docs) (REST/GraphQL), [`code-docs`](/config/template-demos/code-docs) (SDK guides) or `cli-docs` (CLI/TUI), or pass custom templates.

```ts [signature]
generateConfigMarkdown(schema: ConfigSchema, options?: GenerateMarkdownOptions): Record<string, string>
```

#### Options

| Name                                                                                                                                        | Type                                                     | Required | Default | Description                                                            | Example |
| ------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | -------- | ------- | ---------------------------------------------------------------------- | ------- |
| <a id="sdk-option-generateconfigmarkdown-schema"></a>[`schema`](#sdk-option-generateconfigmarkdown-schema)                                  | [`ConfigSchema`](#type-configschema)                     | Yes      |         | The scoped config schema or schema map.                                |         |
| <a id="sdk-option-generateconfigmarkdown-options-template"></a>[`options.template`](#sdk-option-generateconfigmarkdown-options-template)    | [`ConfigMarkdownTemplate`](#type-configmarkdowntemplate) | No       |         | Built-in template name, registered template name or renderer function. |         |
| <a id="sdk-option-generateconfigmarkdown-options-combined"></a>[`options.combined`](#sdk-option-generateconfigmarkdown-options-combined)    | `boolean`                                                | No       |         | Render every scope into a single `index.md` page.                      |         |
| <a id="sdk-option-generateconfigmarkdown-options-outputdir"></a>[`options.outputDir`](#sdk-option-generateconfigmarkdown-options-outputdir) | `string \| false`                                        | No       |         | Write the rendered markdown files below this directory.                |         |

**Returns:** `Record<string, string>` — Generated markdown contents keyed by file name.

#### Example

```ts
import { generateConfigMarkdown } from '@deltabox/toolchain/config';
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
console.log(files['index.md']);
```

## Types

<a id="type-configengine"></a>

### `ConfigEngine`

```ts
interface ConfigEngine<TSchema, TConfig> {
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
}
```

<a id="type-configengineoptions"></a>

### `ConfigEngineOptions`

```ts
interface ConfigEngineOptions<TSchema extends ConfigSchema = ConfigSchema> {
    schema: TSchema;
    envPrefix?: string;
    baseGroup?: ConfigGroup;
    root?: string;
    envPathOf?: (env: string) => string;
    types?: GenerateTypesOptions | boolean;
}
```

<a id="type-configschema"></a>

### `ConfigSchema`

```ts
type ConfigSchema =
    | ConfigSchemaInput
    | ConfigSchemaInput[]
    | Record<string, ConfigSchemaInput | ConfigSchemaInput[]>;
```

<a id="type-configschemainput"></a>

### `ConfigSchemaInput`

```ts
type ConfigSchemaInput =
    | ZodType
    | ConfigSchemaType
    | JsonSchema
    | OpenApiSchemaObject
    | OpenApiDocument
    | SchemaInputWrapper
    | ConfigPlainValue;
```

<a id="type-generatetypesoptions"></a>

### `GenerateTypesOptions`

```ts
interface GenerateTypesOptions {
    outputDir?: string | false;
    interfaceNames?: Record<string, string>;
    aliases?: Record<string, string>;
    extension?: string;
    header?: string;
}
```

<a id="type-generatemarkdownoptions"></a>

### `GenerateMarkdownOptions`

```ts
interface GenerateMarkdownOptions extends RenderMarkdownOptions {
    title?: string;
    indexFilename?: string;
    template?: ConfigMarkdownTemplate;
    templates?: Record<string, MarkdownTemplateRenderer>;
    linkReferences?: boolean;
}
```

<a id="type-configmarkdowntemplate"></a>

### `ConfigMarkdownTemplate`

```ts
type ConfigMarkdownTemplate =
    | 'config-docs'
    | 'fetch-docs'
    | 'code-docs'
    | MarkdownTemplateRenderer
    | (string & {});
```

<a id="type-toolchainciconfig"></a>

### `ToolchainCiConfig`

```ts
type ToolchainCiConfig = {
    ci?: CiWorkflowSetting;
    changelog?: ChangelogWorkflowSetting;
    release?: ReleaseWorkflowSetting;
    issues?: IssuesWorkflowSetting;
    sync?: WorkflowSetting;
    dependabot?: boolean | ToolchainDependabotConfig;
    custom?: Record<string & {}, CustomWorkflowSettings>;
    tokens?: WorkflowTokens;
    jobOverrides?: Record<string & {}, WorkflowJobOverride>;
    enabled?: boolean;
    regenerate?: boolean;
};
```

<a id="type-changelogconfig"></a>

### `ChangelogConfig`

```ts
type ChangelogConfig = {
    commitlint?: boolean | ChangelogCommitlintConfig;
    versioning?: ChangelogVersioning;
    intro?: ChangelogTextSetting;
    outro?: ChangelogTextSetting;
    vscode?: boolean;
    groups?:
        | Array<string | ChangelogGroupOptions>
        | Record<string & {}, string | ChangelogGroupOptions | boolean>
        | ((ctx: ChangelogGroupsContext) => ChangelogGroupsSetting);
    filters?: ChangelogFiltersConfig;
    breaking?:
        | boolean
        | 'conventional'
        | 'any'
        | { pattern?: string; match?: string }
        | ((commit: ChangelogBreakingCommit) => boolean);
    release?: ChangelogReleaseConfig;
    enabled?: boolean;
    regenerate?: boolean;
};
```

<a id="type-toolchainfmtconfig"></a>

### `ToolchainFmtConfig`

```ts
type ToolchainFmtConfig = {
    vscode?: boolean | ToolchainVscodeSettings;
    oxc?: boolean | OxfmtConfig;
    biome?: boolean | BiomeConfig;
    prettier?: boolean | PrettierConfig;
    dprint?: boolean | DprintConfig;
    enabled?: boolean;
    regenerate?: boolean;
};
```

<a id="type-toolchainlintconfig"></a>

### `ToolchainLintConfig`

```ts
type ToolchainLintConfig = {
    vscode?: boolean | ToolchainVscodeSettings;
    oxc?: boolean | OxlintConfig;
    biome?: boolean | BiomeConfig;
    eslint?: boolean | EslintConfig;
    enabled?: boolean;
    regenerate?: boolean;
};
```

<a id="type-toolchaintsconfigconfig"></a>

### `ToolchainTsconfigConfig`

```ts
type ToolchainTsconfigConfig = {
    glob?: string | Array<string>;
    exclude?: string | Array<string>;
    gitignore?: boolean;
    refs?: boolean;
    composite?: boolean;
    aliases?: boolean;
    flattenRemoteExtends?: boolean;
    auto?: boolean | ToolchainTsconfigAliasAutoSetting;
    aliasAuto?: boolean | ToolchainTsconfigAliasAutoSetting;
    refsAuto?: boolean | ToolchainTsconfigAutoSetting;
    autoSrcDir?: 'src' | '.' | (string & {});
    indent?: number;
    rootFile?: string;
    defaultFile?: string;
    buildFile?: string;
    baseFile?: string;
    extends?: {
        base?: string | Array<string> | false;
        default?: string | Array<string> | false;
        build?: string | Array<string> | false;
    };
    overrides?: ToolchainTsconfigOverrides;
    enabled?: boolean;
    regenerate?: boolean;
};
```

<a id="type-toolchainloaderconfig"></a>

### `ToolchainLoaderConfig`

```ts
type ToolchainLoaderConfig = {
    tsconfig?: boolean | string;
    enabled?: boolean;
    regenerate?: boolean;
};
```

<a id="type-toolchaintemplatesconfig"></a>

### `ToolchainTemplatesConfig`

```ts
type ToolchainTemplatesConfig = {
    sources?: Array<ToolchainTemplateSource>;
    enabled?: boolean;
    regenerate?: boolean;
};
```

<a id="type-toolchainregistryconfig"></a>

### `ToolchainRegistryConfig`

```ts
type ToolchainRegistryConfig = {
    templates?: ToolchainRegistryPolicy;
    providers?: ToolchainRegistryPolicy;
    enabled?: boolean;
    regenerate?: boolean;
};
```

<a id="type-toolchaincatalogsconfig"></a>

### `ToolchainCatalogsConfig`

```ts
type ToolchainCatalogsConfig = {
    packages?: Record<string & {}, string>;
    named?: Record<string & {}, Record<string & {}, string>>;
    enabled?: boolean;
    regenerate?: boolean;
};
```

<a id="type-toolchainviteconfig"></a>

### `ToolchainViteConfig`

```ts
type ToolchainViteConfig = {
    config?: boolean | string;
    shim?: 'runtime' | 'static';
    shimImport?: string;
    fmt?: boolean | OxfmtConfig;
    lint?: boolean | OxlintConfig;
    enabled?: boolean;
    regenerate?: boolean;
};
```

<a id="type-toolchainwatchconfig"></a>

### `ToolchainWatchConfig`

```ts
type ToolchainWatchConfig = {
    debounce?: number;
    exclude?: string | Array<string>;
    gitignore?: boolean;
    enabled?: boolean;
    regenerate?: boolean;
};
```

<a id="type-toolchainsyncconfig"></a>

### `ToolchainSyncConfig`

```ts
type ToolchainSyncConfig = {
    format?:
        | boolean
        | { enabled?: boolean; fix?: boolean; command?: string; exclude?: Array<string> };
    enabled?: boolean;
    regenerate?: boolean;
};
```

<a id="type-toolchainloggerconfig"></a>

### `ToolchainLoggerConfig`

```ts
type ToolchainLoggerConfig = {
    level?: 'debug' | 'info' | 'warn' | 'error' | 'silent';
    color?: boolean;
    name?: string;
    suppress?: string | Array<string>;
    logger?: {
        raw: (message?: string) => void;
        rawError: (message?: string) => void;
        write: (channel: 'out' | 'err', text: string) => void;
        debug: (message?: string) => void;
        info: (message?: string) => void;
        success: (message?: string) => void;
        warn: (message?: string, id?: string) => void;
        error: (message?: string, id?: string) => void;
    };
    enabled?: boolean;
    regenerate?: boolean;
};
```

<a id="type-toolchainprovidersconfig"></a>

### `ToolchainProvidersConfig`

```ts
type ToolchainProvidersConfig = { color?: boolean; enabled?: boolean; regenerate?: boolean };
```

<a id="type-toolchainmcpconfig"></a>

### `ToolchainMcpConfig`

```ts
type ToolchainMcpConfig = {
    skills?: boolean | ToolchainMcpSkillsConfig;
    enabled?: boolean;
    regenerate?: boolean;
};
```

## Configuration Options

| Name                                                                                                                                                        | Type                                                                                                                                             | Required | Default | Env / CLI                                                               | Description                                                                                                                                                                                | Example |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | -------- | ------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------- |
| <a id="option-enabled"></a>[`enabled`](/config/template-demos/config-docs#option-enabled)                                                                   | `boolean \| { disabled?: boolean; scope: 'global' \| 'workspace' }`                                                                              | No       | `{}`    | `DBX_ENABLED`                                                           | Enable/disable the toolchain. The shorthand is workspace-scoped; the object form is reserved for APIs and the VS Code extension.                                                           |         |
| <a id="option-project-type"></a>[`project.type`](/config/template-demos/config-docs#option-project-type)                                                    | `'monorepo-root' \| 'monorepo-workspace' \| 'project'`                                                                                           | No       |         | `DBX_PROJECT_TYPE / --project-type`                                     | The project kind (detected when omitted).                                                                                                                                                  |         |
| <a id="option-project-regenerate"></a>[`project.regenerate`](/config/template-demos/config-docs#option-project-regenerate)                                  | `boolean`                                                                                                                                        | No       |         | `DBX_PROJECT_REGENERATE`                                                | Regenerate this section's managed files during `dbx sync`. When false, existing files are left untouched and are neither written nor drift-checked.                                        |         |
| <a id="option-project-name"></a>[`project.name`](/config/template-demos/config-docs#option-project-name)                                                    | `string`                                                                                                                                         | No       |         | `DBX_PROJECT_NAME / --project-name`                                     | The unscoped project name (written as `<scope>/<name>`).                                                                                                                                   |         |
| <a id="option-project-scope"></a>[`project.scope`](/config/template-demos/config-docs#option-project-scope)                                                 | `string`                                                                                                                                         | No       |         | `DBX_PROJECT_SCOPE / --project-scope`                                   | The npm scope, eg. `@org`.                                                                                                                                                                 |         |
| <a id="option-project-author"></a>[`project.author`](/config/template-demos/config-docs#option-project-author)                                              | `string`                                                                                                                                         | No       |         | `DBX_PROJECT_AUTHOR / --project-author`                                 | Package author (`package.json` `author`).                                                                                                                                                  |         |
| <a id="option-project-license"></a>[`project.license`](/config/template-demos/config-docs#option-project-license)                                           | `string`                                                                                                                                         | No       |         | `DBX_PROJECT_LICENSE / --project-license`                               | SPDX license id (`package.json` `license`).                                                                                                                                                |         |
| <a id="option-project-homepage"></a>[`project.homepage`](/config/template-demos/config-docs#option-project-homepage)                                        | `string`                                                                                                                                         | No       |         | `DBX_PROJECT_HOMEPAGE / --project-homepage`                             | Project homepage (`package.json` `homepage`).                                                                                                                                              |         |
| <a id="option-project-repo"></a>[`project.repo`](/config/template-demos/config-docs#option-project-repo)                                                    | `string`                                                                                                                                         | No       |         | `DBX_PROJECT_REPO / --project-repo`                                     | Repository URL (`package.json` `repository`). For a workspace it also resolves to the workspace path (`repository.directory`).                                                             |         |
| <a id="option-project-nodeversion"></a>[`project.nodeVersion`](/config/template-demos/config-docs#option-project-nodeversion)                               | `string`                                                                                                                                         | No       |         | `DBX_PROJECT_NODEVERSION / --project-node-version`                      | Node version for CI/templates, eg. `22` (not `package.json` `engines`).                                                                                                                    |         |
| <a id="option-project-packagemanager"></a>[`project.packageManager`](/config/template-demos/config-docs#option-project-packagemanager)                      | `string`                                                                                                                                         | No       | `yarn`  | `DBX_PROJECT_PACKAGEMANAGER / --project-package-manager`                | Package manager name, written as `<name>@<version>`.                                                                                                                                       |         |
| <a id="option-project-packagemanagerversion"></a>[`project.packageManagerVersion`](/config/template-demos/config-docs#option-project-packagemanagerversion) | `string`                                                                                                                                         | No       |         | `DBX_PROJECT_PACKAGEMANAGERVERSION / --project-package-manager-version` | Package manager version, eg. `4.17.1`.                                                                                                                                                     |         |
| <a id="option-project-description"></a>[`project.description`](/config/template-demos/config-docs#option-project-description)                               | `string`                                                                                                                                         | No       |         | `DBX_PROJECT_DESCRIPTION / --project-description`                       | One-line description (`package.json` `description`).                                                                                                                                       |         |
| <a id="option-project-inherit"></a>[`project.inherit`](/config/template-demos/config-docs#option-project-inherit)                                           | `boolean`                                                                                                                                        | No       | `true`  | `DBX_PROJECT_INHERIT / --project-inherit`                               | Inherit the parent project metadata. Set false to keep this project metadata independent of the root config (other sections still merge normally).                                         |         |
| <a id="option-project-manageconfigless"></a>[`project.manageConfigless`](/config/template-demos/config-docs#option-project-manageconfigless)                | `boolean`                                                                                                                                        | No       | `false` | `DBX_PROJECT_MANAGECONFIGLESS / --project-manage-configless`            | Manage projects that have no dbx.config.* of their own by inheriting the nearest ancestor config. Disabled by default so configless projects are never touched unless explicitly opted in. |         |
| <a id="option-ci"></a>[`ci`](/config/template-demos/config-docs#option-ci)                                                                                  | `boolean \| `[`ToolchainCiConfig`](#type-toolchainciconfig)                                                                                      | No       | `{}`    | `DBX_CI / --ci`                                                         | GitHub Actions workflows to generate (CI, release, issues, changelog, sync).                                                                                                               |         |
| <a id="option-changelog"></a>[`changelog`](/config/template-demos/config-docs#option-changelog)                                                             | `boolean \| `[`ChangelogConfig`](#type-changelogconfig)                                                                                          | No       | `{}`    | `DBX_CHANGELOG / --changelog`                                           | Manual changelog pipeline options for `dbx changelog`, the VS Code actions and the API. `ci.changelog` inherits these options.                                                             |         |
| <a id="option-fmt"></a>[`fmt`](/config/template-demos/config-docs#option-fmt)                                                                               | `boolean \| `[`ToolchainFmtConfig`](#type-toolchainfmtconfig)                                                                                    | No       | `{}`    | `DBX_FMT / --fmt`                                                       | Formatter configuration: Oxc/Biome options, editor defaults and tools.                                                                                                                     |         |
| <a id="option-lint"></a>[`lint`](/config/template-demos/config-docs#option-lint)                                                                            | `boolean \| `[`ToolchainLintConfig`](#type-toolchainlintconfig)                                                                                  | No       | `{}`    | `DBX_LINT / --lint`                                                     | Linter configuration: Oxc/Biome/ESLint options and editor defaults.                                                                                                                        |         |
| <a id="option-tsconfig"></a>[`tsconfig`](/config/template-demos/config-docs#option-tsconfig)                                                                | `boolean \| `[`ToolchainTsconfigConfig`](#type-toolchaintsconfigconfig)                                                                          | No       | `{}`    | `DBX_TSCONFIG / --tsconfig`                                             | Workspace tsconfig generation (path aliases + project references).                                                                                                                         |         |
| <a id="option-loader"></a>[`loader`](/config/template-demos/config-docs#option-loader)                                                                      | `boolean \| `[`ToolchainLoaderConfig`](#type-toolchainloaderconfig)                                                                              | No       | `{}`    | `DBX_LOADER / --loader`                                                 | How `dbx.config.*` files are imported (tsconfig discovery).                                                                                                                                |         |
| <a id="option-templates"></a>[`templates`](/config/template-demos/config-docs#option-templates)                                                             | `boolean \| `[`ToolchainTemplatesConfig`](#type-toolchaintemplatesconfig)                                                                        | No       | `{}`    | `DBX_TEMPLATES / --templates`                                           | Template sources / scaffolding.                                                                                                                                                            |         |
| <a id="option-registry"></a>[`registry`](/config/template-demos/config-docs#option-registry)                                                                | `boolean \| `[`ToolchainRegistryConfig`](#type-toolchainregistryconfig)                                                                          | No       | `{}`    | `DBX_REGISTRY / --registry`                                             | Allow/deny host and path globs for template/provider registries.                                                                                                                           |         |
| <a id="option-catalogs"></a>[`catalogs`](/config/template-demos/config-docs#option-catalogs)                                                                | `boolean \| `[`ToolchainCatalogsConfig`](#type-toolchaincatalogsconfig)                                                                          | No       | `{}`    | `DBX_CATALOGS / --catalogs`                                             | Package catalogs written to the package manager catalog file (`catalog:`).                                                                                                                 |         |
| <a id="option-vite"></a>[`vite`](/config/template-demos/config-docs#option-vite)                                                                            | `boolean \| `[`ToolchainViteConfig`](#type-toolchainviteconfig)                                                                                  | No       | `{}`    | `DBX_VITE / --vite`                                                     | The full Vite+ config; `dbx sync` writes the root `vite.config.ts` from it.                                                                                                                |         |
| <a id="option-watch"></a>[`watch`](/config/template-demos/config-docs#option-watch)                                                                         | `boolean \| `[`ToolchainWatchConfig`](#type-toolchainwatchconfig)                                                                                | No       | `{}`    | `DBX_WATCH / --watch`                                                   | Watch behaviour for `dbx watch`.                                                                                                                                                           |         |
| <a id="option-sync"></a>[`sync`](/config/template-demos/config-docs#option-sync)                                                                            | `boolean \| `[`ToolchainSyncConfig`](#type-toolchainsyncconfig)                                                                                  | No       | `{}`    | `DBX_SYNC / --sync`                                                     | `dbx sync` behaviour (formatting of the generated managed files).                                                                                                                          |         |
| <a id="option-logger"></a>[`logger`](/config/template-demos/config-docs#option-logger)                                                                      | `boolean \| `[`ToolchainLoggerConfig`](#type-toolchainloggerconfig)                                                                              | No       | `{}`    | `DBX_LOGGER / --logger`                                                 | Logging level, colours and prefix for toolchain output.                                                                                                                                    |         |
| <a id="option-providers"></a>[`providers`](/config/template-demos/config-docs#option-providers)                                                             | `boolean \| `[`ToolchainProvidersConfig`](#type-toolchainprovidersconfig)                                                                        | No       | `{}`    | `DBX_PROVIDERS / --providers`                                           | Provider command behaviour (eg. colour for the passthrough commands).                                                                                                                      |         |
| <a id="option-mcp"></a>[`mcp`](/config/template-demos/config-docs#option-mcp)                                                                               | `boolean \| `[`ToolchainMcpConfig`](#type-toolchainmcpconfig)                                                                                    | No       | `{}`    | `DBX_MCP / --mcp`                                                       | Install the official dbx skill (and MCP helpers) into AI agent harnesses.                                                                                                                  |         |
| <a id="option-hooks-afterload"></a>[`hooks.afterLoad`](/config/template-demos/config-docs#option-hooks-afterload)                                           | `(info: { cwd: string; config: ToolchainConfig; tokens: Replacements; path?: string }) => Awaitable<void>`                                       | No       | `{}`    | `DBX_HOOKS_AFTERLOAD / --hooks-after-load`                              | Runs after the config is loaded and its tokens are resolved.                                                                                                                               |         |
| <a id="option-hooks-beforesync"></a>[`hooks.beforeSync`](/config/template-demos/config-docs#option-hooks-beforesync)                                        | `(ctx: SyncContext) => Awaitable<void>`                                                                                                          | No       | `{}`    | `DBX_HOOKS_BEFORESYNC / --hooks-before-sync`                            | Runs once before the sync tasks.                                                                                                                                                           |         |
| <a id="option-hooks-beforetask"></a>[`hooks.beforeTask`](/config/template-demos/config-docs#option-hooks-beforetask)                                        | `(info: { task: SyncTask; ctx: SyncContext }) => Awaitable<void>`                                                                                | No       | `{}`    | `DBX_HOOKS_BEFORETASK / --hooks-before-task`                            | Runs before each sync task.                                                                                                                                                                |         |
| <a id="option-hooks-aftertask"></a>[`hooks.afterTask`](/config/template-demos/config-docs#option-hooks-aftertask)                                           | `(info: { task: SyncTask; ctx: SyncContext; files?: ManagedFile[] }) => Awaitable<void>`                                                         | No       | `{}`    | `DBX_HOOKS_AFTERTASK / --hooks-after-task`                              | Runs after each sync task, with the files it produced (if any).                                                                                                                            |         |
| <a id="option-hooks-aftersync"></a>[`hooks.afterSync`](/config/template-demos/config-docs#option-hooks-aftersync)                                           | `(info: { cwd: string; config: ToolchainConfig; result: SyncSummary }) => Awaitable<void>`                                                       | No       | `{}`    | `DBX_HOOKS_AFTERSYNC / --hooks-after-sync`                              | Runs once after the sync tasks with the result summary.                                                                                                                                    |         |
| <a id="option-hooks-beforeversion"></a>[`hooks.beforeVersion`](/config/template-demos/config-docs#option-hooks-beforeversion)                               | `(info: { cwd: string; version: string; previousVersion: string; changelog?: `[`ChangelogConfig`](#type-changelogconfig)` }) => Awaitable<void>` | No       | `{}`    | `DBX_HOOKS_BEFOREVERSION / --hooks-before-version`                      | Runs after the bump is planned and before `dbx changelog` writes versions/changelogs.                                                                                                      |         |
| <a id="option-hooks-afterversion"></a>[`hooks.afterVersion`](/config/template-demos/config-docs#option-hooks-afterversion)                                  | `(info: { cwd: string; version: string; changelog?: `[`ChangelogConfig`](#type-changelogconfig)` }) => Awaitable<void>`                          | No       | `{}`    | `DBX_HOOKS_AFTERVERSION / --hooks-after-version`                        | Runs after `dbx changelog` writes the new versions and changelogs.                                                                                                                         |         |
| <a id="option-hooks-onchange"></a>[`hooks.onChange`](/config/template-demos/config-docs#option-hooks-onchange)                                              | `(info: { path?: string }) => Awaitable<void>`                                                                                                   | No       | `{}`    | `DBX_HOOKS_ONCHANGE / --hooks-on-change`                                | Runs on every watch-triggered change.                                                                                                                                                      |         |
| <a id="option-docsdemo"></a>[`docsDemo`](/config/template-demos/config-docs#option-docsdemo)                                                                | `boolean \| { enabled?: boolean; label?: string }`                                                                                               | No       | `{}`    | `DBX_DOCSDEMO / --docs-demo`                                            | Demo-only docs section added by the extended toolchain schema (not part of the official `toolchainConfigSchema`).                                                                          |         |

## Examples

### Full Config

```json
{
    "toolchain": {
        "enabled": true,
        "project": {
            "type": "monorepo-root",
            "name": "acme-platform",
            "scope": "@acme",
            "author": "Acme Engineering <engineering@acme.example>",
            "license": "MIT",
            "homepage": "https://acme.example/platform",
            "repo": "https://github.com/acme/platform",
            "nodeVersion": "22",
            "packageManager": "yarn",
            "packageManagerVersion": "4.17.1",
            "description": "Acme platform monorepo: web, API, docs and shared packages."
        },
        "ci": {
            "ci": true,
            "changelog": true,
            "release": true,
            "issues": true,
            "sync": true,
            "dependabot": true
        },
        "changelog": {
            "commitlint": {
                "scopes": ["api", "web", "docs", "tooling"]
            },
            "versioning": {
                "target": "individual"
            },
            "vscode": true
        },
        "fmt": {
            "vscode": true,
            "oxc": {
                "semi": true,
                "singleQuote": true,
                "trailingComma": "all",
                "printWidth": 100
            }
        },
        "lint": {
            "vscode": true,
            "oxc": true
        },
        "tsconfig": {
            "refs": true,
            "aliases": true,
            "composite": true,
            "auto": true
        },
        "loader": {
            "tsconfig": true
        },
        "templates": {
            "sources": [
                {
                    "type": "local",
                    "locate": "./templates",
                    "kind": "application"
                }
            ]
        },
        "registry": {
            "templates": {
                "allow": ["https://github.com/acme/**", "*.acme.example"],
                "deny": ["https://*.untrusted.example/**"]
            },
            "providers": {
                "allow": ["https://registry.npmjs.org/**"]
            }
        },
        "catalogs": {
            "packages": {
                "typescript": "^5.9.0",
                "vitest": "^4.0.0",
                "zod": "^4.0.0",
                "vite-plus": "^0.1.0"
            },
            "named": {
                "react": {
                    "react": "^19.0.0",
                    "react-dom": "^19.0.0"
                }
            }
        },
        "vite": {
            "config": "vite.config.ts",
            "shim": "runtime",
            "fmt": {
                "semi": true,
                "singleQuote": true
            },
            "lint": true,
            "test": {
                "include": ["**/*.test.ts"]
            }
        },
        "watch": {
            "enabled": true,
            "debounce": 150,
            "gitignore": true
        },
        "sync": {
            "enabled": true,
            "format": {
                "enabled": true,
                "fix": true
            }
        },
        "logger": {
            "enabled": true,
            "level": "info",
            "color": true,
            "name": "dbx"
        },
        "providers": {
            "enabled": true,
            "color": true
        },
        "mcp": {
            "enabled": true,
            "skills": true
        },
        "docsDemo": {
            "enabled": true,
            "label": "docs-demo"
        }
    }
}
```

### Generated Outputs

```json
{
    "types": [
        "types/config.ts",
        "types/env.ts",
        "types/dbx-env.d.ts",
        "types/vendor/github-workflow.ts",
        "types/vendor/gitlab-ci.ts",
        "types/vendor/azure-pipelines.ts"
    ],
    "docs": [
        "docs/reference/configuration/index.md",
        "docs/reference/configuration/cli.md",
        "docs/reference/configuration/env.md"
    ],
    "metadata": ["config.json", "cli-options.json"],
    "schema": ["config.schema.json"],
    "env": [".env.example"],
    "vite": ["vite.config.ts"],
    "workflows": [
        ".github/workflows/ci.yml",
        ".github/workflows/changelog.yml",
        ".github/workflows/release.yml",
        ".github/workflows/sync.yml"
    ]
}
```
