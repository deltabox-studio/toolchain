# Changelog

## 3.4.3 (December 2026)

<!-- release:start -->

<details>
<summary>Bug fixes</summary>

#### Vite
- Add `viteFmt()`/`viteLint()` for top-level `fmt`/`lint` on vite-plus 1.11+ ([#900013b](https://github.com/deltabox-studio/toolchain/commit/900013b) by [T0chi](https://github.com/T0chi))

</details>

<!-- release:end -->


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

## 3.1.1 (December 2026)

<details>
<summary>Bug fixes</summary>

#### Core
- Support nested and negated `vscode` setting patterns ([#b23a15e](https://github.com/deltabox-studio/toolchain/commit/b23a15e) by [T0chi](https://github.com/T0chi))

</details>

## 3.1.0 (December 2026)

<details>
<summary>New features</summary>

#### Config
- Add `include` and globs to `fmt.vscode`/`lint.vscode` ([#a9b2070](https://github.com/deltabox-studio/toolchain/commit/a9b2070) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Bug fixes</summary>

#### Cli
- Honor `toolchain.enabled` and clean `--strict`/`--json` errors ([#c15bb6d](https://github.com/deltabox-studio/toolchain/commit/c15bb6d) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Chores</summary>

- Sync `.dbx/toolchain/manifest.json` versions ([#c5121be](https://github.com/deltabox-studio/toolchain/commit/c5121be) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0 (December 2026)

<details>
<summary>Chores</summary>

- Restore pre-release changelogs for the changelog CI ([#d1aab94](https://github.com/deltabox-studio/toolchain/commit/d1aab94) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.10 (November 2026)

<details>
<summary>Bug fixes</summary>

#### Core
<ul>
<li>
<details>
<summary>Do not flag missing manifest versions as drift (<a href="https://github.com/deltabox-studio/toolchain/commit/8f16d2d">#8f16d2d</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Only compare versions when the manifest already records them. A fixture or brand-new project has no versions field yet, and sync --check must not fail just because a write-mode sync would create it.

</details>
</li>
</ul>

</details>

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

## 3.0.0-beta.9 (December 2026)

<details>
<summary>Bug fixes</summary>

#### Core
<ul>
<li>
<details>
<summary>Flag stale manifest versions in sync check (<a href="https://github.com/deltabox-studio/toolchain/commit/013781d">#013781d</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- The versions field is manifest metadata, so check mode ignored it. Compare the desired versions with the manifest and report .dbx/toolchain/manifest.json as changed when a version bump left it stale.

</details>
</li>
</ul>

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

## 3.0.0-beta.8 (December 2026)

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

<details>
<summary>Chores</summary>

#### Deps
<ul>
<li>
<details>
<summary>Update type-fest and workspace export paths (<a href="https://github.com/deltabox-studio/toolchain/commit/62ea71a">#62ea71a</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Bump type-fest to v6 and align the generated workspace export paths.

</details>
</li>
</ul>

</details>

## 3.0.0-beta.7 (December 2026)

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

## 3.0.0-beta.6 (December 2026)

<details>
<summary><strong>BREAKING CHANGES</strong></summary>

#### Core
<ul>
<li>
<details>
<summary>Fail sync on missing configured dependencies (<a href="https://github.com/deltabox-studio/toolchain/commit/3dcbd67">#3dcbd67</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Sync now validates every explicitly configured formatter/linter before writing and throws an actionable error when its vendor package is missing. Discovered tools still normalize to Oxc, the precedence winner drives dbx fmt/lint and managed formatting, and watch mode keeps the raw config so validation stays stable across runs.

</details>
</li>
</ul>
<ul>
<li>
<details>
<summary>Preserve manual edits in generated formatter configs (<a href="https://github.com/deltabox-studio/toolchain/commit/8cfa4bf">#8cfa4bf</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Every explicitly configured formatter/linter now writes its managed config regardless of precedence, and the JSON configs are snapshot-diffed so only user edits are reapplied. Prettier keeps an existing .prettierignore instead of overwriting it.

</details>
</li>
</ul>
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
<summary>Split the Biome linter config into lint (<a href="https://github.com/deltabox-studio/toolchain/commit/43de21c">#43de21c</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Biome is both a formatter and a linter. Keep the formatter/shared config and the biome.json sync task in core/fmt, and move the linter config plus the override/regenerate helpers into core/lint. The merged biomeConfig and biomeSyncTask still expose the combined behavior.
- **BREAKING CHANGE:** packages/core/src/fmt/biome-config.json no longer contains the linter section; import biomeLintConfig and the lint helpers from core/lint.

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
<ul>
<li>
<details>
<summary>Move the JSONC reader into fs utils (<a href="https://github.com/deltabox-studio/toolchain/commit/c3870e8">#c3870e8</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Replace both JSONC implementations with one shared stripJsonc in packages/shared/src/fs/utils.ts. The old shared version preserved line-comment newlines and handled trailing commas before comments; the core version also tracked single-quoted strings and stripped a BOM. The merged implementation keeps all of those behaviours, exports stripJsonc/readJson/readJsonc, and core, migrate, the root tooling and the tsconfig reader now use it.
- **BREAKING CHANGE:** stripJsonc and readJsonc moved from @deltabox/toolchain/core (core/fmt) to @deltabox/toolchain/shared/fs/utils and @deltabox/toolchain/shared/node.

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

#### Shared
<ul>
<li>
<details>
<summary>Scope VS Code settings and global toolchain state (<a href="https://github.com/deltabox-studio/toolchain/commit/36ec80e">#36ec80e</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Read the extension scope from DBX_VSCODE_SCOPE across the VS Code settings, CLI config, provider registry and template registry.
- The stable scope keeps ~/.dbx/toolchain; dev and other scopes use an isolated ~/.dbx/toolchain/scopes/&lt;scope&gt; subtree. dbx reset --global removes the active scope's state and keeps isolated scopes when resetting stable.

</details>
</li>
</ul>

#### Cli
<ul>
<li>
<details>
<summary>Color output and pretty-print errors (<a href="https://github.com/deltabox-studio/toolchain/commit/76dfaea">#76dfaea</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Colour the logger with picocolors: success/warn/error/debug text, a dimmed dbx prefix, and dimmed paths in info output. Errors passed as Error values now print their message in red with dimmed red paths and stack frames; --no-color keeps the output plain.
- Add error?: Error to SyncContext and populate it (beforeSync, beforeTask, the task and afterTask) before re-throwing, so hooks can inspect the failure that aborted the run.

</details>
</li>
</ul>
<ul>
<li>
<details>
<summary>Make config tolerance opt-out with --strict (<a href="https://github.com/deltabox-studio/toolchain/commit/55903ce">#55903ce</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- The CLI hardcoded tolerant config loading so every command kept working with a broken dbx.config.* or plugin config. Add a global --strict flag so CI can fail loudly instead; the VS Code extension keeps the default tolerant behavior. A selection's tolerant flag is derived in one place (configLoaderOptions) and the sync --recursive walk honors it.
- Plugin-mode configs that match the source check but throw while evaluating now record LoadedConfig.error in tolerant mode instead of disappearing, so sync fails (and other commands warn) instead of silently skipping the project.
- Recursive sync also warns when a project is listed in graph.dbxProjects but loads as unmanaged, and config diagnostics are deduplicated per project so a command that loads the same config from multiple tasks reports it once.
- Tests cover --strict, the plugin probe error, and once-per-project reporting; docs document --strict.

</details>
</li>
</ul>

</details>

<details>
<summary>Bug fixes</summary>

#### Core
<ul>
<li>
<details>
<summary>Keep sync idempotent so auto-sync cannot loop (<a href="https://github.com/deltabox-studio/toolchain/commit/ec6ee07">#ec6ee07</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Skip rewriting files whose content already matches the generated output and never format user-owned (track: false) files. In plugin mode the root vite.config.* is user-owned and watched by the VS Code auto-sync, so a byte-identical rewrite bumped its mtime and made every sync trigger the next one.

</details>
</li>
</ul>

</details>

<details>
<summary>Refactors</summary>

<ul>
<li>
<details>
<summary>Reuse the shared JSON readers (<a href="https://github.com/deltabox-studio/toolchain/commit/76309b9">#76309b9</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Drop the remaining local JSON parse helpers in changelog, config discovery/import, ESLint migration, template manifests, tsconfig auto state and the CLI update cache. They now use readJson/readJsonFile from shared/node, which also adds UTF-16 BOM handling. The pack config keeps its local read on purpose: scripts/workspace-vite.ts imports that module while Vite resolves config, before workspace aliases exist.

</details>
</li>
</ul>

#### Core
<ul>
<li>
<details>
<summary>Merge the Biome default fragments (<a href="https://github.com/deltabox-studio/toolchain/commit/57425d5">#57425d5</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Rename the Biome templates to biome-defaults.json so they are not mistaken for generated config files, and deep-merge the fmt and lint fragments when building the single default biome.json. The fragments still carry the schema for standalone use; biomeConfig now uses the same recursive/array-union merge as user overrides.

</details>
</li>
</ul>
<ul>
<li>
<details>
<summary>Centralize fmt and lint tool discovery (<a href="https://github.com/deltabox-studio/toolchain/commit/4412671">#4412671</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Move the Prettier, dprint, ESLint and Oxc config discovery + mapping into core/src/fmt and core/src/lint, so sync and migration share the same readers. packages/migrate keeps only the migration orchestration (result building, file writes and Vite targets); src/tooling.ts now reads configs through core instead of running migrations. The Oxc managed-file names and renderer also live in core, and the Vite sync task reuses them.

</details>
</li>
</ul>
<ul>
<li>
<details>
<summary>Expose the extracted formatter/linter migrations (<a href="https://github.com/deltabox-studio/toolchain/commit/7f8ec9b">#7f8ec9b</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Wire the moved Biome/ESLint/Prettier/dprint/Oxc migrations into core's fmt/, lint/ and migrate/ barrels, add the core fmt/lint/migrate subpath exports and aliases, and make the migrate workspace re-export them from core while keeping only its CLI. Drop the now-unused glob dependency from migrate.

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
<summary>Tests</summary>

<ul>
<li>
<details>
<summary>Harden parallel suite timeouts (<a href="https://github.com/deltabox-studio/toolchain/commit/2d2e7c1">#2d2e7c1</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Raise the full-suite test and hook timeouts and give the fs-watch helper more headroom, so git/child-process-heavy tests do not intermittently time out under the parallel run.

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

## 3.0.0-beta.5 (November 2026)

<details>
<summary>Chores</summary>

- Update domain `toolchain.deltabox.studio` to `toolchain.dbx.studio` ([#966f975](https://github.com/deltabox-studio/toolchain/commit/966f975) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.4 (November 2026)

<details>
<summary>Chores</summary>

- Cleanup references ([#a0027cd](https://github.com/deltabox-studio/toolchain/commit/a0027cd) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.3 (November 2026)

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

## 3.0.0-beta.2 (November 2026)

<details>
<summary>Chores</summary>

- Make the workspace packages private ([#3b3c7d6](https://github.com/deltabox-studio/toolchain/commit/3b3c7d6) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.1 (November 2026)

<details>
<summary>Documentation</summary>

- Align the READMEs and guides with v3 ([#c6487b8](https://github.com/deltabox-studio/toolchain/commit/c6487b8) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.0 (November 2026)

<details>
<summary><strong>BREAKING CHANGES</strong></summary>

#### Pack
- Rename the `tsdown` workspace to `pack` ([#02719e5](https://github.com/deltabox-studio/toolchain/commit/02719e5) by [T0chi](https://github.com/T0chi))

#### Core
- Detect plugin projects and correct project typing ([#7780e0d](https://github.com/deltabox-studio/toolchain/commit/7780e0d) by [T0chi](https://github.com/T0chi))
- Make managed-file formatting opt-in ([#2a7c709](https://github.com/deltabox-studio/toolchain/commit/2a7c709) by [T0chi](https://github.com/T0chi))
- Format managed files after `dbx sync` ([#fb3d9be](https://github.com/deltabox-studio/toolchain/commit/fb3d9be) by [T0chi](https://github.com/T0chi))
- Provision the detected formatter/linter dependencies ([#c5cff9f](https://github.com/deltabox-studio/toolchain/commit/c5cff9f) by [T0chi](https://github.com/T0chi))
- Load plugin configs, manage configless projects and inherit parent plugins ([#9a5c049](https://github.com/deltabox-studio/toolchain/commit/9a5c049) by [T0chi](https://github.com/T0chi))
- Strict opt-in config inheritance and configless management in `loader.ts` ([#cc38570](https://github.com/deltabox-studio/toolchain/commit/cc38570) by [T0chi](https://github.com/T0chi))

#### Tsconfig
- Add `strict` aliases and export-aware auto modes ([#fee5091](https://github.com/deltabox-studio/toolchain/commit/fee5091) by [T0chi](https://github.com/T0chi))

#### Project
- Place fmt/lint in `vite.config` and stop emitting standalone Oxc configs ([#6621669](https://github.com/deltabox-studio/toolchain/commit/6621669) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>New features</summary>

#### Config
- Add `enabled` and `regenerate` controls ([#7f5444a](https://github.com/deltabox-studio/toolchain/commit/7f5444a) by [T0chi](https://github.com/T0chi))

#### Core
- Wire `@deltabox/toolchain-docker` into the umbrella ([#5322f8b](https://github.com/deltabox-studio/toolchain/commit/5322f8b) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Bug fixes</summary>

#### Core
- Resolve config from source in repo-local runs ([#4022d37](https://github.com/deltabox-studio/toolchain/commit/4022d37) by [T0chi](https://github.com/T0chi))
- Correct sync checks, manifest paths and watch globs ([#592dbb0](https://github.com/deltabox-studio/toolchain/commit/592dbb0) by [T0chi](https://github.com/T0chi))
- Support brace and class globs in project filters ([#c16f9ab](https://github.com/deltabox-studio/toolchain/commit/c16f9ab) by [T0chi](https://github.com/T0chi))
- Scope managed formatting and keep checks read-only ([#f5adccb](https://github.com/deltabox-studio/toolchain/commit/f5adccb) by [T0chi](https://github.com/T0chi))
- Emit one root `editor.formatOnSave` and support dotted vscode exclusions ([#ef79025](https://github.com/deltabox-studio/toolchain/commit/ef79025) by [T0chi](https://github.com/T0chi))

#### Vite
- Correct shim config resolution and plugin syncing ([#21b0312](https://github.com/deltabox-studio/toolchain/commit/21b0312) by [T0chi](https://github.com/T0chi))

#### Shared
- Tolerate UTF-8 BOM across JSON readers ([#a021da7](https://github.com/deltabox-studio/toolchain/commit/a021da7) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Refactors</summary>

#### Config
- Share the runtime loader with core ([#e84e4e6](https://github.com/deltabox-studio/toolchain/commit/e84e4e6) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Documentation</summary>

#### Changelog
- Apply details formatting to historical entries ([#0bfbd98](https://github.com/deltabox-studio/toolchain/commit/0bfbd98) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Styles</summary>

- Restore 4-space formatting for tooling dependency files ([#c8f0d4d](https://github.com/deltabox-studio/toolchain/commit/c8f0d4d) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Tests</summary>

#### Core
- Verify resolved import group formatter output ([#51d5a0d](https://github.com/deltabox-studio/toolchain/commit/51d5a0d) by [T0chi](https://github.com/T0chi))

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

## 2.5.0 (November 2026)

<details>
<summary>New features</summary>

#### Biome
<ul>
<li>
<details>
<summary>Add array removal directives and resolve toolchain debt (<a href="https://github.com/deltabox-studio/toolchain/commit/da100c8">#da100c8</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- add $remove: / $reset array directives with a resolver step for biome.json
- fix peer warnings (declare vite, filter the stale VitePress plugin peer)
- replace the RULE_MAP cast with an Object.hasOwn guard
- add a direct extension env-propagation test
- drop the 30s real-git changelog timeout

</details>
</li>
</ul>

#### Cli
- Add `sync --only` task selection and `selectSyncTasks` ([#49d73dd](https://github.com/deltabox-studio/toolchain/commit/49d73dd) by [T0chi](https://github.com/T0chi))

#### Core
- Expand VS Code formatter/linter defaults ([#e9ad3ff](https://github.com/deltabox-studio/toolchain/commit/e9ad3ff) by [T0chi](https://github.com/T0chi))
- Resolve concrete watch inputs and update the VS Code watcher ([#425f0d3](https://github.com/deltabox-studio/toolchain/commit/425f0d3) by [T0chi](https://github.com/T0chi))

#### Tsconfig
- Auto-wire aliases/references with `rewriteAlias` and gating ([#124f4b5](https://github.com/deltabox-studio/toolchain/commit/124f4b5) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Bug fixes</summary>

#### Core
<ul>
<li>
<details>
<summary>Inherit only shared sections in configless projects (<a href="https://github.com/deltabox-studio/toolchain/commit/3c62b6f">#3c62b6f</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- A configless project inherited the ancestor config as-is, so repository-level sections (ci, changelog, catalogs, tsconfig) and workspace-scoped vite.test/vite.run leaked into it. Merge the parent with an empty child config instead, which drops those sections and the parent's project identity while keeping the shared metadata and vite fmt/lint.

</details>
</li>
</ul>
<ul>
<li>
<details>
<summary>Stop inheriting project identity for configless workspaces (<a href="https://github.com/deltabox-studio/toolchain/commit/8f163ed">#8f163ed</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- A nested workspace without its own dbx.config.* inherited the parent's project name/scope/description/type, so it could be detected as monorepo-root and lose its package.json identity. Strip the identity fields (and still drop the parent's hooks) when a configless project inherits an ancestor config.

</details>
</li>
</ul>

#### Vscode
<ul>
<li>
<details>
<summary>Scope auto-sync watchers to their workspace root (<a href="https://github.com/deltabox-studio/toolchain/commit/6604b23">#6604b23</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- String globs match across every workspace folder, and any watcher event synced every root. Scope each resolved input to its owning root (watching a concrete nested file from its own directory so the watcher stays non-recursive), drop absolute/ancestor globs, and sync only the root whose input changed. The CLI also rejects unsafe user globs.

</details>
</li>
</ul>

</details>

<details>
<summary>Refactors</summary>

- Use `@deltabox/toolchain/<name>` import subpaths and workspace-aware tsdown aliases ([#691445a](https://github.com/deltabox-studio/toolchain/commit/691445a) by [T0chi](https://github.com/T0chi))

</details>

## 2.4.0 (November 2026)

<details>
<summary>New features</summary>

#### Project
<ul>
<li>
<details>
<summary>Add config generation options and migration routing (<a href="https://github.com/deltabox-studio/toolchain/commit/c658b0d">#c658b0d</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Support --skip-config, --language and --config-extension, write the project graph before configs, generate TS/JS configs, and route migrated fmt/lint into toolchain.vite only when the existing Vite config owns them.

</details>
</li>
</ul>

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

#### Core
<ul>
<li>
<details>
<summary>Preserve .vscode settings comments when adding keys (<a href="https://github.com/deltabox-studio/toolchain/commit/9b4a105">#9b4a105</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Merging VS Code settings parsed and reserialized the file, dropping its JSONC comments. Insert missing keys in place (preserving layout) and fall back to a full rewrite only when an existing value or array must change.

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

#### Core
- Keep VS Code files user-owned and guard registry cycles ([#9ef027a](https://github.com/deltabox-studio/toolchain/commit/9ef027a) by [T0chi](https://github.com/T0chi))
- Keep watch sessions alive and re-sync config edits ([#2849757](https://github.com/deltabox-studio/toolchain/commit/2849757) by [T0chi](https://github.com/T0chi))
- Reject conflicting `--config` flags ([#1044f2a](https://github.com/deltabox-studio/toolchain/commit/1044f2a) by [T0chi](https://github.com/T0chi))
- Skip parent hooks for config-less workspaces ([#9658c36](https://github.com/deltabox-studio/toolchain/commit/9658c36) by [T0chi](https://github.com/T0chi))
- Keep managed paths inside the project root ([#2496bee](https://github.com/deltabox-studio/toolchain/commit/2496bee) by [T0chi](https://github.com/T0chi))

</details>
