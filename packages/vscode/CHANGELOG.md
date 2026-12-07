# Changelog

## 3.0.0-beta.12 (December 2026)

<!-- release:start -->

<details>
<summary><strong>BREAKING CHANGES</strong></summary>

#### Shared
- Regroup vendor types and formatter defaults ([#ba76899](https://github.com/deltabox-studio/toolchain/commit/ba76899) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - Move generated vendor/plugin/provider/registry/workflow types under src/types, move the formatter/linter defaults to src/defaults and expose them via the shared/defaults subpath, and minify the vendored JSON schemas. Update the generated tsconfig aliases, manifest and CI artifact paths.

  </details>

- Split the tooling defaults ([#cc74c1f](https://github.com/deltabox-studio/toolchain/commit/cc74c1f) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - Move the Oxfmt/Oxlint defaults into shared/src/tooling/defaults (fmt, lint, ignore, types, index) and move DEFAULT_IGNORE_PATTERNS / DEFAULT_FMT_IGNORE_PATTERNS / DEFAULT_LINT_IGNORE_PATTERNS out of fs/ignore. mergeFmtDefaults/mergeLintDefaults merge a patch over the defaults and union ignore patterns. Biome no longer ships biome-defaults.json: its generated config is derived from the shared fmt/lint defaults, and every migration merges the same defaults into its Oxc output. Regenerate the tsconfig aliases for the new subpath.
    - **BREAKING CHANGE:** @deltabox/toolchain/shared/tooling/vite-defaults was replaced by @deltabox/toolchain/shared/tooling/defaults; the default ignore patterns moved from fs/ignore to the tooling defaults. Biome defaults are now derived from the shared fmt/lint defaults rather than the removed biome-defaults.json files.

  </details>

#### Core
- Move migration tooling into migrate ([#76c1802](https://github.com/deltabox-studio/toolchain/commit/76c1802) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - Move the Biome/ESLint/Prettier/dprint/Oxc migration implementations and the migration Vite renderer/target back into packages/migrate/src. Core keeps only the managed Biome config in fmt/lint plus the shared migration types in core/types; the now-empty core/migrate subpath was removed. The migrate package re-exports the implementations, check/registry and types, so @deltabox/toolchain/migrate keeps its public API.
    - **BREAKING CHANGE:** @deltabox/toolchain/core/migrate and the core fmt/lint migration implementations were removed; use @deltabox/toolchain/migrate or @deltabox/toolchain/core/types.

  </details>

- Move migration orchestration back to migrate ([#279efed](https://github.com/deltabox-studio/toolchain/commit/279efed) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - Move the migration check/registry orchestration back to packages/migrate/src, and flatten the migration types into packages/core/src/types. The cycle-causing Vite renderer/target stays in core/src/migrate so the core formatter/linter implementations keep working.
    - Add a core ./types subpath, update the migration registry/CLI imports, and re-export the types from @deltabox/toolchain/migrate.
    - **BREAKING CHANGE:** @deltabox/toolchain/core/migrate no longer exports the check/registry helpers or the migration types; use @deltabox/toolchain/migrate or @deltabox/toolchain/core/types.

  </details>

#### Config
- Remove the standalone biome config section ([#2c9613a](https://github.com/deltabox-studio/toolchain/commit/2c9613a) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - Move the still-useful Biome config generation into @deltabox/toolchain/core (biomeSyncTask, biomeConfig and the render/merge helpers) and delete the packages/biome workspace, its subpath export and workspace aliases.
    - The top-level toolchain.biome section is gone; configure the managed biome.json through toolchain.fmt.biome / toolchain.lint.biome. Biome remains a detected formatter/linter for dbx fmt / dbx lint and a dbx migrate --from biome source. Legacy Biome VS Code settings and the deprecated-section warning were removed.
    - **BREAKING CHANGE:** toolchain.biome, @deltabox/toolchain/biome and @deltabox/toolchain-biome were removed.

  </details>

</details>

<details>
<summary>New features</summary>

#### Vscode
- Polish the home lists and active-project switching ([#fda685a](https://github.com/deltabox-studio/toolchain/commit/fda685a) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - Split the Show more/Show less overlay into a non-interactive 100px gradient and a separate full-width label whose height +20px drives the expanded inset. Give quick actions a 170px minimum width and project cards 230px, fade the project list on active-project changes, and rename the auto-sync menu to Toggle auto-sync.

  </details>

- Add configurable home quick actions ([#fbbd3a4](https://github.com/deltabox-studio/toolchain/commit/fbbd3a4) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - Add the quickActions setting and Home model, resolved/mapped command ids, measured Show more/Show less masks, the ㏈x managed-file badge, and native loading for the async tree providers. Include the rebuilt extension manifests and typed command/action helpers.

  </details>

- Add version tracking and rework the Home dashboard ([#b2be12e](https://github.com/deltabox-studio/toolchain/commit/b2be12e) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - Extract the Home webview into HTML/CSS modules with a responsive action/project grid (170px minimum), async tree loading, the new action palette and footer links. Track the dbx and extension versions in the extension, project manifests and dbx version. Shorten the managed-file Explorer badge to d (VS Code rejects three-letter badges) and refresh the contributed decoration color.

  </details>

- Refine Home actions and active project ordering ([#a3fecb3](https://github.com/deltabox-studio/toolchain/commit/a3fecb3) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - Align the toolchain toggle with Auto-sync and color it by state, use a 300px first breakpoint with auto-fit grids, clip quick actions and the project list with expandable gradients, and move the active project to the front while preserving the original order.

  </details>

- Add a fourth Home breakpoint ([#8907663](https://github.com/deltabox-studio/toolchain/commit/8907663) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - Use a four-entry pixel tuple ([270, 450, 854, 1000]) validated by the settings schema, and switch the button/card grids to four columns above 1000px.

  </details>

- Auto-detect the Home horizontal layout ([#6e7b200](https://github.com/deltabox-studio/toolchain/commit/6e7b200) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - Make style.horizontal tri-state (auto/true/false). Auto uses the Home view's width, orientation and the last breakpoint, while numeric pixel breakpoints remove the string parsing. Document the new mode and persist the dev extension's disabled workspace default.

  </details>

- Coordinate extensions and add responsive Home dashboard ([#08dfc3e](https://github.com/deltabox-studio/toolchain/commit/08dfc3e) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - Keep the stable and dev extensions mutually exclusive, default the dev extension to disabled, restore the counterpart state from the extension cache, and add the Home enable/disable toggle with config precedence.
    - Add the active-project card footer, a clipped project list with a Show more gradient, a full-width More actions button, configurable Home breakpoints, an Appearance section and a horizontal Home layout.

  </details>

- Generate the extension from a typed manifest ([#2afd3a3](https://github.com/deltabox-studio/toolchain/commit/2afd3a3) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - Register every command/config/view in the manifest and write package.json from it. Move shared extension types under src/types, add the generated dev shell and scope its manifest/build through MANIFEST_EXT_*.
    - Also make project discovery tolerate child folders without a package.json and a missing generated project graph.

  </details>

#### Release
- Map prerelease versions for Marketplace packaging ([#08b0d2a](https://github.com/deltabox-studio/toolchain/commit/08b0d2a) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - Derive a valid Marketplace version (X.Y.(Z*1000+N+1)) for X.Y.Z-beta.N and package/publish with an explicit output name. The VSIX script only mutates package.json.version temporarily and restores it in finally.
    - Update the GitHub and Azure release workflows to use the shared version resolver instead of stripping the prerelease inline.

  </details>

#### Cli
- Make config tolerance opt-out with --strict ([#55903ce](https://github.com/deltabox-studio/toolchain/commit/55903ce) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - The CLI hardcoded tolerant config loading so every command kept working with a broken dbx.config.* or plugin config. Add a global --strict flag so CI can fail loudly instead; the VS Code extension keeps the default tolerant behavior. A selection's tolerant flag is derived in one place (configLoaderOptions) and the sync --recursive walk honors it.
    - Plugin-mode configs that match the source check but throw while evaluating now record LoadedConfig.error in tolerant mode instead of disappearing, so sync fails (and other commands warn) instead of silently skipping the project.
    - Recursive sync also warns when a project is listed in graph.dbxProjects but loads as unmanaged, and config diagnostics are deduplicated per project so a command that loads the same config from multiple tasks reports it once.
    - Tests cover --strict, the plugin probe error, and once-per-project reporting; docs document --strict.

  </details>

</details>

<details>
<summary>Bug fixes</summary>

#### Vscode
- Keep unchanged watcher sets across syncs ([#bd87467](https://github.com/deltabox-studio/toolchain/commit/bd87467) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - Rebuilding identical VS Code file watchers after every sync can replay events for the watched inputs and re-trigger auto-sync. Track the planned targets and leave the existing watchers in place when the input set has not changed; recreate them when it has, or after auto-sync was disabled.

  </details>

- Fade only the switching project cards ([#0afe865](https://github.com/deltabox-studio/toolchain/commit/0afe865) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - Keep the overflow masks mounted across model updates instead of hiding them before the next layout pass, and only rebuild the quick actions when their list actually changes. The active-project animation now targets just the previous and next cards, not the whole project grid.

  </details>

- Label the dev status item dbx-dev ([#88eb20e](https://github.com/deltabox-studio/toolchain/commit/88eb20e) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - The stable and dev extensions run side by side, so both status items read dbx and were impossible to tell apart. Derive the label from the extension scope (dbx-dev for the dev build) for every scheduler state.

  </details>

- Reduce the show-more mask height ([#7935bc9](https://github.com/deltabox-studio/toolchain/commit/7935bc9) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - The measured inset used the full 100px gradient, leaving too much empty space above Show less. Use a 48px mask so the reserved padding matches the compact fade.

  </details>

- Use the empty state until tree data is ready ([#40c8590](https://github.com/deltabox-studio/toolchain/commit/40c8590) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - Drop the artificial loading row/delay. Tree providers return their empty state while the first load runs, fire a change event when data arrives, and then return the data synchronously. This removes the empty -> blank -> data sequence and the welcome-state flash caused by the loading placeholder.

  </details>

- Render an explicit loading row in tree views ([#f379f69](https://github.com/deltabox-studio/toolchain/commit/f379f69) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - Return a spinner TreeItem for the first render of every tree view, then repaint with the real data. This prevents the empty welcome state from flashing before the native loading indicator and makes the loading state visible even when providers or templates were prefetched.

  </details>

- Show loading state in every tree view ([#e70a7c6](https://github.com/deltabox-studio/toolchain/commit/e70a7c6) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - Delay the first getChildren render for Projects, Managed Files, Actions, Providers, Templates and Registries so VS Code paints its native loading state even when the data was prefetched. Keep provider/template prefetching for Home/context keys and rebuild the dev extension.

  </details>

- Keep the extension view closed on editor changes ([#7772ddb](https://github.com/deltabox-studio/toolchain/commit/7772ddb) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - Only reveal the active project while the Projects view is visible, so clicking an Explorer file no longer opens the extension view container. Re-reveal the active editor's project when the view becomes visible, and cover hidden/visible/reset/non-file cases.

  </details>

#### Cli
- Distinguish config from the default enabled state ([#e78417f](https://github.com/deltabox-studio/toolchain/commit/e78417f) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - The extension treated the CLI's default enabled result as a project config value, so VS Code setting toggles never took effect and the Home toggle was always considered config-controlled. Include the source in enabled --json and ignore the default in the extension state.

  </details>

</details>

<details>
<summary>Refactors</summary>

#### Shared
- Organize source into domain folders ([#4e56ecd](https://github.com/deltabox-studio/toolchain/commit/4e56ecd) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - Split the flat shared source into changelog/, cli/, config/, fs/, tooling/ and utils/ modules. Each directory barrel only exports browser-safe files; Node-only helpers live behind the node.ts barrels and are exposed as subpaths (plus the aggregate node entry) for Node consumers. The root barrel now re-exports the directory barrels only, and the build entry list covers the main barrel plus each non-safe subpath.

  </details>

#### Vscode
- Pluralize the object utils module ([#f379c25](https://github.com/deltabox-studio/toolchain/commit/f379c25) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - Rename src/utils/object.ts to objects.ts and update its only importer.

  </details>

- Split the extension entry into focused modules ([#2a02382](https://github.com/deltabox-studio/toolchain/commit/2a02382) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - Move every top-level src/*.ts into cli/, config/, core/, views/, runtime/, utils/ and features/, keeping the files whole apart from the extension entry. extension.ts now only creates the services, views and commands, registers the listeners and starts the session.
    - Extract the activate() helpers into small factories: the CLI runner and failure reporter, enabled state/toggle and global settings mirroring, status bar, context keys, refresher, navigation, sync service, MCP/Vite flows, template info, the Home action dispatcher and the command registration table.
    - Update the unit tests and vi.mock() paths for the new layout.

  </details>

#### Cli
- Use space-separated nested command names ([#362c950](https://github.com/deltabox-studio/toolchain/commit/362c950) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - Rename project, template, migrate, cleanup, mcp, config and Vite+ commands to space-separated paths across the CLI, provider descriptors, VS Code extension, MCP tools and tests. Colon forms stay as hidden compatibility aliases.

  </details>

</details>

<details>
<summary>Documentation</summary>

- Refresh v3 formatting and VS Code guidance ([#64b1456](https://github.com/deltabox-studio/toolchain/commit/64b1456) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - Document every configured formatter/linter config, managed-config snapshots, Vite+ Oxc ownership, missing dependency failures, versioning skip, the ㏈x badge, configurable Home quick actions and native tree loading. Regenerate the LLM docs artifact.

  </details>

- Document space-separated CLI commands ([#a811378](https://github.com/deltabox-studio/toolchain/commit/a811378) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - Update the CLI guide, generated reference, provider/template/MCP examples, READMEs and the v2 to v3 migration guide. Colon forms are documented as hidden compatibility aliases.

  </details>

</details>

<details>
<summary>Chores</summary>

- Fix misspelled dbx ([#c42189d](https://github.com/deltabox-studio/toolchain/commit/c42189d) by [T0chi](https://github.com/T0chi))

</details>

<!-- release:end -->


## 3.0.0-beta.11 (November 2026)

<details>
<summary>Chores</summary>

- Update domain `toolchain.deltabox.studio` to `toolchain.dbx.studio` ([#966f975](https://github.com/deltabox-studio/toolchain/commit/966f975) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.10 (November 2026)

<details>
<summary>New features</summary>

#### Vscode
- Expose the official skill installer in the palette ([#780e732](https://github.com/deltabox-studio/toolchain/commit/780e732) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - Contribute deltabox.toolchain.installSkills to the Command Palette alongside the MCP installer. The title uses plain ellipses to match the formatter rule.

  </details>

#### Mcp
- Add the official dbx skill installer ([#359e166](https://github.com/deltabox-studio/toolchain/commit/359e166) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - Introduce the official docs skill, which tells agents to read https://toolchain.dbx.studio/llms.txt before answering or editing. The mcp package gains checkSkill/installSkill/installOfficialSkill (idempotent, forceable), a 'dbx skills --official' command with provider/scope/dir options, and a skills sync task driven by the new toolchain.mcp.skills section (opt-in by presence). The VS Code extension exposes an 'Install official skill' prompt action and Home quick action. Config types, schema, generated reference and docs are updated.

  </details>

</details>

## 3.0.0-beta.9 (November 2026)

<details>
<summary>Bug fixes</summary>

#### Vite
- Resolve the workspace dbx plugin without an ESM require race ([#26803a6](https://github.com/deltabox-studio/toolchain/commit/26803a6) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.8 (November 2026)

<details>
<summary>Documentation</summary>

- Refresh readmes and extension copy ([#ad7e37d](https://github.com/deltabox-studio/toolchain/commit/ad7e37d) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Chores</summary>

- Commit pending docs and type updates ([#5701b52](https://github.com/deltabox-studio/toolchain/commit/5701b52) by [T0chi](https://github.com/T0chi))
- Cleanup references ([#a0027cd](https://github.com/deltabox-studio/toolchain/commit/a0027cd) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.7 (November 2026)

<details>
<summary>New features</summary>

- Align hooks and monorepo guidance with Vite+ ([#0aadd01](https://github.com/deltabox-studio/toolchain/commit/0aadd01) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.6 (November 2026)

<details>
<summary>Bug fixes</summary>

#### Changelog
- Build release bodies from markers and rename flags ([#825985d](https://github.com/deltabox-studio/toolchain/commit/825985d) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Refactors</summary>

#### Vscode
- Sanitize registry paths for display ([#a1e8d56](https://github.com/deltabox-studio/toolchain/commit/a1e8d56) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - Render registry paths relative to the workspace (and without control characters) in the tree, picker and confirmation prompts, and cover the shared helper plus registry tree with tests.

  </details>

</details>

<details>
<summary>Styles</summary>

- Replace unicode ellipses with three dots ([#2d7c130](https://github.com/deltabox-studio/toolchain/commit/2d7c130) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.5 (November 2026)

<details>
<summary>Chores</summary>

- Sync the workspace metadata ([#1104d1b](https://github.com/deltabox-studio/toolchain/commit/1104d1b) by [T0chi](https://github.com/T0chi))

#### Vscode
- Add the pre-release VSIX script ([#385fa01](https://github.com/deltabox-studio/toolchain/commit/385fa01) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.4 (November 2026)

<details>
<summary>Documentation</summary>

#### Vscode
- Sync the extension reference ([#9824034](https://github.com/deltabox-studio/toolchain/commit/9824034) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.3 (November 2026)

<details>
<summary>Bug fixes</summary>

#### Vscode
- Drop allowImportingTsExtensions from the integration test config ([#c241654](https://github.com/deltabox-studio/toolchain/commit/c241654) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.2 (November 2026)

<details>
<summary>Bug fixes</summary>

#### Vite
- Inherit the root fmt and lint config in workspaces ([#b32e8e7](https://github.com/deltabox-studio/toolchain/commit/b32e8e7) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.1 (November 2026)

<details>
<summary>Bug fixes</summary>

#### Vite
- Load build configs on a clean checkout ([#22812b8](https://github.com/deltabox-studio/toolchain/commit/22812b8) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.0 (November 2026)

<details>
<summary><strong>BREAKING CHANGES</strong></summary>

#### Pack
- Rename the `tsdown` workspace to `pack` ([#02719e5](https://github.com/deltabox-studio/toolchain/commit/02719e5) by [T0chi](https://github.com/T0chi))

#### Vscode
- Prefer the project `dbx` by default ([#5ae1d94](https://github.com/deltabox-studio/toolchain/commit/5ae1d94) by [T0chi](https://github.com/T0chi))

#### Tsconfig
- Add `strict` aliases and export-aware auto modes ([#fee5091](https://github.com/deltabox-studio/toolchain/commit/fee5091) by [T0chi](https://github.com/T0chi))

#### Core
- Strict opt-in config inheritance and configless management in `loader.ts` ([#cc38570](https://github.com/deltabox-studio/toolchain/commit/cc38570) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>New features</summary>

#### Vscode
- Decorate managed files and reveal the active project ([#a6debec](https://github.com/deltabox-studio/toolchain/commit/a6debec) by [T0chi](https://github.com/T0chi))
- Add scoped auto-sync, the action palette and the Actions view ([#c330378](https://github.com/deltabox-studio/toolchain/commit/c330378) by [T0chi](https://github.com/T0chi))
- Prompt for Docker when scaffolding ([#3fdfac3](https://github.com/deltabox-studio/toolchain/commit/3fdfac3) by [T0chi](https://github.com/T0chi))
- Add generic format/lint actions and formatting settings ([#c256de5](https://github.com/deltabox-studio/toolchain/commit/c256de5) by [T0chi](https://github.com/T0chi))
- Support plugin-mode projects, MCP install and sync UX ([#bfb2588](https://github.com/deltabox-studio/toolchain/commit/bfb2588) by [T0chi](https://github.com/T0chi))
- Sync notifications, `sync all`, migration target, `manageConfigless` ([#4147500](https://github.com/deltabox-studio/toolchain/commit/4147500) by [T0chi](https://github.com/T0chi))

#### Core
- Wire `@deltabox/toolchain-docker` into the umbrella ([#5322f8b](https://github.com/deltabox-studio/toolchain/commit/5322f8b) by [T0chi](https://github.com/T0chi))

#### Template
- Expose the quality-of-life builtins ([#a7a0b3c](https://github.com/deltabox-studio/toolchain/commit/a7a0b3c) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Bug fixes</summary>

#### Vscode
- Repair the action palette and multi-root sync ([#0556f0a](https://github.com/deltabox-studio/toolchain/commit/0556f0a) by [T0chi](https://github.com/T0chi))
- Validate manifest metadata ([#9e742e8](https://github.com/deltabox-studio/toolchain/commit/9e742e8) by [T0chi](https://github.com/T0chi))
- Quote shim paths in the terminal command ([#859d08d](https://github.com/deltabox-studio/toolchain/commit/859d08d) by [T0chi](https://github.com/T0chi))
- Keep watchers when an input resolve fails ([#e11adc5](https://github.com/deltabox-studio/toolchain/commit/e11adc5) by [T0chi](https://github.com/T0chi))
- Remove config actions that have no CLI command ([#f75ebd0](https://github.com/deltabox-studio/toolchain/commit/f75ebd0) by [T0chi](https://github.com/T0chi))
- Absorb a pending debounce on manual sync ([#74cde55](https://github.com/deltabox-studio/toolchain/commit/74cde55) by [T0chi](https://github.com/T0chi))
- Discover hoisted and multi-root project `dbx` ([#4a017b0](https://github.com/deltabox-studio/toolchain/commit/4a017b0) by [T0chi](https://github.com/T0chi))

#### Tsconfig
- Reconcile overrides before generation and harden remote extends ([#0fa2caa](https://github.com/deltabox-studio/toolchain/commit/0fa2caa) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Documentation</summary>

#### Changelog
- Apply details formatting to historical entries ([#0bfbd98](https://github.com/deltabox-studio/toolchain/commit/0bfbd98) by [T0chi](https://github.com/T0chi))

</details>

## 2.6.1 (November 2026)

<details>
<summary>Bug fixes</summary>

#### Changelog
- Scope package changes by package name ([#0ee9b9e](https://github.com/deltabox-studio/toolchain/commit/0ee9b9e) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - key dependency changes by the declaring package.json name so workspace-specific pins (eg. the docs site's Vite 5) are reported under that workspace
    - scope the catalog to the root package name; keep workspace catalog: refs unresolved so a catalog bump is reported once
    - add regression tests and regenerate every CHANGELOG.md with the scoped footer

  </details>

</details>

## 2.5.0 (November 2026)

<details>
<summary>New features</summary>

#### Biome
- Add array removal directives and resolve toolchain debt ([#da100c8](https://github.com/deltabox-studio/toolchain/commit/da100c8) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - add $remove: / $reset array directives with a resolver step for biome.json
    - fix peer warnings (declare vite, filter the stale VitePress plugin peer)
    - replace the RULE_MAP cast with an Object.hasOwn guard
    - add a direct extension env-propagation test
    - drop the 30s real-git changelog timeout

  </details>

#### Vscode
- Split extension modules and add `syncTsconfig` action ([#f121c47](https://github.com/deltabox-studio/toolchain/commit/f121c47) by [T0chi](https://github.com/T0chi))

#### Core
- Resolve concrete watch inputs and update the VS Code watcher ([#425f0d3](https://github.com/deltabox-studio/toolchain/commit/425f0d3) by [T0chi](https://github.com/T0chi))

#### Tsconfig
- Auto-wire aliases/references with `rewriteAlias` and gating ([#124f4b5](https://github.com/deltabox-studio/toolchain/commit/124f4b5) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Bug fixes</summary>

#### Vscode
- Scope auto-sync watchers to their workspace root ([#6604b23](https://github.com/deltabox-studio/toolchain/commit/6604b23) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - String globs match across every workspace folder, and any watcher event synced every root. Scope each resolved input to its owning root (watching a concrete nested file from its own directory so the watcher stays non-recursive), drop absolute/ancestor globs, and sync only the root whose input changed. The CLI also rejects unsafe user globs.

  </details>

- Sync configless projects from Sync all ([#d9c185e](https://github.com/deltabox-studio/toolchain/commit/d9c185e) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - keep the CLI recursive pass for projects with their own config
    - sync projects that only inherit the root config individually
    - refresh the project graph first so newly discovered projects are included

  </details>

</details>

<details>
<summary>Refactors</summary>

#### Vscode
- Extract sync, generate, migrate and reset commands ([#b2b146d](https://github.com/deltabox-studio/toolchain/commit/b2b146d) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - Move the sync/check, config generation, migrate and reset handlers out of extension.ts into commands modules. Expand CommandDeps with the shared run/refresh helpers and add a focused syncAll/syncSelected test.

  </details>

</details>

<details>
<summary>Documentation</summary>

- Document watcher scoping and project identity inheritance ([#074bfcd](https://github.com/deltabox-studio/toolchain/commit/074bfcd) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - Update the VS Code auto-sync section and the project guide to match the implementation: watchers are root-scoped and sync only the changed root; project name/scope/description/type are never inherited. Regenerate llms-full.txt.

  </details>

#### Vscode
- Expand the extension guide and README ([#942aa55](https://github.com/deltabox-studio/toolchain/commit/942aa55) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - Restore the updated provider/template sections, settings and auto-sync documentation in both the guide and the extension README.

  </details>

</details>

## 2.4.0 (November 2026)

<details>
<summary>New features</summary>

#### Vscode
- Add tooling actions and config generation ([#31da418](https://github.com/deltabox-studio/toolchain/commit/31da418) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - Add the format import-group setting, migrate/global Home actions, and config generation prompts (TS/JS, graph-only) that also work from the Command Palette.

  </details>

</details>

<details>
<summary>Chores</summary>

- Regenerate managed configs for import sorting ([#ce7a2e6](https://github.com/deltabox-studio/toolchain/commit/ce7a2e6) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - Regenerate .oxfmtrc.json and every workspace vite.config.ts with the resolved sortImports workspace group.

  </details>

</details>

## 2.3.2 (November 2026)

<details>
<summary>Bug fixes</summary>

#### Vscode
- Load the tsdown base config from source ([#0537c62](https://github.com/deltabox-studio/toolchain/commit/0537c62) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - The VS Code integration job builds the extension after only \yarn install\, so the private \@deltabox/toolchain-tsdown\ dist does not exist and unrun failed to load the config. Import baseTsdownConfig\ from the workspace source instead (as the root tsdown config already does).

  </details>

</details>

## 2.3.1 (November 2026)

<details>
<summary>Bug fixes</summary>

#### Vscode
- Validate webview messages and use a secure nonce ([#94bed68](https://github.com/deltabox-studio/toolchain/commit/94bed68) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - The Home webview handler trusted the incoming shape and acted on arbitrary project paths, and the CSP nonce came from Math.random. Validate every message, only act on projects the dashboard listed, and generate the nonce from crypto.randomBytes.

  </details>

#### Vite
- Use the Oxlint rule name react/exhaustive-deps ([#ea02ef7](https://github.com/deltabox-studio/toolchain/commit/ea02ef7) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - The dogfood config used the legacy ESLint name, so the generated Oxc configs carried both spellings. Rename it to the name in the vendored Oxlint schema and add a guard that every default rule exists there.

  </details>

#### Ci
- Check and regenerate nested workspace configs recursively ([#711c7b4](https://github.com/deltabox-studio/toolchain/commit/711c7b4) by [T0chi](https://github.com/T0chi))

  <details>
  <summary><strong>See more...</strong></summary>

  - The generated schema types are formatted at printWidth 300 and excluded from the formatter, but the ignore patterns were repo-root-relative. Per-workspace vp fmt resolves them from each package directory, so yarn format reformatted biome-config.ts and failed the artifact check. Use **/ globs and make the generated CI/sync workflows run dbx sync --check --recursive so stale workspace configs are caught and regenerated.

  </details>

</details>

## 2.3.0 (November 2026)

<details>
<summary>New features</summary>

#### Vscode
- Show the workflow provider in the run picker ([#af4cc3f](https://github.com/deltabox-studio/toolchain/commit/af4cc3f) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Bug fixes</summary>

#### Vscode
- Prefer CLI descriptors and sync all workspace roots ([#e68301a](https://github.com/deltabox-studio/toolchain/commit/e68301a) by [T0chi](https://github.com/T0chi))
- Report signal and timeout exits as failures ([#b7b1ad5](https://github.com/deltabox-studio/toolchain/commit/b7b1ad5) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Documentation</summary>

- Document vendor workflows, typed builders and `--format-only` ([#eb66982](https://github.com/deltabox-studio/toolchain/commit/eb66982) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Chores</summary>

#### Vscode
- Move mocha types to the default tsconfig ([#b604811](https://github.com/deltabox-studio/toolchain/commit/b604811) by [T0chi](https://github.com/T0chi))

</details>
