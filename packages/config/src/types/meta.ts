import type { CliArgument } from '@deltabox/toolchain/shared/types';

import type { ConfigValueType } from './definition.js';

/** One code example rendered by the fetch-docs/code-docs markdown templates. */
export interface ConfigDocsCodeExample {
    /** Language id used for the code fence (curl/bash/js/ts/python/http/graphql/json...). */
    language: string;
    /** Optional tab label (defaults to the language). */
    label?: string;
    /** Code sample content. */
    code: string;
    /** Optional example title. */
    title?: string;
}

/** A request parameter/field description for API-style markdown docs. */
export interface ConfigDocsParam {
    name: string;
    /** Parameter location (path/query/header/cookie/body/graphql). */
    in?: 'path' | 'query' | 'header' | 'body' | 'cookie' | 'graphql' | (string & {});
    type?: string;
    required?: boolean;
    default?: unknown;
    description?: string;
    example?: unknown;
}

/** One response block for API-style markdown docs. */
export interface ConfigDocsResponse {
    status?: number | string;
    code?: number | string;
    description?: string;
    headers?: Record<string, string>;
    body?: unknown;
    data?: unknown;
    example?: unknown;
    contentType?: string;
}

/** Authentication metadata for API-style markdown docs. */
export interface ConfigDocsAuth {
    type?: string;
    scheme?: string;
    header?: string;
    in?: string;
    name?: string;
    env?: string;
    description?: string;
    bearer?: boolean;
    value?: string;
}

/** Request metadata for API-style markdown docs. */
export interface ConfigDocsRequest {
    method?: string;
    path?: string;
    url?: string;
    headers?: Record<string, string>;
    query?: Record<string, unknown>;
    params?: ConfigDocsParam[] | Record<string, unknown>;
    body?: unknown;
    data?: unknown;
    example?: unknown;
    contentType?: string;
    graphql?: ConfigDocsGraphQL;
}

/** GraphQL operation metadata for API-style markdown docs. */
export interface ConfigDocsGraphQL {
    endpoint?: string;
    url?: string;
    query?: string;
    operationName?: string;
    variables?: Record<string, unknown>;
    headers?: Record<string, string>;
}

/** One method/function documented by the code-docs (SDK) markdown template. */
export interface ConfigDocsSdkMethod {
    name: string;
    description?: string;
    signature?: string;
    params?: ConfigDocsParam[] | Record<string, unknown>;
    options?: ConfigDocsParam[] | Record<string, unknown>;
    returns?: string;
    returnType?: string;
    returnDescription?: string;
    throws?: string | string[];
    since?: string;
    deprecated?: string | boolean;
    examples?: Record<string, string> | ConfigDocsCodeExample[];
    codeExamples?: Record<string, string> | ConfigDocsCodeExample[];
    [key: string]: unknown;
}

/** SDK metadata consumed by the code-docs markdown template. */
export interface ConfigDocsSdkMeta {
    /** SDK package name (eg. `@deltabox/toolchain`). */
    package?: string;
    /** Alias for `package`. */
    name?: string;
    /** Import line to render in the quick-start block. */
    import?: string;
    /** Module specifier used to build an import line from `exports`. */
    importPath?: string;
    description?: string;
    /** Named exports shown in the generated import line when `import` is omitted. */
    exports?: string[];
    /** Documented SDK methods/functions. */
    methods?: ConfigDocsSdkMethod[];
    /** Alias for `methods`. */
    functions?: ConfigDocsSdkMethod[];
    /** Named types rendered in the SDK types section. */
    types?: Record<string, string>;
    /** Getting-started / quick-start code examples. */
    examples?: Record<string, string> | ConfigDocsCodeExample[];
    codeExamples?: Record<string, string> | ConfigDocsCodeExample[];
    [key: string]: unknown;
}

/** One CLI option row documented by the cli-docs template. */
export interface ConfigDocsCliOption {
    /** Long flag (eg. `--check`) or declaration (`-c, --config <file>`). */
    flag?: string;
    /** Option name used as fallback when `flag` is omitted. */
    name?: string;
    /** Shorthand/alias flag (eg. `-c`). */
    short?: string;
    /** Value type label. */
    type?: string;
    required?: boolean;
    default?: unknown;
    description?: string;
    example?: unknown;
    choices?: readonly string[];
    hidden?: boolean;
    [key: string]: unknown;
}

/** One CLI positional argument documented by the cli-docs template. */
export interface ConfigDocsCliArgument {
    name: string;
    type?: string;
    required?: boolean;
    default?: unknown;
    description?: string;
    example?: unknown;
    [key: string]: unknown;
}

