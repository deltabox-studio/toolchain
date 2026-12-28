# Changelog

## 3.4.14 (December 2026)

<!-- release:start -->

<details>
<summary>Bug fixes</summary>

#### Config
- Make env vars and CLI flags opt-in by field meta and add `public`/`secret` targets ([#2f637b3](https://github.com/deltabox-studio/toolchain/commit/2f637b3) by [T0chi](https://github.com/T0chi))

</details>

<!-- release:end -->


## 3.4.12 (December 2026)

<details>
<summary>Bug fixes</summary>

#### Config
- Accept leading positionals on a sole root command and keep code spans raw in docs ([#916da1f](https://github.com/deltabox-studio/toolchain/commit/916da1f) by [T0chi](https://github.com/T0chi))
- Show a sole root command's options for a leading `--help` ([#e44bc26](https://github.com/deltabox-studio/toolchain/commit/e44bc26) by [T0chi](https://github.com/T0chi))

</details>

## 3.4.11 (December 2026)

<details>
<summary>Bug fixes</summary>

#### Config
- Bind short CLI flags to their long option and value ([#c11cee2](https://github.com/deltabox-studio/toolchain/commit/c11cee2) by [T0chi](https://github.com/T0chi))

</details>

## 3.4.10 (December 2026)

<details>
<summary>Bug fixes</summary>

#### Config
- Skip blank env values so they fall through to `envAliases` and the path name ([#6506218](https://github.com/deltabox-studio/toolchain/commit/6506218) by [T0chi](https://github.com/T0chi))

</details>

## 3.4.9 (December 2026)

<details>
<summary>Bug fixes</summary>

#### Config
- List `envAliases` next to the env name in generated reference docs ([#1728529](https://github.com/deltabox-studio/toolchain/commit/1728529) by [T0chi](https://github.com/T0chi))

</details>

## 3.4.6 (December 2026)

<details>
<summary>Bug fixes</summary>

#### Config
- Resolve scope-relative `envPath`, reject unknown paths and add `envAliases` ([#c9aea9d](https://github.com/deltabox-studio/toolchain/commit/c9aea9d) by [T0chi](https://github.com/T0chi))

</details>

## 3.4.1 (December 2026)

<details>
<summary>Bug fixes</summary>

#### Config
- Exclude function schemas from env variables ([#35a5b13](https://github.com/deltabox-studio/toolchain/commit/35a5b13) by [T0chi](https://github.com/T0chi))
- Preserve wrapper metadata when collecting Zod schemas ([#5f58201](https://github.com/deltabox-studio/toolchain/commit/5f58201) by [T0chi](https://github.com/T0chi))

</details>

## 3.4.0 (December 2026)

<details>
<summary>New features</summary>

#### Config
- Add configurable markdown documentation templates ([#a05aac3](https://github.com/deltabox-studio/toolchain/commit/a05aac3) by [T0chi](https://github.com/T0chi))
- Support additional schema formats, remote inputs and typed engines ([#c543525](https://github.com/deltabox-studio/toolchain/commit/c543525) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Bug fixes</summary>

#### Config
- Apply flatten option and tighten type inference ([#afb42d8](https://github.com/deltabox-studio/toolchain/commit/afb42d8) by [T0chi](https://github.com/T0chi))
- Harden markdown generation and CLI docs ([#bbc2245](https://github.com/deltabox-studio/toolchain/commit/bbc2245) by [T0chi](https://github.com/T0chi))
- Harden schema conversion, remote refs and async inputs ([#d1d8998](https://github.com/deltabox-studio/toolchain/commit/d1d8998) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Tests</summary>

#### Config
- Add edge-case regression coverage ([#dc92a4e](https://github.com/deltabox-studio/toolchain/commit/dc92a4e) by [T0chi](https://github.com/T0chi))

</details>

## 3.2.2 (December 2026)

<details>
<summary>Bug fixes</summary>

#### Config
- Quote unsafe markdown frontmatter titles ([#ef79c8e](https://github.com/deltabox-studio/toolchain/commit/ef79c8e) by [T0chi](https://github.com/T0chi))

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

## 3.0.2 (December 2026)

<details>
<summary>Bug fixes</summary>

#### Changelog
- Format the `3.0.0` entries ([#0850256](https://github.com/deltabox-studio/toolchain/commit/0850256) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.1 (December 2026)

<details>
<summary>Bug fixes</summary>

#### Config
- Layer `env`/`CLI` values and correct `dbx` routing ([#b1a044c](https://github.com/deltabox-studio/toolchain/commit/b1a044c) by [T0chi](https://github.com/T0chi))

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

## 3.0.0-beta.13 (December 2026)

<details>
<summary>Bug fixes</summary>

#### Config
<ul>
<li>
<details>
<summary>Load the project transpiler for config imports (<a href="https://github.com/deltabox-studio/toolchain/commit/7b4aba2">#7b4aba2</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- The bundled dbx CLI resolved tsx/jiti from the VSIX directory, which ships neither, so TS configs with .js -> .ts imports failed to load. Resolve the transpiler from the config file's project and use the config URL as the tsx/jiti parent URL.

</details>
</li>
</ul>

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
<summary>Bug fixes</summary>

#### Config
<ul>
<li>
<details>
<summary>Drop signal listeners added by config imports (<a href="https://github.com/deltabox-studio/toolchain/commit/28a0e3c">#28a0e3c</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Vite's config loader registers SIGINT/SIGTERM/SIGHUP handlers per imported module instance, and tsx gives every config import a fresh namespace. A recursive sync/check loads one config per project, tripping Node's max-listeners warning. Remove only the listeners added during each config import; the process keeps its own handlers.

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

#### Cli
<ul>
<li>
<details>
<summary>Support space-separated command paths (<a href="https://github.com/deltabox-studio/toolchain/commit/ad00108">#ad00108</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Route multi-token command names by the longest matching prefix, add hidden colon aliases for spaced names, and render namespace help for bare parents. Include space delimiters in auto grouping and cover canonical/alias/longest-match/namespace cases.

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
<summary>New features</summary>

#### Config
<ul>
<li>
<details>
<summary>Sort help commands and add a sort option (<a href="https://github.com/deltabox-studio/toolchain/commit/518d057">#518d057</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Commands now render in ascending name order within every help section, including command groups. A new sort option accepts 'asc' (default), 'desc' or false (declaration order), is exposed as program.sort and threads through createCli/runCli via RootCliOptions. Group headings keep their first-appearance order so the dogfood sidebar grouping is preserved. Docs and llms bundle updated.

</details>
</li>
</ul>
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

#### Cli
<ul>
<li>
<details>
<summary>Make help-on-error opt-in (<a href="https://github.com/deltabox-studio/toolchain/commit/2a01d42">#2a01d42</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Invalid argv no longer appends the full program help automatically, so failures stay short and scriptable. Config programs gain a helpOnError option (exposed as the readonly program.helpOnError), and dbx's createCli/runCli accept { helpOnError: true } to restore the old behavior. Defaults to false and matches the config engine cli program option.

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
<ul>
<li>
<details>
<summary>Accept hyphenated long options in the CLI program (<a href="https://github.com/deltabox-studio/toolchain/commit/d2f24df">#d2f24df</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- node:util parseArgs matches option keys against the literal long name, but the program runtime keyed them by the camel-cased value name. Every hyphenated flag (dbx changelog --release-body, sync --dry-run, ...) was therefore rejected as unknown by the selected command. Key the parseArgs config by the literal flag and map the result back to the camel-cased values.

</details>
</li>
</ul>

</details>

<details>
<summary>Refactors</summary>

#### Config
<ul>
<li>
<details>
<summary>Split the cli program runtime into modules (<a href="https://github.com/deltabox-studio/toolchain/commit/e9f39ce">#e9f39ce</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Move the commander-like runtime out of the single cli/program.ts file into cli/program/*, with index.ts as the public entry point. Routing, option definitions, parsing, colour resolution, invocation helpers and execution now live in focused modules; the exported createConfigProgram/suggest/renderBox surface is unchanged.

</details>
</li>
</ul>

</details>

<details>
<summary>Documentation</summary>

#### Config
<ul>
<li>
<details>
<summary>Clarify that groups covers options and commands (<a href="https://github.com/deltabox-studio/toolchain/commit/c80cc9c">#c80cc9c</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- The groups program option flattens both option and command groups when false and auto only affects derived command groups. Update the option JSDoc, RootCliOptions docs and guides to say so explicitly.

</details>
</li>
</ul>

</details>

<details>
<summary>Tests</summary>

#### Config
<ul>
<li>
<details>
<summary>Cover grouping opt-outs and edge cases (<a href="https://github.com/deltabox-studio/toolchain/commit/0967adc">#0967adc</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Verify that groups:false disables explicit option/command groups from ConfigProgramOptions and createCli/RootCliOptions, that runCli flattens built-in groups, that auto:false keeps explicit labels, and that delimiter/heading edge cases and nested subcommand groups behave. Also add skill-guidance and skill installer edge-case assertions.

</details>
</li>
</ul>

</details>

## 3.0.0-beta.5 (November 2026)

<details>
<summary>Refactors</summary>

- Rename format scripts and tasks to fmt ([#fcd3ae0](https://github.com/deltabox-studio/toolchain/commit/fcd3ae0) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Build system</summary>

- Move jsonc-parser and untyped to the yarn catalog ([#8a77bf2](https://github.com/deltabox-studio/toolchain/commit/8a77bf2) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Chores</summary>

- Commit pending docs and type updates ([#5701b52](https://github.com/deltabox-studio/toolchain/commit/5701b52) by [T0chi](https://github.com/T0chi))
- Cleanup references ([#a0027cd](https://github.com/deltabox-studio/toolchain/commit/a0027cd) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.4 (November 2026)

<details>
<summary>Bug fixes</summary>

#### Config
- Preserve markdown key narrowing with typed options ([#0cd420a](https://github.com/deltabox-studio/toolchain/commit/0cd420a) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.3 (November 2026)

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
<ul>
<li>
<details>
<summary>Add source-specific config loaders (<a href="https://github.com/deltabox-studio/toolchain/commit/bf1fef0">#bf1fef0</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Add file/env/CLI loader variants plus base-value merging so file values are overridden by env and argv without schema defaults replacing them. Support multi-source selections, neutral config.* discovery names, and envExpose metadata for CLI-only values.

</details>
</li>
</ul>

- Add scoped CLI generation and reorganize types ([#bfefaa4](https://github.com/deltabox-studio/toolchain/commit/bfefaa4) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Refactors</summary>

- Normalize default JSDoc annotations ([#04f47e8](https://github.com/deltabox-studio/toolchain/commit/04f47e8) by [T0chi](https://github.com/T0chi))

#### Config
- Narrow explicit program command scopes ([#e910d0f](https://github.com/deltabox-studio/toolchain/commit/e910d0f) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Styles</summary>

- Format generated config artifacts and docs ([#2ff28be](https://github.com/deltabox-studio/toolchain/commit/2ff28be) by [T0chi](https://github.com/T0chi))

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

- Resolve the bug-hunt findings ([#f07f951](https://github.com/deltabox-studio/toolchain/commit/f07f951) by [T0chi](https://github.com/T0chi))

#### Config
- Add preserved JSON Schema and markdown docs engine APIs ([#6e3d36c](https://github.com/deltabox-studio/toolchain/commit/6e3d36c) by [T0chi](https://github.com/T0chi))
- Emit valid schemas and guard generated config validity ([#5fb7667](https://github.com/deltabox-studio/toolchain/commit/5fb7667) by [T0chi](https://github.com/T0chi))
- Rename the generated ambient env types to `dbx-env.d.ts` ([#078b316](https://github.com/deltabox-studio/toolchain/commit/078b316) by [T0chi](https://github.com/T0chi))
- Align env parsing and file loading ([#7912425](https://github.com/deltabox-studio/toolchain/commit/7912425) by [T0chi](https://github.com/T0chi))
- Correct schema conversion and generator output ([#10ff4b1](https://github.com/deltabox-studio/toolchain/commit/10ff4b1) by [T0chi](https://github.com/T0chi))
- Add runtime config APIs and grouped `ConfigEngine` types ([#b69980e](https://github.com/deltabox-studio/toolchain/commit/b69980e) by [T0chi](https://github.com/T0chi))
- Add `collect`, parser and config loader APIs ([#4a3b745](https://github.com/deltabox-studio/toolchain/commit/4a3b745) by [T0chi](https://github.com/T0chi))
- Move file generators and complete `config:all` ([#24de58a](https://github.com/deltabox-studio/toolchain/commit/24de58a) by [T0chi](https://github.com/T0chi))

#### Cli
- Add spinners and Dependabot allow rules ([#fa9ba22](https://github.com/deltabox-studio/toolchain/commit/fa9ba22) by [T0chi](https://github.com/T0chi))

#### Pack
- Rename the `tsdown` workspace to `pack` ([#02719e5](https://github.com/deltabox-studio/toolchain/commit/02719e5) by [T0chi](https://github.com/T0chi))

#### Tsconfig
- Add `strict` aliases and export-aware auto modes ([#fee5091](https://github.com/deltabox-studio/toolchain/commit/fee5091) by [T0chi](https://github.com/T0chi))

#### Core
- Strict opt-in config inheritance and configless management in `loader.ts` ([#cc38570](https://github.com/deltabox-studio/toolchain/commit/cc38570) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>New features</summary>

#### Core
- Wire `@deltabox/toolchain-docker` into the umbrella ([#5322f8b](https://github.com/deltabox-studio/toolchain/commit/5322f8b) by [T0chi](https://github.com/T0chi))

#### Config
- Update generated formatting and config generators ([#62897df](https://github.com/deltabox-studio/toolchain/commit/62897df) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Bug fixes</summary>

#### Config
- Escape generated JSDoc comments, closes [#41](https://github.com/deltabox-studio/toolchain/issues/41) ([#220d228](https://github.com/deltabox-studio/toolchain/commit/220d228) by [T0chi](https://github.com/T0chi)) (fixes [#41](https://github.com/deltabox-studio/toolchain/issues/41))
- Harden schema validation and generated output ([#64efa45](https://github.com/deltabox-studio/toolchain/commit/64efa45) by [T0chi](https://github.com/T0chi))
- Report the written type file extension ([#cf56517](https://github.com/deltabox-studio/toolchain/commit/cf56517) by [T0chi](https://github.com/T0chi))

#### Core
- Resolve config from source in repo-local runs ([#4022d37](https://github.com/deltabox-studio/toolchain/commit/4022d37) by [T0chi](https://github.com/T0chi))

#### Cli
- Harden flag parsing and document library-only config commands ([#aaaa11a](https://github.com/deltabox-studio/toolchain/commit/aaaa11a) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Refactors</summary>

- Move public typings into src/types barrels ([#f727890](https://github.com/deltabox-studio/toolchain/commit/f727890) by [T0chi](https://github.com/T0chi))
- Split package typings into `src/types` barrels ([#45e5032](https://github.com/deltabox-studio/toolchain/commit/45e5032) by [T0chi](https://github.com/T0chi))

#### Config
- Share the runtime loader with core ([#e84e4e6](https://github.com/deltabox-studio/toolchain/commit/e84e4e6) by [T0chi](https://github.com/T0chi))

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

## 2.5.0 (November 2026)

<details>
<summary>New features</summary>

#### Config
<ul>
<li>
<details>
<summary>Add a reusable CLI docs generator (<a href="https://github.com/deltabox-studio/toolchain/commit/900566a">#900566a</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- add generateCliDocs(commands, options?) for custom command descriptors
- use it to render the dbx CLI reference
- document generating docs for a consumer's own command list
- cover hidden/duplicate commands, args/options and custom prefix/title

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

</details>

<details>
<summary>Refactors</summary>

- Use `@deltabox/toolchain/<name>` import subpaths and workspace-aware tsdown aliases ([#691445a](https://github.com/deltabox-studio/toolchain/commit/691445a) by [T0chi](https://github.com/T0chi))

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

#### Config
<ul>
<li>
<details>
<summary>Contain generator output paths and render object metadata (<a href="https://github.com/deltabox-studio/toolchain/commit/fe94053">#fe94053</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Scope names and file options were used as paths directly, so a \../\ value could write outside the output directory. Resolve every generated file through a containment check. Also render an object node's own description/annotations before its child fields in per-scope markdown.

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
- Type tool options and changelog callbacks ([#10bd933](https://github.com/deltabox-studio/toolchain/commit/10bd933) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Bug fixes</summary>

#### Config
- Respect secret defaults, `envPathOf` and changelog disabling ([#5cabab8](https://github.com/deltabox-studio/toolchain/commit/5cabab8) by [T0chi](https://github.com/T0chi))
- Keep named `$ref` schema properties ([#0aa03a1](https://github.com/deltabox-studio/toolchain/commit/0aa03a1) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Documentation</summary>

#### Config
- Document the open `WorkflowJob` type ([#779566b](https://github.com/deltabox-studio/toolchain/commit/779566b) by [T0chi](https://github.com/T0chi))

</details>
