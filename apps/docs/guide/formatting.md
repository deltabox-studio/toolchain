# Formatting & linting

`toolchain.fmt` and `toolchain.lint` select a formatter/linter, hold its
options, and optionally add project-scoped VS Code defaults:

```ts [dbx.config.ts]
export default defineConfig({
    toolchain: {
        fmt: {
            vscode: true, // add missing VS Code formatter settings (default false)
            oxc: { printWidth: 100, singleQuote: true },
            biome: { formatter: { indentWidth: 4 } },
        },
        lint: {
            vscode: true,
            oxc: { rules: { eqeqeq: 'warn' } },
            eslint: { rules: {} },
        },
    },
});
```

The supported tools are:

- `fmt`: `oxc` (Oxfmt), `biome`, `prettier`, `dprint`.
- `lint`: `oxc` (Oxlint), `biome`, `eslint`.

Each tool accepts `true` (use the defaults) or `false` (disable that tool), in
addition to its options object. The Oxfmt/Oxlint option types are generated from
the tools' official JSON schemas (vendored in the package), so editor completion
and the generated config reference match the tool.

The shared ignore lists live in `packages/shared/src/tooling/defaults` and are
exported from `@deltabox/toolchain/shared/tooling/defaults` (also re-exported by
`@deltabox/toolchain/shared` / `@deltabox/toolchain/shared/node`):
`DEFAULT_IGNORE_PATTERNS` (build/cache dirs), and
`DEFAULT_FMT_IGNORE_PATTERNS` / `DEFAULT_LINT_IGNORE_PATTERNS` (the formatter /
linter defaults, layered over `DEFAULT_IGNORE_PATTERNS`). Import them to extend
the defaults rather than re-listing them.

Oxfmt import sorting is enabled in the defaults as well. `sortImports` includes
a `workspace` group built from every `dbx.config.*` project's scope/name;
`resolveFmtCustomGroups()` returns that group so you can reuse it in a custom
`sortImports` config. Set `sortImports: false` to opt out.

## Shorthand opt-in

`fmt: true` / `lint: true` (or an options object with only `vscode`) picks a tool
automatically. `dbx sync` resolves it in this order:

1. the project's `.vscode/settings.json`;
2. the nearest `package.json` or tooling config file, walking up to the repo
   root (a workspace-specific tool beats a root-installed one);
3. the VS Code user settings language blocks;
4. the Oxc defaults.

Each level prefers a tool's own config file (`.oxfmtrc.json`, `biome.json`,
`.prettierrc`, `dprint.json`, `.eslintrc.*`, ...) before its `package.json`
dependency, and honours the formatter/linter precedence. If nothing is found,
sync warns (`fmt.no-tool` / `lint.no-tool`) and still applies the Oxc defaults.

Existing user-owned config files are not overwritten blindly: the detected
tool's options are read into the matching `toolchain.fmt.*` /
`toolchain.lint.*` entry. Oxc options are merged over the toolchain defaults
using the same mapping as [`dbx migrate`](/guide/migrations/).

## Running the active tool

`dbx fmt` / `dbx lint` run the tool the config (or discovery) selects, even when
`toolchain.fmt` / `toolchain.lint` is omitted:

- an explicit `toolchain.fmt.*` / `toolchain.lint.*` tool wins, in precedence
  order;
- otherwise the same discovery `dbx sync` uses picks a tool from the project
  `.vscode/settings.json`, the nearest config file/`package.json`, or the VS
  Code user settings;
- with nothing configured or installed, they fall back to `vp fmt` / `vp lint`
  (Oxfmt / Oxlint).

Mode flags are translated per tool (`--check`/`--write` for formatters, `--fix`
for linters) and other operands are forwarded. Oxc keeps the full Vite+
passthrough, so `dbx vite fmt ...` still accepts every `vp` flag.

## Formatting managed files

Managed-file formatting is **opt-in**. Enable `sync.format` to format the files
`dbx sync` writes with the project's active formatter, in fix mode. This keeps
generated files (workflows, tsconfigs, editor settings, configs, ...) consistent
with the rest of the repository instead of leaving them in the generator's raw
output.

```ts [dbx.config.ts]
toolchain: {
    sync: {
        format: {
            enabled: true,
            fix: true,       // default; false runs the formatter in check mode
            command: 'prettier --write {files}', // optional override
            exclude: ['**/generated/**'],        // per-file opt-out
        },
    },
}
```

`sync.format: true` uses the defaults (enabled + fix). It is disabled when the
section/key is absent; `sync.format: false` disables it explicitly.

The default command follows the detected/configured formatter:

| Tool             | Fix mode                       | Check mode (`fix: false`)  |
| ---------------- | ------------------------------ | -------------------------- |
| Vite+ Oxfmt      | `vp fmt <files>`               | `vp fmt --check <files>`   |
| standalone Oxfmt | `oxfmt <files>`                | `oxfmt --check <files>`    |
| Prettier         | `prettier --write <files>`     | `prettier --check <files>` |
| Biome            | `biome format --write <files>` | `biome format <files>`     |
| dprint           | `dprint fmt <files>`           | `dprint check <files>`     |

A custom `command` is split like a shell command line (quotes are honoured). The
`{files}` token expands to the managed files; when it is absent, the files are
appended. If no formatter can be detected, the step is skipped.

The same switch is available on the command line and in VS Code:

```sh
dbx sync --no-format                    # disable for this run
dbx sync --no-format-fix                # run the formatter in check mode
dbx sync --format-command "prettier --write {files}"
dbx sync --format-exclude "**/generated/**"
```

VS Code exposes them as `deltabox.toolchain.formatManagedFiles`,
`formatManagedFilesFix`, `formatManagedFilesCommand` and
`formatManagedFilesExclude`.

`dbx sync --check` temporarily writes + formats the files to compare the same
content a real sync would produce, then restores the originals; a successful
check therefore reflects the formatted output too.

## Precedence

When more than one formatter/linter is configured, editor defaults use:

- **formatters**: `oxc` > `biome` > `prettier` > `dprint`.
- **linters**: `oxc` > `biome` > `eslint`.

`dbx sync` warns (`fmt.conflict` / `lint.conflict`) when this happens; silence it
with [`logger.suppress`](/guide/config/logging).

`toolchain.vite.fmt` / `toolchain.vite.lint` are the Oxc config written by Vite+,
and **override** `fmt.oxc` / `lint.oxc` with a deep merge (scalars, arrays and
booleans in `vite.*` win). With both:

```ts
toolchain: {
    fmt: { oxc: { semi: false, singleQuote: true } },
    vite: { fmt: { singleQuote: false } },
}
// effective Oxfmt options: { semi: false, singleQuote: false }
```

## Generated config files

- `fmt.oxc` / `lint.oxc` (+ `vite.fmt` / `vite.lint`) write managed
  `.oxfmtrc.json` / `.oxlintrc.json`.
- `fmt.biome` / `lint.biome` merge into the managed `biome.json`. The old
  top-level `biome` section was removed in v3; use the nested options.
- `fmt.prettier` writes `.prettierrc.json` + `.prettierignore`.
- `fmt.dprint` writes `dprint.json`.
- `lint.eslint` writes `.eslintrc.json`.

Every non-Oxc file starts from the shared formatter/linter defaults in
`packages/shared/src/tooling/defaults`, then merges the matching
`toolchain.fmt.*` / `toolchain.lint.*` options. This keeps `dbx fmt` / `dbx lint`
and the generated files aligned even when the active tool is not Oxc.

Oxc files are root-only unless a nested `dbx.config.*` defines `fmt.oxc` /
`lint.oxc` / `vite.fmt` / `vite.lint` itself. The other tools keep their
existing per-project behaviour.

When more than one formatter or linter is configured, sync warns (`fmt.conflict`
/ `lint.conflict`) because the generated config files and editor defaults may
conflict. The precedence (`oxc > biome > prettier > dprint` for formatters,
`oxc > biome > eslint` for linters) still decides the active tool for
`dbx fmt` / `dbx lint` and editor defaults.

## VS Code editor defaults

Set `fmt.vscode` and/or `lint.vscode` (both default `false`) to add missing
project-scoped settings to `.vscode/settings.json`. The generated defaults are
deliberately small:

- `editor.defaultFormatter`
- language blocks (`[javascript]`, `[typescript]`, ...)
- `editor.codeActionsOnSave` (lint only)

Use an options object to override or exclude individual keys:

```ts
toolchain: {
    fmt: {
        oxc: {},
        vscode: {
            overrides: {
                'editor.defaultFormatter': 'oxc.oxc-vscode',
                '[typescript]': { 'editor.defaultFormatter': 'esbenp.prettier-vscode' },
            },
            exclude: ['[javascript]'],
        },
    },
    lint: { oxc: {}, vscode: true },
}
```

These editor defaults are **not tracked** and existing keys are never
overridden. (The separate Conventional Commits VS Code sync may track
`.vscode/settings.json` when that section is enabled.) Remove or change the
generated keys freely. Setting `vscode: false` (or omitting it) adds nothing.