/** One full CLI/TUI example (shell command, script or transcript). */
export interface ConfigDocsCliExample {
    title?: string;
    description?: string;
    /** Code fence language. @default "bash" */
    language?: string;
    code: string;
    [key: string]: unknown;
}

/** One CLI command section documented by the cli-docs template. */
export interface ConfigDocsCliCommand {
    /** Command name (may include subcommands, eg. `project init`). */
    name: string;
    /** Full usage line (eg. `dbx sync [options]`). */
    usage?: string;
    description?: string;
    aliases?: readonly string[];
    args?: readonly ConfigDocsCliArgument[];
    options?: readonly ConfigDocsCliOption[];
    examples?: readonly (ConfigDocsCliExample | string)[] | Record<string, string>;
    [key: string]: unknown;
}

/** One TUI keybinding row. */
export interface ConfigDocsTuiKeyBinding {
    key: string;
    action: string;
    context?: string;
    description?: string;
    [key: string]: unknown;
}

/** One TUI pane/view description. */
export interface ConfigDocsTuiView {
    name: string;
    description?: string;
    keys?: readonly string[];
    [key: string]: unknown;
}

/** Interactive CLI/TUI metadata for the cli-docs template. */
export interface ConfigDocsTuiMeta {
    command?: string;
    description?: string;
    launch?: string;
    features?: readonly string[];
    views?: readonly ConfigDocsTuiView[];
    keys?: readonly ConfigDocsTuiKeyBinding[];
    examples?: readonly (ConfigDocsCliExample | string)[] | Record<string, string>;
    [key: string]: unknown;
}

/** CLI/TUI metadata for the cli-docs markdown template. */
export interface ConfigDocsCliMeta {
    /** Binary name. @default "dbx" */
    bin?: string;
    /** Alias for `bin`. */
    command?: string;
    version?: string;
    description?: string;
    usage?: string;
    /** Install command(s) shown in the CLI metadata table. */
    install?: string | readonly string[];
    /** Full CLI usage examples, shown prominently in Quick Start/Examples. */
    examples?: readonly (ConfigDocsCliExample | string)[] | Record<string, string>;
    commands?: readonly ConfigDocsCliCommand[];
    /** Extra global CLI options not derived from the config schema. */
    options?: readonly ConfigDocsCliOption[];
    tui?: ConfigDocsTuiMeta;
    [key: string]: unknown;
}

/**
 * Documentation metadata consumed by the built-in markdown templates
 * (`config-docs`, `fetch-docs` for REST/GraphQL API pages, `code-docs` for SDK
 * guides, `cli-docs` for CLI/TUI guides). Also available to custom templates.
 *
 * Every field is optional: templates infer titles, summaries, options, examples
 * and CLI commands from the general config meta first, and use `docs` fields as
 * fine-tuning overrides or to add template-specific sections.
 */
export interface ConfigDocsMeta {
    /**
     * Markdown template override for this scope. `fetch-docs` renders REST /
     * GraphQL API pages; `code-docs` renders SDK guides with code examples.
     */
    template?: 'config-docs' | 'fetch-docs' | 'code-docs' | 'cli-docs' | (string & {});
    title?: string;
    summary?: string;
    description?: string;
    apiVersion?: string;
    apiVersions?: string[];
    auth?: ConfigDocsAuth | ConfigDocsAuth[] | string | string[];
    method?: string;
    path?: string;
    url?: string;
    endpoint?: string;
    operationId?: string;
    tags?: string[];
    baseUrl?: string;
    headers?: Record<string, string>;
    query?: Record<string, unknown>;
    params?: ConfigDocsParam[] | Record<string, unknown>;
    body?: unknown;
    data?: unknown;
    request?: ConfigDocsRequest;
    response?: ConfigDocsResponse;
    responses?: ConfigDocsResponse[];
    statusCodes?: Record<string, string> | Array<number | string | ConfigDocsResponse>;
    examples?: Record<string, unknown>;
    codeExamples?: Record<string, string> | ConfigDocsCodeExample[];
    codeSamples?: Record<string, string> | ConfigDocsCodeExample[];
    graphql?: ConfigDocsGraphQL;
    sdk?: ConfigDocsSdkMeta;
    cli?: ConfigDocsCliMeta;
    /**
     * Extra link targets for referenced types/options/methods/status codes or
     * any inline-code token (`\`Name\`` -> URL/anchor).
     */
    links?: Record<string, string>;
    /**
     * Base URL of the config-docs reference (eg. `/config/template-demos/config-docs`)
     * used to link configuration option rows to their `#option-<path>` anchors.
     */
    configDocsUrl?: string;
    [key: string]: unknown;
}

