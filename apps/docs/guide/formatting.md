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

The shared ignore lists live in `packages/shared/src/defaults` and are
exported from `@deltabox/toolchain/shared/defaults` (also re-exported by the
`@deltabox/toolchain/shared/tooling` and `@deltabox/toolchain/shared/node`
subpaths):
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

Every explicitly configured formatter/linter is validated before `dbx sync`
writes anything. If its vendor package is not declared (for example `fmt.biome`
without `@biomejs/biome`), sync throws an actionable error listing the package(s)
to install; the CLI and VS Code extension surface that message directly.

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
  `.oxfmtrc.json` / `.oxlintrc.json` **unless** the project uses Vite+: Vite+
  reads `fmt` / `lint` from `vite.config.*`, so the standalone Oxc files are not
  generated there.
- `fmt.biome` / `lint.biome` merge into the managed `biome.json`. The old
  top-level `biome` section was removed in v3; use the nested options.
- `fmt.prettier` writes `.prettierrc.json` + `.prettierignore`.
- `fmt.dprint` writes `dprint.json`.
- `lint.eslint` writes `.eslintrc.json`.

Every non-Oxc file starts from the shared formatter/linter defaults in
`packages/shared/src/defaults`, then merges the matching
`toolchain.fmt.*` / `toolchain.lint.*` options. This keeps `dbx fmt` / `dbx lint`
and the generated files aligned even when the active tool is not Oxc.

`dbx migrate` maps every source tool to `toolchain.fmt.oxc` /
`toolchain.lint.oxc` (or `toolchain.vite.fmt` / `toolchain.vite.lint` for a
Vite+ target). It does not persist a source tool as `toolchain.fmt.biome`,
`toolchain.fmt.prettier`, etc.

Generated config files preserve manual edits: the last generated config is
snapshotted in the manifest, and only the user's changes are re-applied over the
next generated output. Removing a formatter/linter removes its managed file on
the next sync.

Oxc files are root-only unless a nested `dbx.config.*` defines `fmt.oxc` /
`lint.oxc` / `vite.fmt` / `vite.lint` itself. The other tools keep their
existing per-project behaviour.

When more than one formatter or linter is configured, sync warns (`fmt.conflict`
/ `lint.conflict`) because the generated config files and editor defaults may
conflict. The precedence (`oxc > biome > prettier > dprint` for formatters,
`oxc > biome > eslint` for linters) still decides the active tool for
`dbx fmt` / `dbx lint`, editor defaults, managed-file formatting and the Vite+
formatter/linter. Vite+ only supports Oxc, so when another tool wins the
generated Vite config sets `fmt: false` / `lint: false`; `vp fmt` / `vp lint`
then do not fall back to Oxc.

## VS Code editor defaults

Set `fmt.vscode` and/or `lint.vscode` (both default `false`) to add missing
project-scoped settings to `.vscode/settings.json`. The generated defaults are
deliberately small:

- `editor.defaultFormatter`
- language blocks (`[javascript]`, `[typescript]`, ...)
- `editor.codeActionsOnSave` (lint only)

Use an options object to override, include or exclude individual settings:

- `overrides` — deep-merged over the generated defaults.
- `include` — keep only matching setting paths/globs from the generated defaults.
- `exclude` — remove matching setting paths/globs after `overrides`.

`include` and `exclude` accept exact keys or dotted paths, plus glob patterns:

- `*` matches within one path segment (`[typescript*]` -> `[typescript]` and `[typescriptreact]`)
- `**` matches across segments (`[**].editor.defaultFormatter` -> the formatter inside every language block)
- `?` matches one character (`editor.?ormatOnSave` -> `editor.formatOnSave`)

Exact paths match only that path. Glob patterns also match nested setting paths,
so `*.fixAll` matches `editor.codeActionsOnSave.source.fixAll.oxc` without
spelling out the full path. Prefix a pattern with `!` to undo an earlier match;
patterns are applied in order.

Brackets in VS Code language keys are literal, so `[*]` matches every generated
language block. You do not need one entry per language.

```ts
toolchain: {
    fmt: {
        oxc: {},
        vscode: {
            // Exact paths keep only these root keys; the override still adds
            // the TypeScript block.
            include: ['editor.defaultFormatter', 'editor.formatOnSave'],
            overrides: {
                'editor.defaultFormatter': 'oxc.oxc-vscode',
                '[typescript]': { 'editor.defaultFormatter': 'esbenp.prettier-vscode' },
            },
            // Remove the save hook after the override (glob matches nested paths).
            exclude: ['*.formatOnSave'],
        },
    },
    lint: { oxc: {}, vscode: true },
}
```

More examples:

| Goal                                                              | Option                                                                 |
| ----------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Drop every generated language block (keep the top-level keys)     | `exclude: ['[*]']`                                                     |
| Drop only JavaScript/TypeScript blocks                            | `exclude: ['[javascript*]', '[typescript*]']`                          |
| Keep the formatter selection in the root and every language block | `include: ['*.defaultFormatter']`                                      |
| Keep only the root formatter selection; drop language blocks      | `include: ['editor.defaultFormatter']`                                 |
| Keep all generated defaults except the save hook                  | `exclude: ['*.formatOnSave']`                                          |
| Include editor defaults except the save hook                      | `include: ['editor.*', '!editor.formatOnSave']`                        |
| Restore one nested key after a broad exclusion                    | `exclude: ['*.fixAll', '!editor.codeActionsOnSave.source.fixAll.oxc']` |
| Remove the formatter inside every language block                  | `exclude: ['[**].editor.defaultFormatter']`                            |

To drop the generated fix-all/save hooks and the Oxc nested-config flag:

```ts
vscode: {
    exclude: ['*.fixAll', '*.formatOnSave', '*.formatOnSaveMode', '*.disableNestedConfig'],
}
```

`include` filters the generated defaults before `overrides` are applied, so an
override can still add a key that was not included. `exclude` runs last and can
remove an overridden key. Language blocks left with no settings are pruned.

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

If any other formatter/linter is also configured, sync still writes each
configured tool's managed config, but warns (`fmt.conflict` / `lint.conflict`)
that the tools may conflict. (Vite+ projects keep the Oxc options in the Vite
config instead of standalone `.oxfmtrc.json` / `.oxlintrc.json` files.)
Silencing it is possible with `logger: { suppress: ['fmt.conflict'] }`; prefer
one toolchain per repo.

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
