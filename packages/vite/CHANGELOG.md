# Changelog

## 3.4.4 (December 2026)

<!-- release:start -->

<details>
<summary>Documentation</summary>

#### Vite
- Use top-level `viteFmt()`/`viteLint()` in plugin-mode examples ([#0da5ddc](https://github.com/deltabox-studio/toolchain/commit/0da5ddc) by [T0chi](https://github.com/T0chi))

</details>

<!-- release:end -->


## 3.4.3 (December 2026)

<details>
<summary>Bug fixes</summary>

#### Vite
- Add `viteFmt()`/`viteLint()` for top-level `fmt`/`lint` on vite-plus 1.11+ ([#900013b](https://github.com/deltabox-studio/toolchain/commit/900013b) by [T0chi](https://github.com/T0chi))

</details>

## 3.1.9 (December 2026)

<details>
<summary>Bug fixes</summary>

#### Changelog
- Reformat existing changelog entries ([#f76f37b](https://github.com/deltabox-studio/toolchain/commit/f76f37b) by [T0chi](https://github.com/T0chi))

</details>

## 3.1.6 (December 2026)

<details>
<summary>Chores</summary>

#### Release
- Unify workspace versions at `3.1.5` ([#31170de](https://github.com/deltabox-studio/toolchain/commit/31170de) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.1 (December 2026)

<details>
<summary>Chores</summary>

- Sync `.dbx/toolchain/manifest.json` versions ([#c5121be](https://github.com/deltabox-studio/toolchain/commit/c5121be) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0 (December 2026)

<details>
<summary>Chores</summary>

- Restore pre-release changelogs for the changelog CI ([#d1aab94](https://github.com/deltabox-studio/toolchain/commit/d1aab94) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.12 (December 2026)

<details>
<summary>Chores</summary>

<ul>
<li>
<details>
<summary>Refresh toolchain manifest versions (<a href="https://github.com/deltabox-studio/toolchain/commit/1b4174a">#1b4174a</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Record the 3.0.0-beta.27 CLI and 3.0.0-beta.15 VS Code extension versions in every committed manifest after the release bump.

</details>
</li>
</ul>

</details>

## 3.0.0-beta.11 (November 2026)

<details>
<summary>Bug fixes</summary>

#### Changelog
<ul>
<li>
<details>
<summary>Refresh manifest versions on version bumps (<a href="https://github.com/deltabox-studio/toolchain/commit/1f9b265">#1f9b265</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Changelog version bumps update package.json files without running sync, leaving .dbx/toolchain/manifest.json versions stale. Refresh every workspace manifest after the bump and stage the manifests in the generated changelog workflow's version commit. Update the current manifests to the bumped toolchain versions.

</details>
</li>
</ul>

</details>

## 3.0.0-beta.10 (November 2026)

<details>
<summary><strong>BREAKING CHANGES</strong></summary>

#### Shared
<ul>
<li>
<details>
<summary>Split the shared barrel into subpaths (<a href="https://github.com/deltabox-studio/toolchain/commit/eaa870d">#eaa870d</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Remove the monolithic shared index entrypoint and emit one subpath per area (changelog, cli, config, defaults, fs, node, tooling, types, utils). The published package exposes the same narrow subpaths, and @deltabox/toolchain/shared is removed.
- Update every workspace import to the owning subpath, replace duplicated deepMerge/capitalize/global-path helpers with the shared implementations, and let the VS Code extension bundle only shared/utils instead of pulling in the config schema and Zod. Update the v2-v3 migration guide and API docs.

</details>
</li>
</ul>

</details>

## 3.0.0-beta.9 (December 2026)

<details>
<summary>Documentation</summary>

#### Changelog
<ul>
<li>
<details>
<summary>Reformat existing changelogs (<a href="https://github.com/deltabox-studio/toolchain/commit/774df20">#774df20</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Apply the commit-item details format to every existing CHANGELOG.md with the new --format-only formatter.

</details>
</li>
</ul>

</details>

## 3.0.0-beta.8 (December 2026)

<details>
<summary><strong>BREAKING CHANGES</strong></summary>

#### Shared
<ul>
<li>
<details>
<summary>Regroup vendor types and formatter defaults (<a href="https://github.com/deltabox-studio/toolchain/commit/ba76899">#ba76899</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Move generated vendor/plugin/provider/registry/workflow types under src/types, move the formatter/linter defaults to src/defaults and expose them via the shared/defaults subpath, and minify the vendored JSON schemas. Update the generated tsconfig aliases, manifest and CI artifact paths.

</details>
</li>
</ul>
<ul>
<li>
<details>
<summary>Split the tooling defaults (<a href="https://github.com/deltabox-studio/toolchain/commit/cc74c1f">#cc74c1f</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Move the Oxfmt/Oxlint defaults into shared/src/tooling/defaults (fmt, lint, ignore, types, index) and move DEFAULT_IGNORE_PATTERNS / DEFAULT_FMT_IGNORE_PATTERNS / DEFAULT_LINT_IGNORE_PATTERNS out of fs/ignore. mergeFmtDefaults/mergeLintDefaults merge a patch over the defaults and union ignore patterns. Biome no longer ships biome-defaults.json: its generated config is derived from the shared fmt/lint defaults, and every migration merges the same defaults into its Oxc output. Regenerate the tsconfig aliases for the new subpath.
- **BREAKING CHANGE:** @deltabox/toolchain/shared/tooling/vite-defaults was replaced by @deltabox/toolchain/shared/tooling/defaults; the default ignore patterns moved from fs/ignore to the tooling defaults. Biome defaults are now derived from the shared fmt/lint defaults rather than the removed biome-defaults.json files.

</details>
</li>
</ul>

#### Core
<ul>
<li>
<details>
<summary>Generate every configured formatter/linter config (<a href="https://github.com/deltabox-studio/toolchain/commit/7c7e7a9">#7c7e7a9</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Add Prettier (.prettierrc.json + .prettierignore), dprint (dprint.json) and ESLint (.eslintrc.json) sync tasks, each built from the shared fmt/lint defaults and the matching toolchain.fmt/lint options. Biome keeps its single biome.json, now derived from the shared defaults. Config generation respects formatter/linter precedence: only the winning tool writes its managed file, and managed configs are ignored by the source-tool detection. Vite/Vite+ only receives Oxc fmt/lint when Oxc is actually active, not when another formatter or linter is configured.
- **BREAKING CHANGE:** when several formatters/linters are configured, only the precedence winner generates its config file; Vite+ no longer receives Oxc fmt/lint defaults for a project that selects a non-Oxc tool.

</details>
</li>
</ul>
<ul>
<li>
<details>
<summary>Move migration tooling into migrate (<a href="https://github.com/deltabox-studio/toolchain/commit/76c1802">#76c1802</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Move the Biome/ESLint/Prettier/dprint/Oxc migration implementations and the migration Vite renderer/target back into packages/migrate/src. Core keeps only the managed Biome config in fmt/lint plus the shared migration types in core/types; the now-empty core/migrate subpath was removed. The migrate package re-exports the implementations, check/registry and types, so @deltabox/toolchain/migrate keeps its public API.
- **BREAKING CHANGE:** @deltabox/toolchain/core/migrate and the core fmt/lint migration implementations were removed; use @deltabox/toolchain/migrate or @deltabox/toolchain/core/types.

</details>
</li>
</ul>
<ul>
<li>
<details>
<summary>Move migration orchestration back to migrate (<a href="https://github.com/deltabox-studio/toolchain/commit/279efed">#279efed</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Move the migration check/registry orchestration back to packages/migrate/src, and flatten the migration types into packages/core/src/types. The cycle-causing Vite renderer/target stays in core/src/migrate so the core formatter/linter implementations keep working.
- Add a core ./types subpath, update the migration registry/CLI imports, and re-export the types from @deltabox/toolchain/migrate.
- **BREAKING CHANGE:** @deltabox/toolchain/core/migrate no longer exports the check/registry helpers or the migration types; use @deltabox/toolchain/migrate or @deltabox/toolchain/core/types.

</details>
</li>
</ul>

#### Config
<ul>
<li>
<details>
<summary>Remove the standalone biome config section (<a href="https://github.com/deltabox-studio/toolchain/commit/2c9613a">#2c9613a</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Move the still-useful Biome config generation into @deltabox/toolchain/core (biomeSyncTask, biomeConfig and the render/merge helpers) and delete the packages/biome workspace, its subpath export and workspace aliases.
- The top-level toolchain.biome section is gone; configure the managed biome.json through toolchain.fmt.biome / toolchain.lint.biome. Biome remains a detected formatter/linter for dbx fmt / dbx lint and a dbx migrate --from biome source. Legacy Biome VS Code settings and the deprecated-section warning were removed.
- **BREAKING CHANGE:** toolchain.biome, @deltabox/toolchain/biome and @deltabox/toolchain-biome were removed.

</details>
</li>
</ul>

</details>

<details>
<summary>New features</summary>

#### Vscode
<ul>
<li>
<details>
<summary>Add version tracking and rework the Home dashboard (<a href="https://github.com/deltabox-studio/toolchain/commit/b2be12e">#b2be12e</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Extract the Home webview into HTML/CSS modules with a responsive action/project grid (170px minimum), async tree loading, the new action palette and footer links. Track the dbx and extension versions in the extension, project manifests and dbx version. Shorten the managed-file Explorer badge to d (VS Code rejects three-letter badges) and refresh the contributed decoration color.

</details>
</li>
</ul>

</details>

<details>
<summary>Bug fixes</summary>

#### Vite
<ul>
<li>
<details>
<summary>Only apply Vite+ fmt/lint when Oxc is active (<a href="https://github.com/deltabox-studio/toolchain/commit/de76c2d">#de76c2d</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Add shared Oxc-active guards and derive the Vite+ fmt/lint values in one place. Another configured formatter/linter now disables Vite+ fmt/lint instead of silently running Oxc; Vite+ projects no longer get standalone .oxfmtrc.json/.oxlintrc.json files, and plain-Vite Oxc files preserve manual edits.

</details>
</li>
</ul>

</details>

<details>
<summary>Refactors</summary>

#### Core
<ul>
<li>
<details>
<summary>Centralize fmt and lint tool discovery (<a href="https://github.com/deltabox-studio/toolchain/commit/4412671">#4412671</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Move the Prettier, dprint, ESLint and Oxc config discovery + mapping into core/src/fmt and core/src/lint, so sync and migration share the same readers. packages/migrate keeps only the migration orchestration (result building, file writes and Vite targets); src/tooling.ts now reads configs through core instead of running migrations. The Oxc managed-file names and renderer also live in core, and the Vite sync task reuses them.

</details>
</li>
</ul>

#### Shared
<ul>
<li>
<details>
<summary>Organize source into domain folders (<a href="https://github.com/deltabox-studio/toolchain/commit/4e56ecd">#4e56ecd</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Split the flat shared source into changelog/, cli/, config/, fs/, tooling/ and utils/ modules. Each directory barrel only exports browser-safe files; Node-only helpers live behind the node.ts barrels and are exposed as subpaths (plus the aggregate node entry) for Node consumers. The root barrel now re-exports the directory barrels only, and the build entry list covers the main barrel plus each non-safe subpath.

</details>
</li>
</ul>

#### Cli
<ul>
<li>
<details>
<summary>Use space-separated nested command names (<a href="https://github.com/deltabox-studio/toolchain/commit/362c950">#362c950</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Rename project, template, migrate, cleanup, mcp, config and Vite+ commands to space-separated paths across the CLI, provider descriptors, VS Code extension, MCP tools and tests. Colon forms stay as hidden compatibility aliases.

</details>
</li>
</ul>

</details>

<details>
<summary>Chores</summary>

#### Deps
<ul>
<li>
<details>
<summary>Sync workspace metadata and generated config (<a href="https://github.com/deltabox-studio/toolchain/commit/2a8a810">#2a8a810</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Propagate the author/export metadata, add the vscode/dev workspace alias to generated tsconfigs, and refresh the managed manifest and lockfile.
- Align remaining relative import specifiers with the .js emit convention.

</details>
</li>
</ul>

</details>

## 3.0.0-beta.7 (November 2026)

<details>
<summary>Chores</summary>

- Update domain `toolchain.deltabox.studio` to `toolchain.dbx.studio` ([#966f975](https://github.com/deltabox-studio/toolchain/commit/966f975) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.6 (November 2026)

<details>
<summary>Bug fixes</summary>

- Use the published Vite subpath in generated configs ([#d5f2fab](https://github.com/deltabox-studio/toolchain/commit/d5f2fab) by [T0chi](https://github.com/T0chi))

#### Vite
- Harden resolution, shim merging and Vite+ detection ([#0558430](https://github.com/deltabox-studio/toolchain/commit/0558430) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Documentation</summary>

- Refresh readmes and extension copy ([#ad7e37d](https://github.com/deltabox-studio/toolchain/commit/ad7e37d) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Chores</summary>

- Cleanup references ([#a0027cd](https://github.com/deltabox-studio/toolchain/commit/a0027cd) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.5 (November 2026)

<details>
<summary>New features</summary>

- Align hooks and monorepo guidance with Vite+ ([#0aadd01](https://github.com/deltabox-studio/toolchain/commit/0aadd01) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.4 (November 2026)

<details>
<summary>New features</summary>

#### Shared
<ul>
<li>
<details>
<summary>Add typed CLI command descriptors (<a href="https://github.com/deltabox-studio/toolchain/commit/afbb10b">#afbb10b</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Replace the loose ToolchainCommand interfaces with generic CliCommand types that infer option values from the flags list, and add defineCliCommand for literal inference. Migrate the package command factories and tests, and rename the reset options type accordingly.

</details>
</li>
</ul>

</details>

<details>
<summary>Refactors</summary>

- Normalize default JSDoc annotations ([#04f47e8](https://github.com/deltabox-studio/toolchain/commit/04f47e8) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.3 (November 2026)

<details>
<summary>Documentation</summary>

- Update the Vite plugin README ([#7adb895](https://github.com/deltabox-studio/toolchain/commit/7adb895) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Chores</summary>

- Make the workspace packages private ([#3b3c7d6](https://github.com/deltabox-studio/toolchain/commit/3b3c7d6) by [T0chi](https://github.com/T0chi))
- Sync the workspace metadata ([#1104d1b](https://github.com/deltabox-studio/toolchain/commit/1104d1b) by [T0chi](https://github.com/T0chi))
- Sync the Vite package metadata ([#459670b](https://github.com/deltabox-studio/toolchain/commit/459670b) by [T0chi](https://github.com/T0chi))
- Update the package keywords ([#8554023](https://github.com/deltabox-studio/toolchain/commit/8554023) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.2 (November 2026)

<details>
<summary>Documentation</summary>

- Document the Vite plugin and Vite+ commands ([#95c1e66](https://github.com/deltabox-studio/toolchain/commit/95c1e66) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.1 (November 2026)

<details>
<summary>Chores</summary>

- Add the codegen keyword to the package manifests ([#5e608fe](https://github.com/deltabox-studio/toolchain/commit/5e608fe) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.0 (November 2026)

<details>
<summary><strong>BREAKING CHANGES</strong></summary>

#### Cli
- Add spinners and Dependabot allow rules ([#fa9ba22](https://github.com/deltabox-studio/toolchain/commit/fa9ba22) by [T0chi](https://github.com/T0chi))

#### Pack
- Rename the `tsdown` workspace to `pack` ([#02719e5](https://github.com/deltabox-studio/toolchain/commit/02719e5) by [T0chi](https://github.com/T0chi))

#### Tsconfig
- Add `strict` aliases and export-aware auto modes ([#fee5091](https://github.com/deltabox-studio/toolchain/commit/fee5091) by [T0chi](https://github.com/T0chi))
- Serialize regex aliases for JSON transports ([#d7d8caf](https://github.com/deltabox-studio/toolchain/commit/d7d8caf) by [T0chi](https://github.com/T0chi))

#### Project
- Place fmt/lint in `vite.config` and stop emitting standalone Oxc configs ([#6621669](https://github.com/deltabox-studio/toolchain/commit/6621669) by [T0chi](https://github.com/T0chi))

#### Vite
- Rename the package to `vite-plugin-dbx` and default to plugin mode ([#3a2cdcb](https://github.com/deltabox-studio/toolchain/commit/3a2cdcb) by [T0chi](https://github.com/T0chi))
- Only write a shim when the project declares its own `vite` section ([#fa7de36](https://github.com/deltabox-studio/toolchain/commit/fa7de36) by [T0chi](https://github.com/T0chi))

#### Core
- Strict opt-in config inheritance and configless management in `loader.ts` ([#cc38570](https://github.com/deltabox-studio/toolchain/commit/cc38570) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>New features</summary>

#### Cli
- Keep spinners readable and surface passthrough failures ([#747937b](https://github.com/deltabox-studio/toolchain/commit/747937b) by [T0chi](https://github.com/T0chi))

#### Config
- Add `enabled` and `regenerate` controls ([#7f5444a](https://github.com/deltabox-studio/toolchain/commit/7f5444a) by [T0chi](https://github.com/T0chi))

#### Core
- Wire `@deltabox/toolchain-docker` into the umbrella ([#5322f8b](https://github.com/deltabox-studio/toolchain/commit/5322f8b) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Bug fixes</summary>

#### Tsconfig
- Reconcile overrides before generation and harden remote extends ([#0fa2caa](https://github.com/deltabox-studio/toolchain/commit/0fa2caa) by [T0chi](https://github.com/T0chi))

#### Vite
- Correct shim config resolution and plugin syncing ([#21b0312](https://github.com/deltabox-studio/toolchain/commit/21b0312) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Documentation</summary>

#### Changelog
- Apply details formatting to historical entries ([#0bfbd98](https://github.com/deltabox-studio/toolchain/commit/0bfbd98) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Chores</summary>

- Normalize imports and docs ([#c7f0d25](https://github.com/deltabox-studio/toolchain/commit/c7f0d25) by [T0chi](https://github.com/T0chi))

</details>

## 2.6.1 (November 2026)

<details>
<summary>Bug fixes</summary>

#### Changelog
<ul>
<li>
<details>
<summary>Scope package changes by package name (<a href="https://github.com/deltabox-studio/toolchain/commit/0ee9b9e">#0ee9b9e</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- key dependency changes by the declaring package.json name so workspace-specific pins (eg. the docs site's Vite 5) are reported under that workspace
- scope the catalog to the root package name; keep workspace catalog: refs unresolved so a catalog bump is reported once
- add regression tests and regenerate every CHANGELOG.md with the scoped footer

</details>
</li>
</ul>

</details>

## 2.6.0 (November 2026)

<details>
<summary>New features</summary>

<ul>
<li>
<details>
<summary>Route fmt/lint to the active tool and opt scaffolds into catalogs (<a href="https://github.com/deltabox-studio/toolchain/commit/76df575">#76df575</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- dbx fmt/lint resolve the configured/discovered formatter or linter (oxc > biome > prettier > dprint; oxc > biome > eslint) and run it, falling back to the vp/Oxc passthrough
- project:init/create scaffolds add the catalogs section for the catalog file they write, so dbx sync owns it instead of leaving the managed file orphaned
- document the active-tool routing and add the dedicated package catalogs guide

</details>
</li>
</ul>

</details>

## 2.5.0 (November 2026)

<details>
<summary>New features</summary>

#### Tsconfig
- Auto-wire aliases/references with `rewriteAlias` and gating ([#124f4b5](https://github.com/deltabox-studio/toolchain/commit/124f4b5) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Refactors</summary>

- Use `@deltabox/toolchain/<name>` import subpaths and workspace-aware tsdown aliases ([#691445a](https://github.com/deltabox-studio/toolchain/commit/691445a) by [T0chi](https://github.com/T0chi))

</details>

## 2.4.0 (November 2026)

<details>
<summary>New features</summary>

#### Core
<ul>
<li>
<details>
<summary>Add import sorting defaults and workspace groups (<a href="https://github.com/deltabox-studio/toolchain/commit/1c5f5a3">#1c5f5a3</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Enable sortImports by default, resolve a workspace custom group from the project graph, and inject it into resolveVite, vite sync and tooling normalization.

</details>
</li>
</ul>

</details>

<details>
<summary>Chores</summary>

<ul>
<li>
<details>
<summary>Regenerate managed configs for import sorting (<a href="https://github.com/deltabox-studio/toolchain/commit/ce7a2e6">#ce7a2e6</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Regenerate .oxfmtrc.json and every workspace vite.config.ts with the resolved sortImports workspace group.

</details>
</li>
</ul>

</details>

## 2.3.1 (November 2026)

<details>
<summary>Bug fixes</summary>

#### Vite
<ul>
<li>
<details>
<summary>Use the Oxlint rule name react/exhaustive-deps (<a href="https://github.com/deltabox-studio/toolchain/commit/ea02ef7">#ea02ef7</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- The dogfood config used the legacy ESLint name, so the generated Oxc configs carried both spellings. Rename it to the name in the vendored Oxlint schema and add a guard that every default rule exists there.

</details>
</li>
</ul>

#### Ci
<ul>
<li>
<details>
<summary>Check and regenerate nested workspace configs recursively (<a href="https://github.com/deltabox-studio/toolchain/commit/711c7b4">#711c7b4</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- The generated schema types are formatted at printWidth 300 and excluded from the formatter, but the ignore patterns were repo-root-relative. Per-workspace vp fmt resolves them from each package directory, so yarn format reformatted biome-config.ts and failed the artifact check. Use **/ globs and make the generated CI/sync workflows run dbx sync --check --recursive so stale workspace configs are caught and regenerated.

</details>
</li>
</ul>

</details>

## 2.3.0 (November 2026)

<details>
<summary>Bug fixes</summary>

#### Vite
- Surface sync failures and preserve config values ([#93ee933](https://github.com/deltabox-studio/toolchain/commit/93ee933) by [T0chi](https://github.com/T0chi))

</details>