export type ConfigMeta = ConfigBaseMeta &
    ConfigEnvMeta &
    ConfigTypeMeta &
    ConfigCliMeta &
    ConfigDocsMetaContainer;

/** Container keeping the `docs` metadata key strongly typed on ConfigMeta. */
export interface ConfigDocsMetaContainer {
    /** Documentation-template metadata (fetch-docs/code-docs/custom templates). */
    docs?: ConfigDocsMeta;
}

/**
 * The metadata attached to a Zod leaf via `.meta()` to describe the
 * generated config that backs the config value.
 */
export interface ConfigBaseMeta {
    /** Identifier for this config eg. `ToolchainLoggerConfig`.  */
    id?: string;
    /** Human-readable description (added to the generated types' JSDocs, generated .env and markdown files). */
    description?: string;
    /** Whether the var has no safe default and must be set. */
    required?: boolean;
    /** Mark this config as deprecated (`@deprecated` in the generated types). */
    deprecated?: boolean;
    /** Optional deprecation message shown after `@deprecated` / `**Deprecated**`. */
    deprecationMessage?: string;
    /** Add custom example(s) that will be added to the generated documentation. */
    example?: string[] | string;
    /** Version or date this option was introduced (`@since`). */
    since?: string;
    /**
     * A hand-written TypeScript type for values JSON Schema cannot express
     * (functions/callbacks). Emitted in generated types and markdown.
     */
    tsType?: string;
    /** Related link(s) for the option (`@see`). */
    see?: string[] | string;
    /** Extra notes shown after the description (`@remarks`). */
    remarks?: string;
    /** Mark the option as experimental (`@experimental`). */
    experimental?: boolean;
    /** Mark the option as alpha (`@alpha`). */
    alpha?: boolean;
    /** Mark the option as beta (`@beta`). */
    beta?: boolean;
    /**
     * `true` marks the value as a secret: it stays listed, but its default and
     * examples are never emitted or logged. The object form hides the field
     * from generated outputs per target ({@link ConfigVisibility}): `env`
     * hides its env var, `cli` hides its flag, `file` hides the config field.
     * @default false
     */
    secret?: ConfigVisibility;
    /** The scope the variable belongs to. */
    scope?: string;
    /**
     * `true` marks the env var as safe to expose to the browser (typed on
     * `import.meta.env`). The object form sets the field's visibility in
     * generated outputs per target ({@link ConfigVisibility}): `false` hides
     * the target, and `public: { env: true }` also marks the env var as
     * browser-safe. Every target is public by default.
     */
    public?: ConfigVisibility;
    /**
     * The resolved-config default, when it differs from the raw env default
     * (e.g. the positive field behind a negative-named CLI flag).
     */
    defaultValue?: unknown;
}

/**
 * The metadata attached to a Zod leaf via `.meta()` to describe the
 * generated environment variable that backs the config value.
 */
export interface ConfigEnvMeta {
    /** The env var name, e.g. `MYAPP_AUTH_PASSWORD` (optional for non-env configs). */
    envName?: string;
    /**
     * The env var name, e.g. `MYAPP_AUTH_PASSWORD` (optional for non-env configs).
     * @deprecated use `envName` instead.
     */
    env?: string;
    /**
     * Store the value at a different dotted config path, e.g. `auth.password`
     * instead of the resolved one. The path is relative to the scope (`outDir`
     * in the `cli` scope, stored at `cli.outDir`); a leading `<scope>.` is
     * accepted and stripped. It must name a field of the schema.
     */
    envPath?: string;
    /**
     * Fallback env var names, read in order when the `envName` variable is
     * not set or is blank, e.g. `['MYAPP_OUT_DIR']` next to
     * `envName: 'MYAPP_CLI_OUT_DIR'`: the specific `envName` always wins over
     * its aliases, and a blank variable never hides a later name.
     * The generated docs list aliases next to the env name; generated `.env`
     * files only list `envName`.
     */
    envAliases?: string[];
    /**
     * Use a different dotted config path, e.g. `auth.password` instead of the resolved one.
     * @deprecated use `envPath` instead.
     */
    path?: string;
    /**
     * `true` opts the field into an env var named after its config path;
     * `false` keeps it out of the env vars (not read, not documented), even
     * with `envName` set.
     * @deprecated set `envName`, `envAliases` or `envPath` to opt in, and leave
     * them out to keep a value CLI-only. Use `secret: { env: true }` to keep an
     * env var out of the generated outputs.
     */
    envExpose?: boolean;
}

