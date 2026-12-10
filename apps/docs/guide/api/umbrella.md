# Umbrella (`@deltabox/toolchain`)

The root re-exports `@deltabox/toolchain-core` and the
`@deltabox/toolchain/shared/*` helpers **directly** (the `shared` namespace is
also available), and exposes the remaining packages as **namespaces** plus the
sync runner. For a narrower import, use the matching shared subpath such as
`@deltabox/toolchain/shared/utils` or `@deltabox/toolchain/shared/config`:

```ts
import {
    // identity helper (typed config)
    defineConfig,
    // config + sync
    loadToolchainConfig,
    runSync,
    runWatch,
    defaultSyncTasks,
    // the CLI + VS Code extension version pair
    toolchainVersions,
    // opt-in-by-presence helpers
    sectionEnabled,
    sectionConfig,
    resolveTokens,
    // logging
    logger,
    createLogger,
    // ignore-list defaults
    DEFAULT_IGNORE_PATTERNS,
    DEFAULT_FMT_IGNORE_PATTERNS,
    DEFAULT_LINT_IGNORE_PATTERNS,
} from '@deltabox/toolchain';
// The other packages are namespaced:
import {
    biome,
    changelog,
    config,
    core,
    pack,
    project,
    shared,
    tsconfig,
} from '@deltabox/toolchain';
```

```ts
const { config, tokens, projectType } = await loadToolchainConfig(process.cwd());
await runSync({ tasks: defaultSyncTasks(), cwd: process.cwd(), config, tokens, projectType });
```

`toolchainVersions()` returns `{ dbx, vscode }` for the running CLI and the VS
Code extension version it expects; `dbx version --json` prints the same pair.
`dbx sync` records it in `.dbx/toolchain/manifest.json` under `versions`.
