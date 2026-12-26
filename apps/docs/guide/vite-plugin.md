# Vite plugin

`@deltabox/toolchain` ships the `dbx()` Vite/Vite+ plugin. It carries the whole
toolchain config inline, so a Vite project does not need a `dbx.config.*`, and it
runs `dbx sync` before dev/build (or `dbx sync --check` in CI).

> The plugin is published from the **`@deltabox/toolchain/vite`** subpath. The
> standalone `vite-plugin-dbx` package is not published yet, so import
> `@deltabox/toolchain/vite` (not `vite-plugin-dbx`) until it ships.

## Install

```sh
yarn add -D @deltabox/toolchain
```

A Vite+ project also needs `vite-plus` (which provides `vp`, Vite, Vitest, Oxfmt
and Oxlint); see [Vite+](/guide/vite).

## Use

```ts
// vite.config.ts
import { defineConfig } from 'vite-plus'; // or 'vite'

import { dbx, DBX_TASKS, viteFmt, viteLint } from '@deltabox/toolchain/vite';

export default defineConfig({
    plugins: [
        dbx({
            toolchain: {
                project: { name: 'my-app', scope: '@org' },
                // ...any other dbx sections
            },
        }),
    ],
    fmt: viteFmt({ oxc: true }),
    lint: viteLint({ oxc: true }),
    run: { tasks: { ...DBX_TASKS } },
});
```

### `fmt` / `lint` at the top level

From vite-plus 1.11 on, `vp fmt`, `vp lint` and `vp check` read `fmt` and `lint`
from the config as it is declared, and never run a plugin's `config` hook. A
`fmt` / `lint` section inside `dbx({ toolchain })` would never reach them, so
declare them at the top level with `viteFmt()` / `viteLint()`.

- Both take the dbx section (`true`, `{ oxc: { ... } }`) and return the resolved
  Oxc config: the toolchain defaults with your options merged in. `viteFmt()` also
  adds the resolved import groups. Pass `{ cwd }` as its second argument when
  the config is not loaded from the project root.
- dbx still reads them as its own `fmt` / `lint` sections, so `dbx sync`, the
  CLI and the VS Code extension see the same settings. They win over a section
  of the same name inside `dbx({ toolchain })`.
- They only cover Oxc, which is all Vite+ runs. A section that selects another
  tool throws; keep it in `dbx({ toolchain })`.
- On vite-plus 1.11+, `vp dev` / `vp build` fail with an error when `fmt` or
  `lint` only live inside `dbx({ toolchain })`, so the settings can't be
  silently ignored.

## What it does

- Loads the inline `toolchain` config (merged over a nearby `dbx.config.*` when
  one exists).
- Runs `dbx sync` before the dev server / build, or `dbx sync --check` when `CI`
  is set.
- Re-syncs when a dbx input file changes in watch mode.
- Derives Vite options from the dbx sections: `logger` → `logLevel` /
  `customLogger`, `watch` → `server.watch`, and `fmt` / `lint` → the Vite+
  formatter/linter (only when `vite-plus` is installed, and only before
  vite-plus 1.11; use top-level `viteFmt()` / `viteLint()` instead).
- Exposes `DBX_TASKS` (`dbx:sync`, `dbx:check`) for `run.tasks` / `vp run`.

In a **workspace**, leave `fmt` and `lint` out of the plugin config: the root
`vite.config.*` owns them and Vite+ applies the root options to the workspace.
`fmt: true` / `lint: true` there would select the shared defaults instead.

See [Vite+](/guide/vite) for the full Vite+ integration, the Vite+ provider and
the `toolchain.vite` options, and the [configuration
reference](/config/reference) for every section.
