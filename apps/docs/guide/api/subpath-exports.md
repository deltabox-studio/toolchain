# Subpath exports

| Import                                 | What it provides                                                                       |
| -------------------------------------- | -------------------------------------------------------------------------------------- |
| `@deltabox/toolchain/cli`              | Build the `dbx` engine program + bare-command routing.                                 |
| `@deltabox/toolchain/core`             | Load `dbx.config.*`, run/watch sync, the project graph, manifest, reset.               |
| `@deltabox/toolchain/config`           | The Zod/env config engine, generators, `config:*` commands and CLI program runtime.    |
| `@deltabox/toolchain/vite`             | Resolve/run `vp`, the Vite+ provider, the `dbx()` plugin and `vite` sync.              |
| `@deltabox/toolchain/migrate`          | Pluggable migrations to Oxfmt/Oxlint (Biome, ESLint, Prettier, Dprint).                |
| `@deltabox/toolchain/template`         | The builtin/local/online template registry, loading and scaffolding.                   |
| `@deltabox/toolchain/providers`        | The provider registry (`toolchainProviders`) the editor reads.                         |
| `@deltabox/toolchain/pack`             | The tsdown base config, `createTsdownConfig`, post banner and cleanup.                 |
| `@deltabox/toolchain/tsconfig`         | The tsconfig sync task, templates and the tsconfig generator.                          |
| `@deltabox/toolchain/changelog`        | The changelog runner, workflows, commitlint and the changelog sync task.               |
| `@deltabox/toolchain/project`          | Project/monorepo/workspace file generation and `dbx.config.ts` scaffolding.            |
| `@deltabox/toolchain/shared/changelog` | Changelog settings, callback and breaking-change types.                                |
| `@deltabox/toolchain/shared/cli`       | Messages, global paths, VS Code scope helpers and logger types.                        |
| `@deltabox/toolchain/shared/config`    | The config model, schemas and section resolvers.                                       |
| `@deltabox/toolchain/shared/defaults`  | The shared formatter/linter defaults.                                                  |
| `@deltabox/toolchain/shared/fs`        | tsconfig file names and ignore option types.                                           |
| `@deltabox/toolchain/shared/node`      | Node-only helpers: logger, `run`/`spawnCross`, JSON/fs/ignore helpers, managed config. |
| `@deltabox/toolchain/shared/tooling`   | Tooling dependency helpers and managed/config tooling utilities.                       |
| `@deltabox/toolchain/shared/types`     | The shared type model (`ToolchainConfig`, `CliCommand`, `SyncTask`, ...).              |
| `@deltabox/toolchain/shared/utils`     | Object, string, template and YAML utilities (`deepMerge`, `camelCase`, `toYaml`, ...). |

The old `@deltabox/toolchain/shared` umbrella is removed. Import the subpath
that owns the helper so a utility import never pulls the config schema, Zod or
the logger into the bundle.