A nested project scaffolded below a root that already has `.oxfmtrc.json` /
`.oxlintrc.json` omits its own Oxc files and `fmt.oxc` / `lint.oxc` opt-ins, so
`dbx fmt` / `dbx lint` keep using the root configuration.

## Migrating

```sh
dbx migrate --from oxc --write        # .oxfmtrc/.oxlintrc -> fmt.oxc/lint.oxc
dbx migrate --from biome --from prettier --write
dbx migrate --from all --write
```

Unless `--target` is given, the migrated formatter/linter options go to
`toolchain.vite.fmt`/`toolchain.vite.lint` when the existing Vite config already
defines `fmt`/`lint`; otherwise they go to the top-level
`toolchain.fmt.oxc`/`toolchain.lint.oxc`. See [Migrations](/guide/migrations/).

## Biome

Biome remains supported for detection, `dbx fmt` / `dbx lint`,
`dbx migrate --from biome` and editor defaults, but v3 removed the standalone
`toolchain.biome` section. Let the toolchain manage `biome.json` through the
nested options:

```ts [dbx.config.ts]
export default defineConfig({
    toolchain: {
        fmt: { biome: true }, // or { formatter: { indentWidth: 2 } }
        lint: { biome: true }, // or { linter: { rules: { ... } } }
    },
});
```

`dbx sync` writes `biome.json`, resolving the <code v-pre>{{ name }}</code> /
<code v-pre>{{ scope }}</code> replacement tokens and merging the nested options
over the defaults. `fmt.biome` and `lint.biome` each accept `true` for the
defaults, `false` to opt that side out, or a `BiomeConfig` object.

If any other formatter/linter is also configured, sync still writes both the
Biome and Oxc config files, but warns (`fmt.conflict` / `lint.conflict`) that the
two tools may conflict. Silencing it is possible with
`logger: { suppress: ['fmt.conflict'] }`; prefer one toolchain per repo.

### Options

Both `fmt.biome` and `lint.biome` accept:

| Value     | Result                                                               |
| --------- | -------------------------------------------------------------------- |
| `true`    | Enable that side with the default Biome options.                     |
| `false`   | Disable that side; no `biome.json` is generated for it alone.        |
| `{ ... }` | Biome options, deep-merged over the generated `biome.json` defaults. |

Options are merged **recursively**, and **arrays are unioned** (not replaced),
so `files.includes` can be extended:

```ts
fmt: {
    biome: {
        files: { includes: ['!**/generated/**'] },
        formatter: { indentWidth: 2 },
    },
}
```

Default array entries can be pruned with a `$remove:` entry (its value is JSON,
or a raw string when it is not valid JSON) or replaced wholesale with `$reset`:

```ts
import { BIOME_RESET, removeBiomeEntry } from '@deltabox/toolchain/core';

fmt: {
    biome: {
        files: {
            includes: [
                removeBiomeEntry('!**/.generated'), // drop a default
                '!**/generated/**',
            ],
        },
        assist: {
            actions: {
                source: {
                    organizeImports: {
                        options: { groups: [BIOME_RESET, ['@/lib/**']] },
                    },
                },
            },
        },
    },
}
```

`removeBiomeEntry(entry)` builds the directive, and nested arrays (eg. import
groups) are matched deeply. `fmt.biome` is applied before `lint.biome`, so later
options see earlier results.

### Programmatic API

```ts
import {
    BIOME_RESET,
    biomeConfig,
    biomeSyncTask,
    mergeBiomeConfig,
    removeBiomeEntry,
    renderBiomeConfig,
    renderBiomeJson,
    resolveBiomeArray,
} from '@deltabox/toolchain/core';
```

| Export                                    | Description                                                         |
| ----------------------------------------- | ------------------------------------------------------------------- |
| `biomeSyncTask()`                         | The sync task (writes `biome.json`).                                |
| `biomeConfig`                             | The default Biome config derived from the shared fmt/lint defaults. |
| `renderBiomeConfig(tokens, overrides?)`   | Resolve tokens + merge overrides into an object.                    |
| `renderBiomeJson(tokens, overrides?)`     | Serialize the rendered config.                                      |
| `mergeBiomeConfig(base, patch)`           | The recursive/array-union merge used above.                         |
| `resolveBiomeArray(base, patch)`          | Resolve `$remove:`/`$reset` directives for one array.               |
| `removeBiomeEntry(entry)` / `BIOME_RESET` | Build the array-pruning / array-reset directives.                   |

> Migrating **from** Biome to Oxc is a different concern — see
> [Migrations](/guide/migrations/).
