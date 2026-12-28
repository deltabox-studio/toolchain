# Changelog

## 3.5.0 (December 2026)

<!-- release:start -->

<details>
<summary>New features</summary>

#### Ci
- Add an `afterCheckout` slot to workflow `steps` that runs right after checkout ([#f865edb](https://github.com/deltabox-studio/toolchain/commit/f865edb) by [T0chi](https://github.com/T0chi))

</details>

<!-- release:end -->


## 3.4.14 (December 2026)

<details>
<summary>Bug fixes</summary>

#### Config
- Make env vars and CLI flags opt-in by field meta and add `public`/`secret` targets ([#2f637b3](https://github.com/deltabox-studio/toolchain/commit/2f637b3) by [T0chi](https://github.com/T0chi))

</details>

## 3.4.8 (December 2026)

<details>
<summary>Bug fixes</summary>

#### Ci
- Check and publish npm packages one by one, skipping only when all are published ([#3e2f66f](https://github.com/deltabox-studio/toolchain/commit/3e2f66f) by [T0chi](https://github.com/T0chi))

</details>

## 3.4.3 (December 2026)

<details>
<summary>Bug fixes</summary>

#### Vite
- Add `viteFmt()`/`viteLint()` for top-level `fmt`/`lint` on vite-plus 1.11+ ([#900013b](https://github.com/deltabox-studio/toolchain/commit/900013b) by [T0chi](https://github.com/T0chi))

</details>

## 3.4.1 (December 2026)

<details>
<summary>Chores</summary>

#### Config
- Regenerate config artifacts ([#6320a8d](https://github.com/deltabox-studio/toolchain/commit/6320a8d) by [T0chi](https://github.com/T0chi))

</details>

## 3.3.0 (December 2026)

<details>
<summary>New features</summary>

#### Ci
- Add build and command overrides ([#1b2b038](https://github.com/deltabox-studio/toolchain/commit/1b2b038) by [T0chi](https://github.com/T0chi))

</details>

## 3.2.1 (December 2026)

<details>
<summary>Documentation</summary>

- Link 3.2.0 changelog entries to the new feature docs ([#c8e81f9](https://github.com/deltabox-studio/toolchain/commit/c8e81f9) by [T0chi](https://github.com/T0chi))

</details>

## 3.2.0 (December 2026)

See [Workflow settings](https://toolchain.dbx.studio/guide/ci/settings), [Dependabot updates](https://toolchain.dbx.studio/guide/ci/dependabot), [Releases](https://toolchain.dbx.studio/guide/ci/releases), [Issues](https://toolchain.dbx.studio/guide/ci/issues) and the [Changelog guide](https://toolchain.dbx.studio/guide/changelog/) for the new configuration options.

<details>
<summary>New features</summary>

#### Ci
- Add shared tokens, job overrides, release presets and changelog filters ([#f4c427c](https://github.com/deltabox-studio/toolchain/commit/f4c427c) by [T0chi](https://github.com/T0chi))

</details>

## 3.1.10 (December 2026)

<details>
<summary>Tests</summary>

#### Shared
- Cover consumer stream and auto-detected TTY spinner ([#17b5513](https://github.com/deltabox-studio/toolchain/commit/17b5513) by [T0chi](https://github.com/T0chi))
- Stabilize spinner frame timing ([#a62a1e3](https://github.com/deltabox-studio/toolchain/commit/a62a1e3) by [T0chi](https://github.com/T0chi))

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

## 3.1.0 (December 2026)

<details>
<summary>New features</summary>

#### Changelog
- Fail the security workflow on `critical` alerts ([#2e2778b](https://github.com/deltabox-studio/toolchain/commit/2e2778b) by [T0chi](https://github.com/T0chi))

#### Config
- Add `include` and globs to `fmt.vscode`/`lint.vscode` ([#a9b2070](https://github.com/deltabox-studio/toolchain/commit/a9b2070) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Bug fixes</summary>

#### Mcp
- Refresh outdated `deltabox-toolchain` skill installs ([#ccc7a94](https://github.com/deltabox-studio/toolchain/commit/ccc7a94) by [T0chi](https://github.com/T0chi))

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

## 3.0.0-beta.15 (December 2026)

<details>
<summary>New features</summary>

#### Vscode
<ul>
<li>
<details>
<summary>Format action results and respect project dbx versions (<a href="https://github.com/deltabox-studio/toolchain/commit/5c79d21">#5c79d21</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Read dbx/extension versions from the selected CLI instead of the manifest
- Skip manifest version writes when the project owns its dbx
- Format captured action results as readable single-line summaries
- Request --json for captured commands and add cleanup --json

</details>
</li>
</ul>

</details>

## 3.0.0-beta.14 (December 2026)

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

## 3.0.0-beta.13 (December 2026)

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

## 3.0.0-beta.12 (December 2026)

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
<summary>New features</summary>

#### Shared
<ul>
<li>
<details>
<summary>Add recursive tuple and array cleaners (<a href="https://github.com/deltabox-studio/toolchain/commit/915e1d2">#915e1d2</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Clean array/tuple intersections by rebuilding them element by element. Empty tuples stay empty, unknown-length arrays are appended once, and all-never arrays no longer degrade to never[].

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

## 3.0.0-beta.11 (November 2026)

<details>
<summary>New features</summary>

#### Changelog
<ul>
<li>
<details>
<summary>Fold descriptions into commit collapsibles (<a href="https://github.com/deltabox-studio/toolchain/commit/45481bb">#45481bb</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Render a commit with a description as an HTML list item whose summary is the commit line and whose body is the description. This removes the separate See more/See description accordion, keeps inline Markdown/links in the summary, and round-trips the new HTML items through --format-only.

</details>
</li>
</ul>

</details>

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

## 3.0.0-beta.10 (November 2026)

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
<ul>
<li>
<details>
<summary>Move the JSONC reader into fs utils (<a href="https://github.com/deltabox-studio/toolchain/commit/c3870e8">#c3870e8</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Replace both JSONC implementations with one shared stripJsonc in packages/shared/src/fs/utils.ts. The old shared version preserved line-comment newlines and handled trailing commas before comments; the core version also tracked single-quoted strings and stripped a BOM. The merged implementation keeps all of those behaviours, exports stripJsonc/readJson/readJsonc, and core, migrate, the root tooling and the tsconfig reader now use it.
- **BREAKING CHANGE:** stripJsonc and readJsonc moved from @deltabox/toolchain/core (core/fmt) to @deltabox/toolchain/shared/fs/utils and @deltabox/toolchain/shared/node.

</details>
</li>
</ul>
<ul>
<li>
<details>
<summary>Rename the fs utils module (<a href="https://github.com/deltabox-studio/toolchain/commit/a744f53">#a744f53</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Rename packages/shared/src/fs/fs-utils.ts to fs/utils.ts and update the node barrel, CLI bin helper, Vite project helper, test and the build entry (now the ./fs/utils subpath).
- **BREAKING CHANGE:** the @deltabox/toolchain-shared/fs/fs-utils deep path was removed; use the fs/utils subpath.

</details>
</li>
</ul>
<ul>
<li>
<details>
<summary>Rename the vendored config schemas directory (<a href="https://github.com/deltabox-studio/toolchain/commit/46ba8a5">#46ba8a5</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Rename packages/shared/src/config/schema/schemas to .../vendor so the directory name reflects that it holds third-party JSON schemas. Update the vendor/workflow type generators and the Vite defaults test.
- **BREAKING CHANGE:** deep imports under packages/shared/src/config/schema/schemas were removed; use config/schema/vendor.

</details>
</li>
</ul>
<ul>
<li>
<details>
<summary>Nest the config schema and generated types (<a href="https://github.com/deltabox-studio/toolchain/commit/ffa6ce4">#ffa6ce4</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Move config-schema/ to config/schema/ and the generated config-types.ts to types/config.ts. Update the config generator output and import paths, the schema/vendor/workflow generators, the build ignore and CI diff paths, docs links and all internal imports.
- **BREAKING CHANGE:** deep imports under packages/shared/src/config-schema and packages/shared/src/config/config-types were removed; use the package barrels or the new config/schema and types/config modules.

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

#### Changelog
<ul>
<li>
<details>
<summary>Add index-constrained version skips (<a href="https://github.com/deltabox-studio/toolchain/commit/8227587">#8227587</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Add changelog.versioning.skip (exact versions, patterns, substrings, callbacks and targeted options). A skip now advances the constrained semver index instead of re-applying the bump level: odd-major skips move the major (3.0.0 -> 4.0.0), a skipped minor advances the minor, a skipped patch advances the patch, and prerelease counters continue first.
- Also require breaking: false (instead of any boolean) to disable breaking-change detection.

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

</details>

<details>
<summary>Bug fixes</summary>

#### Changelog
<ul>
<li>
<details>
<summary>Accept true for breaking detection (<a href="https://github.com/deltabox-studio/toolchain/commit/e6e57fd">#e6e57fd</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Restore the boolean form of changelog.breaking: true keeps Conventional-Commits detection (same as conventional/omitted) and false disables it. Regenerate the schema, types and reference docs.

</details>
</li>
</ul>

#### Vite
<ul>
<li>
<details>
<summary>Only apply Vite+ fmt/lint when Oxc is active (<a href="https://github.com/deltabox-studio/toolchain/commit/de76c2d">#de76c2d</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Add shared Oxc-active guards and derive the Vite+ fmt/lint values in one place. Another configured formatter/linter now disables Vite+ fmt/lint instead of silently running Oxc; Vite+ projects no longer get standalone .oxfmtrc.json/.oxlintrc.json files, and plain-Vite Oxc files preserve manual edits.

</details>
</li>
</ul>

#### Cli
<ul>
<li>
<details>
<summary>Batch recursive sync output and buffer spinner logs (<a href="https://github.com/deltabox-studio/toolchain/commit/e28cc8c">#e28cc8c</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Recursive sync now owns a single spinner that tracks the current project instead of starting/stopping one per project; the per-project task lines are suppressed and a single summary is printed (also when a non-TTY run has no spinner).
- Spinner log writes are buffered during the animation and flushed before the final summary, so task lines no longer clear/restart the spinner and create a new guide line per message. The spinner guide is disabled to keep the line minimal, and bufferLogs() is idempotent for nested/success paths.

</details>
</li>
</ul>

</details>

<details>
<summary>Refactors</summary>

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

## 3.0.0-beta.9 (November 2026)

<details>
<summary>Chores</summary>

- Update domain `toolchain.deltabox.studio` to `toolchain.dbx.studio` ([#966f975](https://github.com/deltabox-studio/toolchain/commit/966f975) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.8 (November 2026)

<details>
<summary>New features</summary>

#### Mcp
<ul>
<li>
<details>
<summary>Add the official dbx skill installer (<a href="https://github.com/deltabox-studio/toolchain/commit/359e166">#359e166</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Introduce the official docs skill, which tells agents to read https://toolchain.dbx.studio/llms.txt before answering or editing. The mcp package gains checkSkill/installSkill/installOfficialSkill (idempotent, forceable), a 'dbx skills --official' command with provider/scope/dir options, and a skills sync task driven by the new toolchain.mcp.skills section (opt-in by presence). The VS Code extension exposes an 'Install official skill' prompt action and Home quick action. Config types, schema, generated reference and docs are updated.

</details>
</li>
</ul>

#### Config
<ul>
<li>
<details>
<summary>Group commands by delimited name paths (<a href="https://github.com/deltabox-studio/toolchain/commit/8598303">#8598303</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Add a groups program option (default true) that renders help commands in grouped sections. With auto enabled (default) commands sharing a name path such as vite:list are grouped under a capitalised heading using the configured delimiter(s), defaulting to ':'. Explicit CliCommand/ConfigProgramCommand group labels override the derived group, groups:false renders a flat list, and groups:{auto:false} only honours explicit groups. dbx createCli/runCli expose the same option.

</details>
</li>
</ul>
<ul>
<li>
<details>
<summary>Group help options by heading (<a href="https://github.com/deltabox-studio/toolchain/commit/4815336">#4815336</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- CliOption gains an optional group label. The default help renderer keeps ungrouped options under Options: and prints each group under its own capitalised heading (case-insensitive, first-appearance order). Grouping works for command options and program globals; the help/format docs and llms bundle are updated.

</details>
</li>
</ul>

</details>

<details>
<summary>Bug fixes</summary>

#### Config
<ul>
<li>
<details>
<summary>Suffix grouped help headings with options or commands (<a href="https://github.com/deltabox-studio/toolchain/commit/342825a">#342825a</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Named option groups now render as '&lt;Group&gt; options:' and command groups as '&lt;Group&gt; commands:', while the default sections stay 'Options:' and 'Commands:'. The program 'groups' option now also flattens option groups when false, so the same toggle controls every help group.

</details>
</li>
</ul>

</details>

## 3.0.0-beta.7 (November 2026)

<details>
<summary>New features</summary>

#### Release
- Mark prerelease versions as GitHub prereleases ([#dd1c62f](https://github.com/deltabox-studio/toolchain/commit/dd1c62f) by [T0chi](https://github.com/T0chi))

#### Changelog
- Document bump rules and harden versioning providers ([#5ae5e02](https://github.com/deltabox-studio/toolchain/commit/5ae5e02) by [T0chi](https://github.com/T0chi))
- Group release bodies since the last published release ([#93b8762](https://github.com/deltabox-studio/toolchain/commit/93b8762) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.6 (November 2026)

<details>
<summary>Bug fixes</summary>

- Use the published Vite subpath in generated configs ([#d5f2fab](https://github.com/deltabox-studio/toolchain/commit/d5f2fab) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Chores</summary>

- Commit pending docs and type updates ([#5701b52](https://github.com/deltabox-studio/toolchain/commit/5701b52) by [T0chi](https://github.com/T0chi))
- Cleanup references ([#a0027cd](https://github.com/deltabox-studio/toolchain/commit/a0027cd) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.5 (November 2026)

<details>
<summary>New features</summary>

- Align hooks and monorepo guidance with Vite+ ([#0aadd01](https://github.com/deltabox-studio/toolchain/commit/0aadd01) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.4 (November 2026)

<details>
<summary><strong>BREAKING CHANGES</strong></summary>

#### Cli
<ul>
<li>
<details>
<summary>Replace commander with the config program (<a href="https://github.com/deltabox-studio/toolchain/commit/b515346">#b515346</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Build the dbx CLI from createConfigProgram, wire schema-derived sync/watch flags through the root engine, and move context loading/framing into withCliContext. Remove commander from the dependency tree and update the root CLI tests for the engine runtime's invoke/help APIs.

</details>
</li>
</ul>

</details>

<details>
<summary>New features</summary>

#### Config
- Complete typed CLI program runtime and generator hooks ([#9dfb665](https://github.com/deltabox-studio/toolchain/commit/9dfb665) by [T0chi](https://github.com/T0chi))
<ul>
<li>
<details>
<summary>Generate CLI programs from config schemas (<a href="https://github.com/deltabox-studio/toolchain/commit/29808e9">#29808e9</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Add a config-engine program runtime with typed command chains, subcommands, global option inheritance, help formatting and output routing. Generate options and programs from schema metadata (cli/cliCommand), support array/variadic flags and custom parsers, and split the CLI types into their own modules. Annotate the shared schemas with the CLI-specific flags they map to.

</details>
</li>
</ul>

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
<summary>Bug fixes</summary>

#### Changelog
- Build release bodies from markers and rename flags ([#825985d](https://github.com/deltabox-studio/toolchain/commit/825985d) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Refactors</summary>

- Normalize default JSDoc annotations ([#04f47e8](https://github.com/deltabox-studio/toolchain/commit/04f47e8) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Documentation</summary>

#### Config
- Regenerate schema and reference artifacts ([#2f0b6af](https://github.com/deltabox-studio/toolchain/commit/2f0b6af) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Styles</summary>

- Format generated config artifacts and docs ([#2ff28be](https://github.com/deltabox-studio/toolchain/commit/2ff28be) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.3 (November 2026)

<details>
<summary>Chores</summary>

- Make the workspace packages private ([#3b3c7d6](https://github.com/deltabox-studio/toolchain/commit/3b3c7d6) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.2 (November 2026)

<details>
<summary>Documentation</summary>

- Align the READMEs and guides with v3 ([#c6487b8](https://github.com/deltabox-studio/toolchain/commit/c6487b8) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.1 (November 2026)

<details>
<summary>New features</summary>

#### Changelog
- Add the beforeVersion lifecycle hook ([#3f62f0c](https://github.com/deltabox-studio/toolchain/commit/3f62f0c) by [T0chi](https://github.com/T0chi))
- Add the afterVersion lifecycle hook ([#c927eee](https://github.com/deltabox-studio/toolchain/commit/c927eee) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.0 (November 2026)

<details>
<summary><strong>BREAKING CHANGES</strong></summary>

- Resolve the bug-hunt findings ([#f07f951](https://github.com/deltabox-studio/toolchain/commit/f07f951) by [T0chi](https://github.com/T0chi))

#### Changelog
- Relabel details summaries and default the release body ([#7ccfc86](https://github.com/deltabox-studio/toolchain/commit/7ccfc86) by [T0chi](https://github.com/T0chi))
- Add collapsible `details` rendering ([#f7d1c6a](https://github.com/deltabox-studio/toolchain/commit/f7d1c6a) by [T0chi](https://github.com/T0chi))
- Make releases idempotent and prerelease-aware ([#610138b](https://github.com/deltabox-studio/toolchain/commit/610138b) by [T0chi](https://github.com/T0chi))
- Generate Vite+ CI with `voidzero-dev/setup-vp` ([#6dbf702](https://github.com/deltabox-studio/toolchain/commit/6dbf702) by [T0chi](https://github.com/T0chi))

#### Cli
- Add spinners and Dependabot allow rules ([#fa9ba22](https://github.com/deltabox-studio/toolchain/commit/fa9ba22) by [T0chi](https://github.com/T0chi))

#### Config
- Emit valid schemas and guard generated config validity ([#5fb7667](https://github.com/deltabox-studio/toolchain/commit/5fb7667) by [T0chi](https://github.com/T0chi))

#### Tsconfig
- Support remote extends with opt-in flattening ([#44b5c8a](https://github.com/deltabox-studio/toolchain/commit/44b5c8a) by [T0chi](https://github.com/T0chi))
- Add `strict` aliases and export-aware auto modes ([#fee5091](https://github.com/deltabox-studio/toolchain/commit/fee5091) by [T0chi](https://github.com/T0chi))

#### Pack
- Rename the `tsdown` workspace to `pack` ([#02719e5](https://github.com/deltabox-studio/toolchain/commit/02719e5) by [T0chi](https://github.com/T0chi))

#### Docker
- Make Docker generation scaffolding-only ([#8094d92](https://github.com/deltabox-studio/toolchain/commit/8094d92) by [T0chi](https://github.com/T0chi))
- Allow user-owned files and always add compose ([#51b9ccc](https://github.com/deltabox-studio/toolchain/commit/51b9ccc) by [T0chi](https://github.com/T0chi))

#### Core
- Make managed-file formatting opt-in ([#2a7c709](https://github.com/deltabox-studio/toolchain/commit/2a7c709) by [T0chi](https://github.com/T0chi))
- Format managed files after `dbx sync` ([#fb3d9be](https://github.com/deltabox-studio/toolchain/commit/fb3d9be) by [T0chi](https://github.com/T0chi))
- Provision the detected formatter/linter dependencies ([#c5cff9f](https://github.com/deltabox-studio/toolchain/commit/c5cff9f) by [T0chi](https://github.com/T0chi))
- Strict opt-in config inheritance and configless management in `loader.ts` ([#cc38570](https://github.com/deltabox-studio/toolchain/commit/cc38570) by [T0chi](https://github.com/T0chi))

#### Shared
- Add the dbx plugin contract and shared config updates ([#3790a5e](https://github.com/deltabox-studio/toolchain/commit/3790a5e) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>New features</summary>

#### Ci
- Add Dependabot security updates ([#467e3eb](https://github.com/deltabox-studio/toolchain/commit/467e3eb) by [T0chi](https://github.com/T0chi))

#### Config
- Add static schema defaults ([#8e9ae1a](https://github.com/deltabox-studio/toolchain/commit/8e9ae1a) by [T0chi](https://github.com/T0chi))
- Generate `toolchain.hooks` from function schemas ([#4f6ceeb](https://github.com/deltabox-studio/toolchain/commit/4f6ceeb) by [T0chi](https://github.com/T0chi))
- Reuse changelog group and option schemas ([#cbd9b54](https://github.com/deltabox-studio/toolchain/commit/cbd9b54) by [T0chi](https://github.com/T0chi))
- Add `enabled` and `regenerate` controls ([#7f5444a](https://github.com/deltabox-studio/toolchain/commit/7f5444a) by [T0chi](https://github.com/T0chi))

#### Shared
- Add static schema defaults ([#3b810d3](https://github.com/deltabox-studio/toolchain/commit/3b810d3) by [T0chi](https://github.com/T0chi))
- Add `loader` and `project.manageConfigless` config sections ([#1f5e06d](https://github.com/deltabox-studio/toolchain/commit/1f5e06d) by [T0chi](https://github.com/T0chi))

#### Changelog
- Add `minCommits` and nested `See more...` descriptions ([#9fa603b](https://github.com/deltabox-studio/toolchain/commit/9fa603b) by [T0chi](https://github.com/T0chi))
- Apply details after formatting and add body collapsibles ([#83dd7da](https://github.com/deltabox-studio/toolchain/commit/83dd7da) by [T0chi](https://github.com/T0chi))
- Add scoped versioning options and changelog `intro`/`outro` ([#09cf5d9](https://github.com/deltabox-studio/toolchain/commit/09cf5d9) by [T0chi](https://github.com/T0chi))
- Add opt-in `ci.dependabot` version updates ([#18670f7](https://github.com/deltabox-studio/toolchain/commit/18670f7) by [T0chi](https://github.com/T0chi))

#### Core
- Wire `@deltabox/toolchain-docker` into the umbrella ([#5322f8b](https://github.com/deltabox-studio/toolchain/commit/5322f8b) by [T0chi](https://github.com/T0chi))

#### Docker
- Add the `@deltabox/toolchain-docker` package ([#f08cd46](https://github.com/deltabox-studio/toolchain/commit/f08cd46) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Bug fixes</summary>

#### Tsconfig
- Reconcile overrides before generation and harden remote extends ([#0fa2caa](https://github.com/deltabox-studio/toolchain/commit/0fa2caa) by [T0chi](https://github.com/T0chi))

#### Config
- Harden schema validation and generated output ([#64efa45](https://github.com/deltabox-studio/toolchain/commit/64efa45) by [T0chi](https://github.com/T0chi))

#### Shared
- Harden YAML, JSONC and logging helpers ([#ecc793a](https://github.com/deltabox-studio/toolchain/commit/ecc793a) by [T0chi](https://github.com/T0chi))
- Quote unsafe YAML scalars in the emitter ([#b8c87cf](https://github.com/deltabox-studio/toolchain/commit/b8c87cf) by [T0chi](https://github.com/T0chi))
- Match brace and class globs and anchor gitignore paths ([#0763205](https://github.com/deltabox-studio/toolchain/commit/0763205) by [T0chi](https://github.com/T0chi))
- Declare `type-fest` as a dependency ([#7a9e71b](https://github.com/deltabox-studio/toolchain/commit/7a9e71b) by [T0chi](https://github.com/T0chi))
- Tolerate UTF-8 BOM across JSON readers ([#a021da7](https://github.com/deltabox-studio/toolchain/commit/a021da7) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Refactors</summary>

- Split package typings into `src/types` barrels ([#45e5032](https://github.com/deltabox-studio/toolchain/commit/45e5032) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Documentation</summary>

#### Changelog
- Apply details formatting to historical entries ([#0bfbd98](https://github.com/deltabox-studio/toolchain/commit/0bfbd98) by [T0chi](https://github.com/T0chi))

#### Config
- Regenerate schema, types and reference ([#6f48302](https://github.com/deltabox-studio/toolchain/commit/6f48302) by [T0chi](https://github.com/T0chi))
- Link external schemas and add real defaults ([#04dc8d1](https://github.com/deltabox-studio/toolchain/commit/04dc8d1) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Styles</summary>

- Restore 4-space formatting for tooling dependency files ([#c8f0d4d](https://github.com/deltabox-studio/toolchain/commit/c8f0d4d) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Tests</summary>

- Update Oxc-file expectations for Vite+ config mode ([#4a45455](https://github.com/deltabox-studio/toolchain/commit/4a45455) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Chores</summary>

#### Shared
- Regenerate config types and schema artifacts ([#5ffed68](https://github.com/deltabox-studio/toolchain/commit/5ffed68) by [T0chi](https://github.com/T0chi))

#### Config
- Regenerate the config types ([#e87d3a2](https://github.com/deltabox-studio/toolchain/commit/e87d3a2) by [T0chi](https://github.com/T0chi))
- Regenerate the schema, types and docs ([#2c4dc1e](https://github.com/deltabox-studio/toolchain/commit/2c4dc1e) by [T0chi](https://github.com/T0chi))
- Regenerate the schema, types and docs ([#82ca5c3](https://github.com/deltabox-studio/toolchain/commit/82ca5c3) by [T0chi](https://github.com/T0chi))
- Generate plain array unions and `details` types ([#486d264](https://github.com/deltabox-studio/toolchain/commit/486d264) by [T0chi](https://github.com/T0chi))
- Regenerate the schema, types and docs ([#12788f0](https://github.com/deltabox-studio/toolchain/commit/12788f0) by [T0chi](https://github.com/T0chi))
- Regenerate types and references ([#3c7917a](https://github.com/deltabox-studio/toolchain/commit/3c7917a) by [T0chi](https://github.com/T0chi))
- Regenerate types and references ([#de928fa](https://github.com/deltabox-studio/toolchain/commit/de928fa) by [T0chi](https://github.com/T0chi))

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

#### Changelog
<ul>
<li>
<details>
<summary>Inject provider setup into custom and vendor workflows (<a href="https://github.com/deltabox-studio/toolchain/commit/b6b240f">#b6b240f</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- add an opt-in setup flag to custom workflow options and vendor settings
- GitHub injects the missing checkout/Node/Corepack/install steps
- GitLab adds a Node image + before_script; Azure adds UseNode@1 + install
- avoid duplicating setup steps the workflow already defines
- resolve vendor workflow tokens from the default token set

</details>
</li>
</ul>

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

#### Tsconfig
- Auto-wire aliases/references with `rewriteAlias` and gating ([#124f4b5](https://github.com/deltabox-studio/toolchain/commit/124f4b5) by [T0chi](https://github.com/T0chi))

#### Config
- Add self-contained vendor types and `tsconfig` auto/`rewriteAlias` schemas ([#31c47a9](https://github.com/deltabox-studio/toolchain/commit/31c47a9) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Bug fixes</summary>

#### Cli
<ul>
<li>
<details>
<summary>Sync and watch configless projects with the inherited config (<a href="https://github.com/deltabox-studio/toolchain/commit/346060d">#346060d</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- The command context did not expose the ancestor config path, so dbx sync/watch in a nested project without its own dbx.config.* warned and did nothing. Pass parentPath through the context and allow both commands when it is set. The VS Code Sync all compensation now works for configless projects, while sync --recursive stays config-bearing-only and is documented as such.

</details>
</li>
</ul>

</details>

<details>
<summary>Refactors</summary>

- Use `@deltabox/toolchain/<name>` import subpaths and workspace-aware tsdown aliases ([#691445a](https://github.com/deltabox-studio/toolchain/commit/691445a) by [T0chi](https://github.com/T0chi))

#### Shared
<ul>
<li>
<details>
<summary>Literal-type the Vite+ default rules (<a href="https://github.com/deltabox-studio/toolchain/commit/b55fe2a">#b55fe2a</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Type DEFAULT_FMT_RULES and DEFAULT_LINT_RULES with as const satisfies a deeply readonly config view, so their values stay literal instead of widening to the interface. applyFmtCustomGroups accepts the readonly defaults (it never mutates its input), and a type-level test guards the literals.

</details>
</li>
</ul>
<ul>
<li>
<details>
<summary>Use as const for exported defaults (<a href="https://github.com/deltabox-studio/toolchain/commit/5b37c08">#5b37c08</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Prefer literal tuples/objects over broad annotations, derive the related union types, and keep dynamic lookups/mutable copies behind small helpers.

</details>
</li>
</ul>

#### Config
<ul>
<li>
<details>
<summary>Use string &amp; {} for open index signatures (<a href="https://github.com/deltabox-studio/toolchain/commit/11665c0">#11665c0</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Emit [key: string & {}] from the config generator and use it in hand-written open maps, keeping known keys visible to autocomplete. Zod cannot express this key type, so the generator remains the post-processing point.
- Also make the workflow filename/token defaults literal constants.

</details>
</li>
</ul>

</details>

## 2.4.0 (November 2026)

<details>
<summary>New features</summary>

#### Shared
<ul>
<li>
<details>
<summary>Improve workflow config autocomplete (<a href="https://github.com/deltabox-studio/toolchain/commit/5babd18">#5babd18</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Add typed WorkflowTriggers, WorkflowExtra and WorkflowTokens shapes so known workflow keys are suggested, and regenerate the config types, schema and reference.

</details>
</li>
</ul>
<ul>
<li>
<details>
<summary>Expose formatter and linter ignore defaults (<a href="https://github.com/deltabox-studio/toolchain/commit/5f2c8b1">#5f2c8b1</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Export DEFAULT_FMT_IGNORE_PATTERNS and DEFAULT_LINT_IGNORE_PATTERNS alongside DEFAULT_IGNORE_PATTERNS, and document how to extend them.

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
<summary>Bug fixes</summary>

#### Shared
<ul>
<li>
<details>
<summary>Repair PowerShell backtick artifacts in changelogs (<a href="https://github.com/deltabox-studio/toolchain/commit/61ced92">#61ced92</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Repair paired \\code\\ and lone trailing identifier backslashes back to inline code while leaving paths and regexes alone, and correct the affected 2.3.1-2.3.3 entries.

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

#### Config
<ul>
<li>
<details>
<summary>Derive the CLI reference from the registered commands (<a href="https://github.com/deltabox-studio/toolchain/commit/95dc39f">#95dc39f</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- The docs generator kept its own command list, so a new builtin could be missing from the generated reference. Use builtinCommands\ (the CLI's source of truth) and mark registry-dependent provider passthroughs as hidden.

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
<summary>New features</summary>

#### Config
- Generate Oxfmt and Oxlint types from vendored schemas ([#8ff5e90](https://github.com/deltabox-studio/toolchain/commit/8ff5e90) by [T0chi](https://github.com/T0chi))
- Accept complete GitHub, GitLab and Azure workflows ([#070a7f2](https://github.com/deltabox-studio/toolchain/commit/070a7f2) by [T0chi](https://github.com/T0chi))
- Type tool options and changelog callbacks ([#10bd933](https://github.com/deltabox-studio/toolchain/commit/10bd933) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Bug fixes</summary>

#### Shared
- Harden URL policy, merges and token replacement ([#bae1dc8](https://github.com/deltabox-studio/toolchain/commit/bae1dc8) by [T0chi](https://github.com/T0chi))
- Detect relative Windows `.cmd` shims ([#058430c](https://github.com/deltabox-studio/toolchain/commit/058430c) by [T0chi](https://github.com/T0chi))
- Restore `PowerShell`-escaped letters ([#4d2be6a](https://github.com/deltabox-studio/toolchain/commit/4d2be6a) by [T0chi](https://github.com/T0chi))

#### Config
- Respect secret defaults, `envPathOf` and changelog disabling ([#5cabab8](https://github.com/deltabox-studio/toolchain/commit/5cabab8) by [T0chi](https://github.com/T0chi))

#### Changelog
- Fix workflow staging, `commitlint` and YAML escaping ([#1bb19ad](https://github.com/deltabox-studio/toolchain/commit/1bb19ad) by [T0chi](https://github.com/T0chi))

#### Core
- Keep managed paths inside the project root ([#2496bee](https://github.com/deltabox-studio/toolchain/commit/2496bee) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Documentation</summary>

#### Config
- Document the open `WorkflowJob` type ([#779566b](https://github.com/deltabox-studio/toolchain/commit/779566b) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Chores</summary>

#### Config
- Regenerate config-types, schema and docs ([#0b0ca20](https://github.com/deltabox-studio/toolchain/commit/0b0ca20) by [T0chi](https://github.com/T0chi))
- Shrink the generated `BiomeConfig` type ([#0522932](https://github.com/deltabox-studio/toolchain/commit/0522932) by [T0chi](https://github.com/T0chi))

</details>
