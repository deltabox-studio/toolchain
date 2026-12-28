# Describe a scope

Each top-level key is a **scope**; its value is a Zod schema, an untyped
(JSON-Schema-shaped) schema, a JSON Schema, an OpenAPI 3.x+ schema or document
(3.0, 3.1, 3.2 and later), a plain object, a primitive, or an array of schema
parts. A single schema (not keyed by scope) is treated as one `config` scope.

- [Zod](#zod)
- [Untyped](#untyped)
- [JSON Schema](#json-schema)
- [OpenAPI](#openapi)
- [Conversion helpers](#conversion-helpers)
- [Plain objects](#plain-objects)
- [Primitives](#primitives)
- [Arrays](#arrays)
- [Base groups](#base-groups)

A schema must satisfy `ConfigSchema`:

```ts
import type { Schema as SchemaType } from 'untyped';
import type { ZodType } from 'zod';

/** A resolved untyped schema carrying the config metadata. */
export type ConfigSchemaType = SchemaType & ConfigMeta;

/** A plain JSON-ish value used as a schema default (`{ port: 3000 }`). */
export type ConfigPlainValue =
    | string
    | number
    | boolean
    | bigint
    | null
    | undefined
    | ConfigPlainValue[]
    | { [key: string]: ConfigPlainValue };

/** A Zod schema, a resolved untyped schema, or a plain value/default. */
export type ConfigSchemaInput = ZodType | ConfigSchemaType | ConfigPlainValue;

/** A single schema, a list of schemas, or scoped schemas keyed by scope name. */
export type ConfigSchema<Scope extends ConfigScope = ConfigScope> =
    | ConfigSchemaInput
    | ConfigSchemaInput[]
    | Record<Scope, ConfigSchemaInput | ConfigSchemaInput[]>;
```

A scope map is the usual shape:

```ts
export const scopes = {
    server: serverConfig, // Zod
    frontend: frontendConfig, // untyped or plain
    cli: 3000, // primitive
};
```

and is used to create the [config engine](/guide/config-generator/create-the-engine).

## Zod

Zod is the richest input: it validates, supplies defaults and carries `.meta()`
metadata for the generated env/CLI/types/docs.

```ts
import { z } from 'zod';

export const serverConfig = z.object({
    base: z.object({
        port: z.number().default(3000).meta({
            // ConfigMeta
            envName: 'MYAPP_PORT',
            description: 'HTTP port',
        }),
        host: z.string().default('0.0.0.0').meta({
            // ConfigMeta
            envName: 'MYAPP_HOST',
            description: 'Bind address',
        }),
    }),
    auth: z.object({
        password: z.string().meta({
            // ConfigMeta
            envName: 'MYAPP_AUTH_PASSWORD',
            description: 'Admin password',
            required: true,
            secret: true,
        }),
        tokenTtl: z.number().default(3600).meta({
            // ConfigMeta
            envName: 'MYAPP_AUTH_TOKEN_TTL',
            description: 'Session lifetime (seconds)',
        }),
    }),
});
```

`z.toJSONSchema` is used internally, so unions, enums, tuples, records and
nullable values keep their shape in the generated types, markdown and JSON
Schema. Values JSON Schema cannot represent (functions) can declare
`.meta({ tsType: '...' })`.

### Env vars and CLI flags are opt-in

A field is private by default: it is not read from an env var and gets no CLI
flag until its own metadata opts in. Opting in is per field; it is not
inherited from an object or scope.

- **Env vars**: a field is read from an env var when it sets `envName`,
  `envAliases` or `envPath`.
- **CLI flags**: a field gets a flag when it sets `cli` option metadata
  (`cli: {}` is enough), `cliFlag` or `cliFlagShort`. An `envName` does not
  create a flag. `cli: false` removes a field and its subtree from the flags,
  even where a field below it opts in.

Plain object schemas cannot carry metadata, so their fields are never read
from env vars or flags.

::: warning Deprecated: `envExpose` and `cliExpose`
`envExpose` and `cliExpose` still work but are deprecated. `true` opts the
field in under a name derived from its config path, like `envPath` or `cli: {}`.
`envExpose: false` keeps the field out of env vars, even with `envName` set.
`cliExpose: false` works like `cli: false`. Set the env or CLI keys above
instead, and use `secret: { env: true }` or `secret: { cli: true }` to hide an
env var or flag from the generated outputs.
:::

```ts
const cli = z.object({
    outDir: z.string().optional().meta({ envPath: 'outDir', cli: {} }), // MYAPP_OUTDIR, --out-dir
    token: z.string().optional().meta({ envName: 'MYAPP_TOKEN' }), // env var only
    cache: z.string().optional(), // config file only
});
```

### Hide a field from generated outputs

`public` and `secret` also take a per-target object, `{ env, cli, file }`,
that decides where an opted-in field shows up in the generated outputs.
Every target is public by default. `secret: { <target>: true }` or
`public: { <target>: false }` hides it:

| Target | Hides                                                                                    | At runtime                   |
| ------ | ---------------------------------------------------------------------------------------- | ---------------------------- |
| `env`  | the env var in `env.md`, the env types, generated `.env` files and the docs' env column  | still read                   |
| `cli`  | the flag in `--help` and the CLI docs (the option is registered as `hidden`)             | still parsed                 |
| `file` | the config field in the reference docs, the template docs, the JSON Schema and the types | still resolved and validated |

`file` is independent of the other two: a field with `secret: { file: true }`
keeps its env var and flag. Set on an object or scope, the targets apply to
every field below it, and the nearest setting wins (hiding `file` on an object
hides its whole subtree).

```ts
const server = z.object({
    // Listed in the docs, but neither in env.md nor in --help.
    token: z.string().meta({ envName: 'MYAPP_TOKEN', cli: {}, secret: { env: true, cli: true } }),
    // Set only through MYAPP_DEBUG_PORT; left out of the reference and the JSON Schema.
    debugPort: z
        .number()
        .optional()
        .meta({ envName: 'MYAPP_DEBUG_PORT', secret: { file: true } }),
});
```

The boolean forms keep their meaning: `secret: true` keeps the field listed
but never emits its default or examples, and `public: true` (or
`public: { env: true }`) marks the env var as browser-safe, so it is typed on
`import.meta.env`.

### Env names, paths and aliases

- `envName` is the env var for the field. A field that opts in through
  `envPath` or `envAliases` without an `envName` also reads a name generated
  from the field's path inside its scope: the
  prefix, then the path with `.` turned into `_`, upper-cased. The scope name is not part of it
  and camelCase is not split, so `outDir` in the `cli` scope reads
  `MYAPP_OUTDIR` and a nested `auth.tokenTtl` reads `MYAPP_AUTH_TOKENTTL`. Set
  `envName` (and `envAliases`) for any other name, such as `MYAPP_CLI_OUT_DIR`.
- `envAliases` lists fallback env var names (eg. a short `MYAPP_OUT_DIR` next
  to `MYAPP_CLI_OUT_DIR`). The resolver takes the first variable that is set and
  not blank, in this order: `envName`, each alias in order, then the
  path-generated name. So the specific `envName` always wins over its aliases,
  and an empty variable (`MYAPP_CLI_OUT_DIR=`) falls through to the next
  name instead of hiding it. The generated
  reference docs list them next to the env name (`- **Env aliases**`, or
  `(aliases: ...)` in tables); generated `.env` files only list `envName`.
- `envPath` stores the value at another field path. It is **relative to the
  scope**: in a `cli` scope, `envPath: 'outDir'` is stored at `cli.outDir`. A
  leading `cli.` is accepted and stripped, and a path that names no field of the
  scope throws instead of being silently dropped by validation.
- Enum values read from env or the CLI are trimmed and matched ignoring case
  (`DEBUG` resolves to `debug`).

```ts
export const cli = z.object({
    outDir: z
        .string()
        .optional()
        .meta({
            envName: 'MYAPP_CLI_OUT_DIR',
            envAliases: ['MYAPP_OUT_DIR'],
        }),
    logLevel: z.enum(['debug', 'info', 'warn']).optional().meta({
        envName: 'MYAPP_LOG_LEVEL',
    }),
});
```

## Untyped

An untyped schema is the resolved JSON-Schema-like shape. It is useful when the
schema comes from a JSON file, a remote source or hand-written definitions.

```ts
export const serverConfig = {
    type: 'object',
    properties: {
        base: {
            type: 'object',
            properties: {
                port: {
                    type: 'number',
                    default: 3000,
                    envName: 'MYAPP_PORT',
                    description: 'HTTP port',
                },
                host: { type: 'string', default: '0.0.0.0' },
            },
        },
        auth: {
            type: 'object',
            properties: {
                password: {
                    type: 'string',
                    required: true,
                    secret: true,
                    envName: 'MYAPP_AUTH_PASSWORD',
                },
            },
        },
    },
};
```

Untyped leaves support the same `ConfigMeta` keys as Zod leaves (`envName`,
`description`, `required`, `secret`, `cliFlag`, ...), plus `type`, `properties`,
`required`, `default`, `items`, `enum`, `anyOf`/`oneOf` and `$ref`/`$defs`.

## JSON Schema

JSON Schema documents (Draft 2020-12, plus Draft-07/04 constructs) can be used
directly as a schema input. Every input is normalized internally into named Zod
schemas with local `$defs`/`$ref` definitions, then validated and generated
like a Zod schema.

```ts
export const serverConfig = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    type: 'object',
    properties: {
        base: {
            type: 'object',
            properties: {
                port: {
                    type: 'integer',
                    minimum: 1,
                    default: 3000,
                    description: 'HTTP port',
                    envName: 'MYAPP_PORT',
                },
            },
            additionalProperties: false,
        },
    },
    $defs: {
        Mode: { type: 'string', enum: ['dev', 'prod'] },
    },
};
```

Validation keywords (`minimum`, `pattern`, `enum`, `required`, `anyOf`,
`allOf`, `oneOf`, `not`, `if`/`then`/`else`, `$defs`/`$ref`, ...) are enforced
through the converted Zod schema. Objects without `additionalProperties: false`
allow extra keys; explicit `additionalProperties: false` produces closed objects.

### Config metadata

JSON Schema nodes accept every [`ConfigMeta`](#meta) key directly
(`envName`, `description`, `secret`, `cliFlag`, `cli`, ...) or with an `x-`
prefix (`x-envName`, `x-secret`, `x-cliFlag`, ...). Metadata on `$defs` entries
and on `$ref` siblings is preserved:

```json
{
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "type": "object",
    "required": ["port"],
    "additionalProperties": false,
    "properties": {
        "port": {
            "type": "integer",
            "minimum": 1,
            "default": 3000,
            "description": "HTTP port",
            "envName": "MYAPP_PORT",
            "x-cliFlag": "--port",
            "examples": [3000, 8080]
        },
        "token": {
            "type": "string",
            "required": true,
            "secret": true,
            "x-envName": "MYAPP_TOKEN"
        },
        "mode": {
            "$ref": "#/$defs/Mode",
            "description": "Runtime mode"
        }
    },
    "$defs": {
        "Mode": {
            "type": "string",
            "enum": ["dev", "prod"],
            "deprecated": "Use NODE_ENV instead"
        }
    }
}
```

- Object `required: ["port"]` controls property validation and generated type
  requiredness; leaf `required: true` (or `x-required: true`) marks the config
  variable as required for env/CLI handling.
- `default` is the runtime default; `defaultValue` is explicit config metadata
  when the resolved default differs.
- `examples` (or `example`) becomes the docs `example` metadata.
- `deprecated: "Message"` becomes `deprecated: true` plus
  `deprecationMessage: "Message"`.

Use an explicit wrapper when an object is ambiguous or when you want to force
the format:

```ts
import { jsonSchema } from '@deltabox/toolchain/config';

const schema = jsonSchema({ type: 'object', properties: {/* ... */} });
```

## OpenAPI

OpenAPI **3.x+** Schema Objects and full OpenAPI documents are supported:
3.0, 3.1, 3.2 and later 3.x versions (and newer major versions). OpenAPI 3.0
constructs (`nullable`, boolean `exclusiveMinimum`/`exclusiveMaximum`, singular
`example`, `#/components/schemas/...` refs) are converted to the canonical JSON
Schema form automatically. OpenAPI 3.1, 3.2+ Schema Objects use the JSON Schema
2020-12 dialect and are read as-is. A document with a single
`components.schemas` entry is selected automatically. For multiple entries,
select one with `openApiDocument(doc, { schema: 'Server' })` (or `openApi.schema`
options on the converter helpers).

```ts
import { openApiDocument } from '@deltabox/toolchain/config';

const engine = createConfigEngine({
    schema: {
        server: openApiDocument(openApiJson, { schema: 'ServerConfig' }),
    },
});
```

The full OpenAPI document shape (`paths`, `info`, ...) is accepted; only the
selected `components.schemas` definition (and its local references) is used.
Swagger/OpenAPI 2.0 inputs are rejected with a conversion error. External
`$ref`s are not fetched; bundle them locally first.

### Config metadata

OpenAPI Schema Objects accept the same [`ConfigMeta`](#meta) keys, either
directly or as `x-` vendor extensions (`x-envName`, `x-secret`, `x-cliFlag`,
...). Metadata on component schemas and `$ref` siblings is preserved. For
OpenAPI 3.0, `nullable`, `example` and boolean exclusive bounds are normalized
to standard JSON Schema before validation and generation:

```json
{
    "openapi": "3.2.0",
    "info": { "title": "My API", "version": "1.0.0" },
    "paths": {},
    "components": {
        "schemas": {
            "ServerConfig": {
                "type": "object",
                "required": ["port"],
                "additionalProperties": false,
                "properties": {
                    "port": {
                        "type": "integer",
                        "minimum": 1,
                        "default": 3000,
                        "description": "HTTP port",
                        "x-envName": "MYAPP_PORT",
                        "x-cliFlag": "--port",
                        "example": 3000
                    },
                    "token": {
                        "type": "string",
                        "required": true,
                        "x-secret": true,
                        "x-envName": "MYAPP_TOKEN"
                    },
                    "mode": {
                        "$ref": "#/components/schemas/Mode",
                        "description": "Runtime mode"
                    }
                }
            },
            "Mode": {
                "type": "string",
                "enum": ["dev", "prod"],
                "deprecated": "Use NODE_ENV instead"
            }
        }
    }
}
```

OpenAPI-specific annotations: `title`, `readOnly` and `writeOnly` are
preserved; `discriminator`, `xml` and `externalDocs` are stripped during
normalization; `$schema`, `$id`, `$comment` and `jsonSchemaDialect` are
managed/stripped. `deprecated`, `examples`/`example`, `default` and
`required` work the same as in JSON Schema inputs.

When writing OpenAPI output, set `version` to `'3.0'`, `'3.1'`, `'3.2'`,
`'3.2.0'`, `'4.0'`, etc. `3.0` emits the OpenAPI 3.0 dialect (default document
version `3.0.3`); `3.1`+ emits the JSON Schema 2020-12 dialect (`3.1` defaults
to `3.1.0`, `3.2` to `3.2.0`).

## GraphQL

GraphQL SDL strings are supported via the `graphqlSchema(sdl, options?)` wrapper
(remote `.graphql`/`.gql` files are wrapped automatically). The root type
defaults to `Config`, then `Query`, then a single object/input type; override
with `graphql: { type: 'MyInput' }`. Custom scalars map via
`graphql: { scalars: { DateTime: { type: 'string', format: 'date-time' } } }`.

```ts
import { graphqlSchema } from '@deltabox/toolchain/config';

const schema = graphqlSchema(
    [
        'scalar DateTime',
        '"Server configuration"',
        'input Config {',
        '  "HTTP port"',
        '  port: Int! = 3000 @dbx(envName: "APP_PORT", cliFlag: "--port")',
        '  host: String = "localhost" @dbx(envName: "APP_HOST")',
        '  mode: Mode = dev',
        '  token: String! @dbx(secret: true, envName: "APP_TOKEN")',
        '}',
        'enum Mode { dev prod }',
    ].join('\n'),
    { graphql: { type: 'Config' } }
);
```

Descriptions, non-null (`!` → required), list types, default values, enums,
interfaces, unions, recursive object types and `@deprecated(reason: "…")` are
preserved. Config metadata is attached with `@dbx(...)` (or `@config(...)`)
directives using the same config meta keys and object/list literals, e.g.
`@dbx(envName: "APP_PORT", secret: true, docs: { template: "fetch-docs" })`.

## Remote inputs

Remote schema inputs can be fetched from HTTP(S) URLs. Synchronous config
initialization (`createConfigEngine`, `createSchemaConverter`, `parseConfig`,
...) rejects remote inputs with a clear `REMOTE_INPUT_REQUIRES_ASYNC` error; use
the async wrappers instead:

```ts
import { createConfigEngineAsync, remoteSchema } from '@deltabox/toolchain/config';

const engine = await createConfigEngineAsync({
    // URL string, URL object, or remoteSchema() descriptor with options.
    schema: remoteSchema('https://example.com/openapi.yaml', {
        headers: { authorization: `Bearer ${token}` },
        timeoutMs: 10_000,
        allowedHosts: ['example.com', '*.example.com'],
    }),
    // Init-time typegen runs after the remote schema is loaded.
    types: { outputDir: 'types' },
    envPrefix: 'MYAPP_',
});

engine.remote; // { url, finalUrl, format, contentType, bytes, redirects, status, ... }
const parsed = engine.parse({});
```

`createSchemaConverterAsync` returns a converter for remote inputs. Remote
options can also be passed via the top-level `remote`/`refs` options on
`createConfigEngineAsync`.

### Formats and fallbacks

`parseSchemaText` / `parseSchemaContent` / `loadRemoteSchemaInput` parse:

- JSON (`.json`, `application/json`, `+json` media types)
- YAML (`.yaml`/`.yml`, `application/yaml`/`text/yaml`, `+yaml` media types)
- JSONC (`.jsonc`, comments + trailing commas)
- TOML (`.toml`, `application/toml`) when an optional TOML parser
  (`smol-toml`, `@iarna/toml` or `toml`) is installed
- GraphQL SDL (`.graphql`/`.gql`, `application/graphql`) — wrapped as a
  GraphQL schema input automatically

In auto mode, hints from `Content-Type`, URL/file extension, and content
sniffing are tried first, then the fallback list (default:
`['json', 'jsonc', 'yaml', 'toml']`). Override with `format` (strict single
format) or `formats` (fallback order). Parse failures throw a `SchemaParseError`
with the attempted formats and messages.

### External `$ref` resolution

By default external `$ref`s throw `UNSUPPORTED_EXTERNAL_REF`. Set
`externalRefs: 'resolve'` on `remote`/`refs` options (or use
`resolveSchemaRefs(input, options)`); `externalRefs: 'ignore'` drops the
constraint. Resolution runs through the same remote security guards, format
fallbacks and limits, bundles targets into local `$defs`/`#/$defs/...`, and
handles relative/chained/recursive refs.

```ts
const engine = await createConfigEngineAsync({
    schema: remoteSchema('https://example.com/api/openapi.yaml'),
    remote: {
        fetch,
        allowedHosts: ['example.com'],
        externalRefs: 'resolve',
        maxRefDepth: 10,
        maxRefs: 100,
    },
});
const parsed = engine.parse();

// Resolve a local schema against a base URL/path (or with a custom resolver):
const resolved = await resolveSchemaRefs(localSchema, {
    baseUrl: 'https://example.com/api/config.yaml',
    fetch,
    allowedHosts: ['example.com'],
    resolveRef: (ref, context) => ({ type: 'string' }), // optional custom resolver
});
```

Options: `externalRefs`, `resolveRef(ref, context)`, `maxRefDepth` (default 10),
`maxRefs` (default 100), `baseUrl`. Local file refs are disabled by default;
opt in with `allowFileRefs: true` and optionally restrict directories with
`allowedFileRoots` (defaults to the base URL file directory). Ref resolution
uses `allowedProtocols`, private-host blocking, `allowedHosts`, `timeoutMs`,
`maxBytes` etc. for every fetched external document. Relative refs without a
`baseUrl` fail with `EXTERNAL_REF_BASE_URL_REQUIRED`; limits produce
`EXTERNAL_REF_DEPTH_EXCEEDED`/`EXTERNAL_REF_LIMIT_EXCEEDED`.

### Safety guards and options

Remote loading defaults to safe network behavior:

- HTTPS only (`allowedProtocols: ['https:']`); set `allowHttp: true` for local
  development
- Private, loopback, link-local and local/metadata hosts blocked
  (`allowPrivateHosts: false` by default; opt in explicitly if needed)
- Optional `allowedHosts` allowlist (exact hosts or `*.example.com` wildcards,
  or a predicate) and custom `validateUrl`
- URLs with embedded credentials are rejected; request headers are validated
  against CR/LF injection
- Redirects are followed manually with `maxRedirects` (default 5), each target
  is re-validated, and `followRedirects: false` rejects redirects
- `timeoutMs` (default 15s), caller `signal`, `maxBytes` (default 5 MiB,
  enforced on Content-Length and streamed bodies), `maxDepth` (default 100),
  `maxNodes` (default 200,000) and circular-reference detection
- Parsed values are sanitized to strip `__proto__`, `constructor` and
  `prototype` keys
- External `$ref`s are still not fetched/resolved; bundle them locally first

Public remote parsing helpers are exported from the root config API and the
`./cli` and `./generators` entry points: `parseSchemaText`,
`parseSchemaContent`, `loadRemoteSchemaInput`, `fetchRemoteSchemaInput`,
`parseRemoteSchemaInput`, `remoteSchema`, `isRemoteSchemaInput`,
`stripJsonComments`, `resolveSchemaRefs`, `parseGraphQLSchema` and
`graphqlToJsonSchema`.

## Conversion helpers

The conversion helpers are available to consumers as well as the config engine.
Every helper normalizes to a Zod schema with named local `$defs`/`$ref` when
needed.

```ts
import {
    convertSchema,
    createSchemaConverter,
    jsonSchemaToZod,
    openApiToJsonSchema,
    openApiToZod,
    jsonSchemaToOpenApi,
    zodToOpenApi,
    untypedToZod,
    plainToZod,
} from '@deltabox/toolchain/config';

const zodSchema = jsonSchemaToZod(jsonSchemaDoc);
const zodFromOpenApi = openApiToZod(openApiDoc, { openApi: { schema: 'Server' } });
const jsonSchemaDoc = openApiToJsonSchema(openApiDoc, { openApi: { schema: 'Server' } });
const openApi31 = jsonSchemaToOpenApi(jsonSchemaDoc, {
    version: '3.1',
    document: true,
    name: 'Server',
});
const openApi32 = jsonSchemaToOpenApi(jsonSchemaDoc, {
    version: '3.2',
    document: true,
    name: 'Server',
});
const openApi30 = zodToOpenApi(zodSchema, { version: '3.0', document: true });

const converter = createSchemaConverter(untypedSchema);
converter.format; // 'untyped'
converter.toZod();
converter.toJsonSchema();
converter.toOpenApi({ version: '3.1', document: true });
converter.toUntyped();

// Generic target dispatch.
const result = convertSchema(input, 'json-schema');
const openApi = convertSchema(input, 'openapi-3.2', { document: true });
// targets: 'zod' | 'untyped' | 'json-schema' | 'openapi-<version>' (3.0, 3.1, 3.2, ...)
```

Format wrappers: `jsonSchema(value)`, `untypedSchema(value)`, `plainSchema(value)`,
`openApiSchema(value, { version })` and `openApiDocument(document, { schema })`.
All helpers accept `from` to force a source format and `onUnsupported`
(`'throw'` default, `'warn'` or `'ignore'`) for JSON Schema keywords that cannot
be represented exactly. Unsupported/unsafe inputs raise a
`SchemaConversionError` with a code, path and keyword.

### Typed engine and static type safety

TypeScript infers config types from literal JSON Schema/OpenAPI inputs and
from the format wrappers (enum literals, required arrays, nullable types,
`$ref`/`$defs`, objects, arrays and primitives). `createConfigEngine` exposes
typed `parse`, `parseEnv` and `parseCli` helpers plus initialization typegen
and returns `typeFiles`/`typePaths`:

```ts
import { createConfigEngine, openApiDocument } from '@deltabox/toolchain/config';

const engine = createConfigEngine({
    schema: openApiDocument(openApiJson, { schema: 'ServerConfig' }),
    // Init-time typegen uses the config type generator options (see GenerateTypesOptions).
    types: {
        outputDir: 'types',
        header: '// generated by dbx',
        interfaceNames: { config: 'ServerConfig' },
    },
});

engine.typeFiles; // generated type files keyed by scope
engine.typePaths; // absolute paths written by initialization typegen
engine.parse(); // typed config (inferred for literal schemas)
engine.parseEnv(process.env);
engine.parseCli(process.argv.slice(2));
```

When the schema is runtime-only, import the generated interface and pass it as
the explicit config type via the second generic:

```ts
import type { ServerConfig } from './types/config';

const engine = createConfigEngine<typeof schemaInput, ServerConfig>({
    schema: schemaInput,
    types: { outputDir: 'types' },
});

const parsed: ServerConfig = engine.parse();
```

## Plain objects

A plain object uses its values as defaults. The generator infers the leaf types:

```ts
export const serverConfig = {
    port: 3000,
    host: 'localhost',
    debug: false,
    tags: ['api', 'web'],
    auth: {
        tokenTtl: 3600,
    },
};
```

This is equivalent to an untyped schema whose leaves have `type` and `default`
set. It is the quickest way to scaffold a config, but it carries no validation
metadata — use Zod when you need strict validation.

> A plain object inside a scope is read as that scope's **fields**. To declare
> explicit schema keywords (`type`, `properties`, `envName`, ...) use an untyped
> schema instead, so the keys are not mistaken for defaults.

## Primitives

Primitive values become defaults inside a plain object:

```ts
export const serverConfig = {
    port: 3000, // number
    host: 'localhost', // string
    debug: false, // boolean
};
```

A whole scope can also be a primitive when it has a single value:

```ts
const engine = createConfigEngine({
    schema: { version: '1.0.0' },
});
```

The value is exposed under the scope's `config` leaf (`{ version: { config:
'1.0.0' } }`). For named fields, prefer a plain object or an untyped/Zod schema.

## Arrays

An array of schemas is merged into one scope. This is useful when a scope is
split across modules:

```ts
export const serverConfig = [
    z.object({ host: z.string().default('localhost') }),
    z.object({ port: z.number().default(3000) }),
];
```

Arrays of **plain values** are defaults for a leaf; declare them as an untyped
schema when you need an array default at the scope root:

```ts
const tags = { type: 'array', items: { type: 'string' }, default: ['api'] };
```

## Base groups

The `baseGroup` option hoists a schema's flat fields out of the nested groups in
the generated outputs. It defaults to `base`:

```ts
const engine = createConfigEngine({
    schema: scopes,
    baseGroup: 'base',
});
```

The generated types expose `...Base` and the main interface extends it; the
markdown and JSON Schema flatten the base fields into the top level.

### Hoist multiple groups

Pass an array to hoist more than one group. The groups are merged in declaration
order:

```ts
const engine = createConfigEngine({
    schema: scopes,
    baseGroup: ['base', 'server'],
});
```

Both `base.port` and `server.host`, for example, become top-level fields in the
generated `...Base` interface. Use `flatten: true` (or `flatten: { level }`) when
you want all top-level keys flattened instead of selecting groups.

## Meta

**Zod, Untyped, JSON Schema and OpenAPI schemas can define metadata.**

[Plain objects](#plain-objects), [primitives](#primitives) and [arrays](#arrays)
do **not** support metadata because they are too simplistic.

- Zod: `.meta({ ... })` / `.describe()`
- Untyped and JSON Schema: metadata keys on schema nodes, directly or `x-`
  prefixed (see [JSON Schema config metadata](#config-metadata))
- OpenAPI 3.x+ Schema Objects: metadata keys direct or `x-` vendor extensions
  (see [OpenAPI config metadata](#config-metadata-1))
- GraphQL SDL: descriptions plus `@dbx(...)`/`@config(...)` directives (see
  [GraphQL](#graphql)); `@deprecated(reason: "…")` is mapped automatically

> Use Zod, Untyped, JSON Schema or OpenAPI schemas to add metadata to config
> options. JSON formats accept JSON-serializable metadata; function-valued CLI
> options such as `cli.parse` remain available on Zod/untyped JS schemas only.

### Description

Descriptions can be used to inline JSDocs, `.env` comments, markdown docs etc.
for a single configuration in the generated config types/env/cli/markdown/schema.

#### Zod description

They can be defined for a config option in a Zod schema with `.describe(<string>)`
or `.meta({ description: <string> })`:

```ts
export const serverConfig = z.object({
    base: z.object({
        // using .describe()
        port: z.number().default(3000).describe('HTTP port'),
        // using .meta()
        host: z.string().default('0.0.0.0').meta({
            description: 'Bind address',
        }),
    }),
});
```

#### Untyped description

An untyped schema carrying the [config metadata](#other-meta-fields)'s description field:

```ts
export const serverConfig = {
    type: 'object',
    properties: {
        base: {
            type: 'object',
            properties: {
                port: {
                    type: 'number',
                    default: 3000,
                    description: 'HTTP port', // the description
                },
                host: { type: 'string', default: '0.0.0.0' },
            },
        },
    },
};
```

### Other meta fields

The [ConfigMeta](https://github.com/deltabox-studio/toolchain/blob/main/packages/config/src/types/meta.ts)
fields used in the Zod/Untyped schemas:

- `id` (override the name of the generated type)
- `typeName` (same as `id`)
- `public` (`true` marks the env var as browser-safe; the
  `{ env, cli, file }` object form sets where the field shows up in generated
  outputs, every target public by default; see
  [Hide a field from generated outputs](#hide-a-field-from-generated-outputs))
- `description`
- `envName` (setting `envName`, `envAliases` or `envPath` opts the field into
  env vars)
- `env` (deprecated, use `envName` instead)
- `envPath` (dotted config path, relative to the scope)
- `envAliases` (fallback env var names, read in order after `envName`)
- `path` (deprecated, use `envPath` instead)
- `envExpose` (deprecated: set `envName`, `envAliases` or `envPath` to opt in)
- `required`
- `deprecated`
- `deprecationMessage`
- `example`
- `since`
- `see`
- `remarks`
- `experimental`
- `alpha`
- `beta`
- `secret` (`true` hides the default and examples; the `{ env, cli, file }`
  object form hides those targets from generated outputs)
- `scope`
- `defaultValue` (when the resolved default differs)
- `cli` (`false`, or `ConfigCliOptionMeta`, which opts the field into a flag: `flag`, `short`, `description`, `type`, `parse`, `default`, `choices`, `multiple`, `required`, `hidden`)
- `cliCommand` (`false`, or `ConfigCliCommandMeta`: `name`, `description`, `aliases`, `hidden`, `passthrough`, `args`)
- `cliFlag` / `cliFlagShort` (legacy aliases for `cli.flag` / `cli.short`)
- `cliExpose` (deprecated: set `cli`, `cliFlag` or `cliFlagShort` to opt in,
  `cli: false` to opt out)

### Annotations

| Field                             | Adds                                                                                                       | Notes                                             |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| `required: true`                  | **JSDocs:**<br>`@required`<br><br>**Markdown:**<br>`- **Required**` above the `- **Type**` line            |                                                   |
| `deprecated: true`                | **JSDocs:**<br>`@deprecated`<br><br>**Markdown:**<br>`- **Deprecated**`                                    | `deprecationMessage: <string>` supplies the text. |
| `example` (string or array)       | **JSDocs:**<br>One `@example` tag per value <br><br>**Markdown:**<br>One `**Example(s):**` entry per value |                                                   |
| `since`                           | **JSDocs:**<br>`@since`<br><br>**Markdown:**<br>`- **Since**`                                              |                                                   |
| `see`                             | **JSDocs:**<br>`@see`<br><br>**Markdown:**<br>`- **See**` links                                            |                                                   |
| `remarks`                         | **JSDocs:**<br>`@remarks`<br><br>**Markdown:**<br>`**Remarks:**`                                           |                                                   |
| `experimental` / `alpha` / `beta` | Their stability tags                                                                                       |                                                   |

#### Include or exclude annotations

Each generator accepts the matching `include*` option (all defaults `true`) to
keep or suppress an annotation:

- `includeRequired`
- `includeDeprecated`
- `includeExamples`
- `includeSince`
- `includeSee`
- `includeRemarks`
- `includeExperimental`
- `includeAlpha`
- `includeBeta`

Markdown and type output shows env/CLI equivalents by default. See
[Markdown docs meta](/guide/config-generator/markdown-docs) for preparing
general config meta and template-specific `docs` metadata for the markdown
templates.

Disable them with `includeEnv: false` or `includeCli: false` in the [config engine](/guide/config-generator/create-the-engine)'s generator options:

```ts
engine.markdown.generate({ includeCli: false, includeEnv: false });
engine.types.generate({ includeEnv: false });
```

## API reference

See the [API reference](/guide/config-generator/api) for the complete list of
exports and every generator option.