/** A generated-output target of {@link ConfigVisibility}. */
export type ConfigVisibilityTarget = 'env' | 'cli' | 'file';

/**
 * The `public`/`secret` metadata: a boolean, or a per-target map.
 *
 * - `env`: the env var (env.md, the env types, the `.env` template, the env
 *   column of the docs). It is still read at runtime.
 * - `cli`: the CLI flag (help, CLI docs). It is still parsed.
 * - `file`: the config field itself (the reference docs, the JSON Schema and
 *   the generated types). Its env var and flag follow their own targets.
 *
 * `secret: { <target>: true }` or `public: { <target>: false }` hides the
 * target. An object or scope passes its targets to every field below it; the
 * nearest setting wins.
 */
export type ConfigVisibility = boolean | Partial<Record<ConfigVisibilityTarget, boolean>>;

/**
 * The metadata attached to a Zod leaf via `.meta()` to describe the
 * generated type that backs the config value.
 */
export interface ConfigTypeMeta {
    /**
     * The generated type/interface name eg. `ToolchainTsconfigConfig`.
     *
     * Defaults to the zod schema's `.meta({ id: <value> })` ({@link ConfigBaseMeta.id})
     * and falls back to `<PascalScope>Config`.
     */
    typeName?: string;
}

/**
 * Normalized metadata for one config-backed CLI option.
 *
 * Every field is optional: unset values are derived from the schema (the
 * dotted path, the value type, its default and description) or the legacy
 * `cliFlag` / `cliFlagShort` aliases.
 */
export interface ConfigCliOptionMeta {
    /** The long flag, e.g. `--base-url` (defaults to the kebab-case config path). */
    flag?: string;
    /** The shorthand flag, e.g. `-u`. */
    short?: string;
    /** Human-readable description (defaults to the schema `.describe()`). */
    description?: string;
    /** The value type, when the schema is an ambiguous union/array. */
    type?: ConfigValueType | 'boolean' | (string & {});
    /** Coerce one raw CLI string into the config value (overrides the type). */
    parse?: (value: string) => unknown;
    /** The resolved default value shown in help/docs. */
    default?: unknown;
    /** Allowed values, when the schema is an enum. */
    choices?: readonly string[];
    /** Collect repeated occurrences into an array (`--tag a --tag b`). */
    multiple?: boolean;
    /** Whether the config value is required. */
    required?: boolean;
    /** Keep the option registered but out of the generated docs. */
    hidden?: boolean;
}

/**
 * Metadata for a config scope exposed as a CLI command (the object/scope
 * schema carries it). `false` opts the scope out of automatic command
 * generation.
 */
export interface ConfigCliCommandMeta {
    /** The command name (defaults to the schema scope key). */
    name?: string;
    /** Human-readable description (defaults to the scope `.describe()`). */
    description?: string;
    /** Command aliases registered by the CLI. */
    aliases?: readonly string[];
    /** Keep the command registered but out of the generated docs. */
    hidden?: boolean;
    /** Forward unknown options/operands (provider passthroughs). */
    passthrough?: boolean;
    /** Positional arguments the command accepts. */
    args?: readonly CliArgument[];
}

/**
 * The metadata attached to a Zod leaf via `.meta()` to describe the
 * generated cli flag that backs the config value.
 */
export interface ConfigCliMeta {
    /** Use a different CLI flag, e.g. CLI flag, e.g. `--base-url` instead of the resolved one. */
    cliFlag?: string;
    /** Shorthand CLI flag, e.g. `-u`. */
    cliFlagShort?: string;
    /**
     * Normalized CLI option metadata. `false` prunes this field (and its
     * subtree) from generated CLI options; it does not hide the value from the
     * env/types/docs generators.
     */
    cli?: false | ConfigCliOptionMeta;
    /** Command metadata for object/scope schemas; `false` opts the scope out. */
    cliCommand?: false | ConfigCliCommandMeta;
    /**
     * `true` opts the field into a CLI flag named after its config path;
     * `false` prunes the field (and its subtree) from the CLI, like `cli: false`.
     * @deprecated set `cli` (`cli: {}` is enough), `cliFlag` or `cliFlagShort`
     * to opt in, and `cli: false` to opt out. Use `secret: { cli: true }` to
     * hide a flag from help and the CLI docs.
     */
    cliExpose?: boolean;
}
