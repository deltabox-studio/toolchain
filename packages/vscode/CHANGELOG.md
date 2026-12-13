# Changelog

## 3.1.6 (December 2026)

<!-- release:start -->

<details>
<summary>Chores</summary>

#### Release
- Unify workspace versions at `3.1.5` ([#31170de](https://github.com/deltabox-studio/toolchain/commit/31170de) by [T0chi](https://github.com/T0chi))

</details>

<!-- release:end -->


## 3.0.21 (December 2026)

<details>
<summary>Bug fixes</summary>

#### Deps
- Patch the open `Dependabot` alerts ([#e4871e3](https://github.com/deltabox-studio/toolchain/commit/e4871e3) by [T0chi](https://github.com/T0chi))

#### Vscode
- Align extension versions with the `Marketplace` ([#8042bfd](https://github.com/deltabox-studio/toolchain/commit/8042bfd) by [T0chi](https://github.com/T0chi))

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

## 3.0.0-beta.19 (December 2026)

<details>
<summary>New features</summary>

#### Vscode
<ul>
<li>
<details>
<summary>Format action results and respect project dbx versions (<a href="https://github.com/deltabox-studio/toolchain/commit/5c79d2103e60417aed3143b5facc3072dd33c05f">#5c79d21</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Read dbx/extension versions from the selected CLI instead of the manifest
- Skip manifest version writes when the project owns its dbx
- Format captured action results as readable single-line summaries
- Request --json for captured commands and add cleanup --json

</details>
</li>
</ul>

</details>

## 3.0.0-beta.18 (December 2026)

<details>
<summary>Bug fixes</summary>

#### Vscode
<ul>
<li>
<details>
<summary>Keep the dev manifest in sync with version bumps (<a href="https://github.com/deltabox-studio/toolchain/commit/f62f2e8ce2134d362bd2df8ee41de79c0e642116">#f62f2e8</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- The version commit updates the stable extension package version but the generated dev shell kept the old version, so sync --check failed on the next CI run. Regenerate the dev manifest in an afterVersion hook so the version commit includes it.

</details>
</li>
</ul>

</details>

## 3.0.0-beta.17 (December 2026)

<details>
<summary>Bug fixes</summary>

#### Cli
<ul>
<li>
<details>
<summary>Run the bundled dbx entry point in CJS builds (<a href="https://github.com/deltabox-studio/toolchain/commit/103d1a23906de0e774add8aad0d55adfc2f2f672">#103d1a2</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- The VSIX dbx bundle is CommonJS, so import.meta is empty and the direct-run check plus the config loader lost their file URL. Use __filename for the entry check and stop forcing import.meta to an empty object in the pack config.

</details>
</li>
</ul>

</details>

## 3.0.0-beta.16 (December 2026)

<details>
<summary>Chores</summary>

<ul>
<li>
<details>
<summary>Refresh toolchain manifest versions (<a href="https://github.com/deltabox-studio/toolchain/commit/1b4174a6f0ca8bb7da9342d0dbc4e7c537672901">#1b4174a</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Record the 3.0.0-beta.27 CLI and 3.0.0-beta.15 VS Code extension versions in every committed manifest after the release bump.

</details>
</li>
</ul>

</details>

## 3.0.0-beta.15 (December 2026)

<details>
<summary>Bug fixes</summary>

#### Changelog
<ul>
<li>
<details>
<summary>Refresh manifest versions on version bumps (<a href="https://github.com/deltabox-studio/toolchain/commit/1f9b265fb00504a661c6e25acabc72e7f0ed00a5">#1f9b265</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Changelog version bumps update package.json files without running sync, leaving .dbx/toolchain/manifest.json versions stale. Refresh every workspace manifest after the bump and stage the manifests in the generated changelog workflow's version commit. Update the current manifests to the bumped toolchain versions.

</details>
</li>
</ul>

</details>

## 3.0.0-beta.14 (December 2026)

<details>
<summary><strong>BREAKING CHANGES</strong></summary>

#### Shared
<ul>
<li>
<details>
<summary>Split the shared barrel into subpaths (<a href="https://github.com/deltabox-studio/toolchain/commit/eaa870d70d99ab228a460db3d532301d73eda723">#eaa870d</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Remove the monolithic shared index entrypoint and emit one subpath per area (changelog, cli, config, defaults, fs, node, tooling, types, utils). The published package exposes the same narrow subpaths, and @deltabox/toolchain/shared is removed.
- Update every workspace import to the owning subpath, replace duplicated deepMerge/capitalize/global-path helpers with the shared implementations, and let the VS Code extension bundle only shared/utils instead of pulling in the config schema and Zod. Update the v2-v3 migration guide and API docs.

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
<summary>Add a single Show version command (<a href="https://github.com/deltabox-studio/toolchain/commit/fb7537603470942c402eb9a1424173e10a40f68b">#fb75376</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Replace the separate CLI version and VS Code extension version commands/actions with one Show version action that runs dbx version, which reports both versions.

</details>
</li>
</ul>

</details>

<details>
<summary>Bug fixes</summary>

#### Vscode
<ul>
<li>
<details>
<summary>Keep toolchain toggles out of the terminal (<a href="https://github.com/deltabox-studio/toolchain/commit/7cd7a19c38b5107e1f619114aa674873cb04c458">#7cd7a19</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Enable/disable, show state and auto-sync toggles now run with terminal:false, matching the non-terminal action defaults instead of opening the reusable terminal. Add regression coverage for the command registrations and the scope toggle helper.

</details>
</li>
</ul>
<ul>
<li>
<details>
<summary>Let the newly enabled extension win reconciliation (<a href="https://github.com/deltabox-studio/toolchain/commit/62e814d37e72e11479193c6ee52e919426ac22be">#62e814d</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- When both the stable and dev toolchain settings were explicit, the stable extension always treated itself as the winner and immediately disabled the dev extension. Track which enabled setting changed most recently so the side the user just enabled wins, while the counterpart still clears its cache when it observes the resulting disable.

</details>
</li>
</ul>
<ul>
<li>
<details>
<summary>Run root actions in the active project (<a href="https://github.com/deltabox-studio/toolchain/commit/fa4843e4fdb1c9892239b803b734fbd07855ce1b">#fa4843e</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Use the workspace folder containing the active editor (or the last active/open document) as the primary root instead of the first folder in a multi-root workspace. Descend into a checkout when a folder is only a parent, remember the active file, and route root-level commands, sync, providers, templates, MCP/Vite, enable-state checks, and format/lint through the resolved project root.

</details>
</li>
</ul>

</details>

<details>
<summary>Refactors</summary>

#### Vscode
<ul>
<li>
<details>
<summary>Type manifest context and action output (<a href="https://github.com/deltabox-studio/toolchain/commit/f5344e00aa86c6d1c2655f849795e718e5994f5b">#f5344e0</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Rework the typed manifest builder/context metadata, move shared shorthand/path helpers, and add configurable action terminal routing with post-success result notifications. Keep deepMerge local to the extension so zod is not pulled into the bundled extension.

</details>
</li>
</ul>

</details>

## 3.0.0-beta.13 (December 2026)

<details>
<summary>New features</summary>

#### Vscode
<ul>
<li>
<details>
<summary>Add general CLI info actions (<a href="https://github.com/deltabox-studio/toolchain/commit/f8931aed1b2e6af886375a92779af8a1d0d0a2e0">#f8931ae</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Add Show CLI help message (dbx -H), Show CLI version (dbx --version) and Show VS Code Extension version (dbx version --json) to the command palette and the Actions view's General group.

</details>
</li>
</ul>
<ul>
<li>
<details>
<summary>Run manual actions in a reusable terminal (<a href="https://github.com/deltabox-studio/toolchain/commit/3cfc2f6e99cafd6979817cf5b9a51629f00dc67f">#3cfc2f6</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Run manual CLI actions in a reusable deltabox toolchain terminal so the resolved command (including prompt-derived flags) and its output are visible immediately, while preserving exit codes and the action notification's cancellation. Keep background auto-sync and internal graph refreshes on the quiet output-channel path.

</details>
</li>
</ul>
<ul>
<li>
<details>
<summary>Show the detected package manager in the Home status (<a href="https://github.com/deltabox-studio/toolchain/commit/e3edd837b0921f022288651ba995f1b83a9aca60">#e3edd83</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Use the project graph value when present and fall back to the root package.json packageManager field or lockfiles, so the Ready card still shows the detected manager when the graph is missing or stale. Keep the value visible with a non-wrapping status meta.

</details>
</li>
</ul>
<ul>
<li>
<details>
<summary>Show cancellable notifications for actions (<a href="https://github.com/deltabox-studio/toolchain/commit/2d7540331688d0caccc456a68e30dd5687d11b6b">#2d75403</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Show a cancellable notification with the action name, description and resolved prompt values while an Actions tree/palette action runs. Cancel aborts the CLI child, stops follow-up commands, suppresses the cancellation failure, and only one action runs at a time. Add deltabox.toolchain.showActionNotifications (default true).

</details>
</li>
</ul>

</details>

<details>
<summary>Bug fixes</summary>

#### Vscode
<ul>
<li>
<details>
<summary>Hide spawned console windows (<a href="https://github.com/deltabox-studio/toolchain/commit/72c218926cc2aa15ee1ea5f6ad1916c1565827c4">#72c2189</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- The dev-manifest beforeSync hook shells out to yarn while the extension host runs the CLI. With inherited stdio and no windowsHide, Windows could create a console window for that helper, which looked like a random terminal popping up when the Dev extension manifest message appeared. Hide both the helper's and every spawned CLI child's console window.

</details>
</li>
</ul>
<ul>
<li>
<details>
<summary>Render the project menu as a portal (<a href="https://github.com/deltabox-studio/toolchain/commit/c5bed8c289266d4c59bdecb973e37878f4250fba">#c5bed8c</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- The project card has overflow hidden (and the collapsed list clips too), so the per-card menu was cut off at the card boundary. Use one fixed-position menu attached to the document body, placed from the trigger button and flipped above when it would overflow the viewport.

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
<summary>Reformat existing changelogs (<a href="https://github.com/deltabox-studio/toolchain/commit/774df20122d105534ce09f6de7d0e90d180a08ae">#774df20</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Apply the commit-item details format to every existing CHANGELOG.md with the new --format-only formatter.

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
<summary>Polish the home lists and active-project switching (<a href="https://github.com/deltabox-studio/toolchain/commit/fda685a">#fda685a</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Split the Show more/Show less overlay into a non-interactive 100px gradient and a separate full-width label whose height +20px drives the expanded inset. Give quick actions a 170px minimum width and project cards 230px, fade the project list on active-project changes, and rename the auto-sync menu to Toggle auto-sync.

</details>
</li>
</ul>
<ul>
<li>
<details>
<summary>Add configurable home quick actions (<a href="https://github.com/deltabox-studio/toolchain/commit/fbbd3a4">#fbbd3a4</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Add the quickActions setting and Home model, resolved/mapped command ids, measured Show more/Show less masks, the ㏈x managed-file badge, and native loading for the async tree providers. Include the rebuilt extension manifests and typed command/action helpers.

</details>
</li>
</ul>
<ul>
<li>
<details>
<summary>Add version tracking and rework the Home dashboard (<a href="https://github.com/deltabox-studio/toolchain/commit/b2be12e">#b2be12e</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Extract the Home webview into HTML/CSS modules with a responsive action/project grid (170px minimum), async tree loading, the new action palette and footer links. Track the dbx and extension versions in the extension, project manifests and dbx version. Shorten the managed-file Explorer badge to d (VS Code rejects three-letter badges) and refresh the contributed decoration color.

</details>
</li>
</ul>
<ul>
<li>
<details>
<summary>Refine Home actions and active project ordering (<a href="https://github.com/deltabox-studio/toolchain/commit/a3fecb3">#a3fecb3</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Align the toolchain toggle with Auto-sync and color it by state, use a 300px first breakpoint with auto-fit grids, clip quick actions and the project list with expandable gradients, and move the active project to the front while preserving the original order.

</details>
</li>
</ul>
<ul>
<li>
<details>
<summary>Add a fourth Home breakpoint (<a href="https://github.com/deltabox-studio/toolchain/commit/8907663">#8907663</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Use a four-entry pixel tuple ([270, 450, 854, 1000]) validated by the settings schema, and switch the button/card grids to four columns above 1000px.

</details>
</li>
</ul>
<ul>
<li>
<details>
<summary>Auto-detect the Home horizontal layout (<a href="https://github.com/deltabox-studio/toolchain/commit/6e7b200">#6e7b200</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Make style.horizontal tri-state (auto/true/false). Auto uses the Home view's width, orientation and the last breakpoint, while numeric pixel breakpoints remove the string parsing. Document the new mode and persist the dev extension's disabled workspace default.

</details>
</li>
</ul>
<ul>
<li>
<details>
<summary>Coordinate extensions and add responsive Home dashboard (<a href="https://github.com/deltabox-studio/toolchain/commit/08dfc3e">#08dfc3e</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Keep the stable and dev extensions mutually exclusive, default the dev extension to disabled, restore the counterpart state from the extension cache, and add the Home enable/disable toggle with config precedence.
- Add the active-project card footer, a clipped project list with a Show more gradient, a full-width More actions button, configurable Home breakpoints, an Appearance section and a horizontal Home layout.

</details>
</li>
</ul>
<ul>
<li>
<details>
<summary>Generate the extension from a typed manifest (<a href="https://github.com/deltabox-studio/toolchain/commit/2afd3a3">#2afd3a3</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Register every command/config/view in the manifest and write package.json from it. Move shared extension types under src/types, add the generated dev shell and scope its manifest/build through MANIFEST_EXT_*.
- Also make project discovery tolerate child folders without a package.json and a missing generated project graph.

</details>
</li>
</ul>

#### Release
<ul>
<li>
<details>
<summary>Map prerelease versions for Marketplace packaging (<a href="https://github.com/deltabox-studio/toolchain/commit/08b0d2a">#08b0d2a</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Derive a valid Marketplace version (X.Y.(Z*1000+N+1)) for X.Y.Z-beta.N and package/publish with an explicit output name. The VSIX script only mutates package.json.version temporarily and restores it in finally.
- Update the GitHub and Azure release workflows to use the shared version resolver instead of stripping the prerelease inline.

</details>
</li>
</ul>

#### Cli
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

#### Vscode
<ul>
<li>
<details>
<summary>Keep unchanged watcher sets across syncs (<a href="https://github.com/deltabox-studio/toolchain/commit/bd87467">#bd87467</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Rebuilding identical VS Code file watchers after every sync can replay events for the watched inputs and re-trigger auto-sync. Track the planned targets and leave the existing watchers in place when the input set has not changed; recreate them when it has, or after auto-sync was disabled.

</details>
</li>
</ul>
<ul>
<li>
<details>
<summary>Fade only the switching project cards (<a href="https://github.com/deltabox-studio/toolchain/commit/0afe865">#0afe865</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Keep the overflow masks mounted across model updates instead of hiding them before the next layout pass, and only rebuild the quick actions when their list actually changes. The active-project animation now targets just the previous and next cards, not the whole project grid.

</details>
</li>
</ul>
<ul>
<li>
<details>
<summary>Label the dev status item dbx-dev (<a href="https://github.com/deltabox-studio/toolchain/commit/88eb20e">#88eb20e</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- The stable and dev extensions run side by side, so both status items read dbx and were impossible to tell apart. Derive the label from the extension scope (dbx-dev for the dev build) for every scheduler state.

</details>
</li>
</ul>
<ul>
<li>
<details>
<summary>Reduce the show-more mask height (<a href="https://github.com/deltabox-studio/toolchain/commit/7935bc9">#7935bc9</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- The measured inset used the full 100px gradient, leaving too much empty space above Show less. Use a 48px mask so the reserved padding matches the compact fade.

</details>
</li>
</ul>
<ul>
<li>
<details>
<summary>Use the empty state until tree data is ready (<a href="https://github.com/deltabox-studio/toolchain/commit/40c8590">#40c8590</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Drop the artificial loading row/delay. Tree providers return their empty state while the first load runs, fire a change event when data arrives, and then return the data synchronously. This removes the empty -> blank -> data sequence and the welcome-state flash caused by the loading placeholder.

</details>
</li>
</ul>
<ul>
<li>
<details>
<summary>Render an explicit loading row in tree views (<a href="https://github.com/deltabox-studio/toolchain/commit/f379f69">#f379f69</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Return a spinner TreeItem for the first render of every tree view, then repaint with the real data. This prevents the empty welcome state from flashing before the native loading indicator and makes the loading state visible even when providers or templates were prefetched.

</details>
</li>
</ul>
<ul>
<li>
<details>
<summary>Show loading state in every tree view (<a href="https://github.com/deltabox-studio/toolchain/commit/e70a7c6">#e70a7c6</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Delay the first getChildren render for Projects, Managed Files, Actions, Providers, Templates and Registries so VS Code paints its native loading state even when the data was prefetched. Keep provider/template prefetching for Home/context keys and rebuild the dev extension.

</details>
</li>
</ul>
<ul>
<li>
<details>
<summary>Keep the extension view closed on editor changes (<a href="https://github.com/deltabox-studio/toolchain/commit/7772ddb">#7772ddb</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Only reveal the active project while the Projects view is visible, so clicking an Explorer file no longer opens the extension view container. Re-reveal the active editor's project when the view becomes visible, and cover hidden/visible/reset/non-file cases.

</details>
</li>
</ul>

#### Cli
<ul>
<li>
<details>
<summary>Distinguish config from the default enabled state (<a href="https://github.com/deltabox-studio/toolchain/commit/e78417f">#e78417f</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- The extension treated the CLI's default enabled result as a project config value, so VS Code setting toggles never took effect and the Home toggle was always considered config-controlled. Include the source in enabled --json and ignore the default in the extension state.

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

#### Vscode
<ul>
<li>
<details>
<summary>Pluralize the object utils module (<a href="https://github.com/deltabox-studio/toolchain/commit/f379c25">#f379c25</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Rename src/utils/object.ts to objects.ts and update its only importer.

</details>
</li>
</ul>
<ul>
<li>
<details>
<summary>Split the extension entry into focused modules (<a href="https://github.com/deltabox-studio/toolchain/commit/2a02382">#2a02382</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Move every top-level src/*.ts into cli/, config/, core/, views/, runtime/, utils/ and features/, keeping the files whole apart from the extension entry. extension.ts now only creates the services, views and commands, registers the listeners and starts the session.
- Extract the activate() helpers into small factories: the CLI runner and failure reporter, enabled state/toggle and global settings mirroring, status bar, context keys, refresher, navigation, sync service, MCP/Vite flows, template info, the Home action dispatcher and the command registration table.
- Update the unit tests and vi.mock() paths for the new layout.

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
<summary>Documentation</summary>

<ul>
<li>
<details>
<summary>Refresh v3 formatting and VS Code guidance (<a href="https://github.com/deltabox-studio/toolchain/commit/64b1456">#64b1456</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Document every configured formatter/linter config, managed-config snapshots, Vite+ Oxc ownership, missing dependency failures, versioning skip, the ㏈x badge, configurable Home quick actions and native tree loading. Regenerate the LLM docs artifact.

</details>
</li>
</ul>
<ul>
<li>
<details>
<summary>Document space-separated CLI commands (<a href="https://github.com/deltabox-studio/toolchain/commit/a811378">#a811378</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Update the CLI guide, generated reference, provider/template/MCP examples, READMEs and the v2 to v3 migration guide. Colon forms are documented as hidden compatibility aliases.

</details>
</li>
</ul>

</details>

<details>
<summary>Chores</summary>

- Fix misspelled dbx ([#c42189d](https://github.com/deltabox-studio/toolchain/commit/c42189d) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.11 (November 2026)

<details>
<summary>Chores</summary>

- Update domain `toolchain.deltabox.studio` to `toolchain.dbx.studio` ([#966f975](https://github.com/deltabox-studio/toolchain/commit/966f975) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.10 (November 2026)

<details>
<summary>New features</summary>

#### Vscode
<ul>
<li>
<details>
<summary>Expose the official skill installer in the palette (<a href="https://github.com/deltabox-studio/toolchain/commit/780e732">#780e732</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Contribute deltabox.toolchain.installSkills to the Command Palette alongside the MCP installer. The title uses plain ellipses to match the formatter rule.

</details>
</li>
</ul>

#### Mcp
<ul>
<li>
<details>
<summary>Add the official dbx skill installer (<a href="https://github.com/deltabox-studio/toolchain/commit/359e166">#359e166</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Introduce the official docs skill, which tells agents to read https://toolchain.dbx.studio/llms.txt before answering or editing. The mcp package gains checkSkill/installSkill/installOfficialSkill (idempotent, forceable), a 'dbx skills --official' command with provider/scope/dir options, and a skills sync task driven by the new toolchain.mcp.skills section (opt-in by presence). The VS Code extension exposes an 'Install official skill' prompt action and Home quick action. Config types, schema, generated reference and docs are updated.

</details>
</li>
</ul>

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
<ul>
<li>
<details>
<summary>Sanitize registry paths for display (<a href="https://github.com/deltabox-studio/toolchain/commit/a1e8d56">#a1e8d56</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Render registry paths relative to the workspace (and without control characters) in the tree, picker and confirmation prompts, and cover the shared helper plus registry tree with tests.

</details>
</li>
</ul>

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
<ul>
<li>
<details>
<summary>Scope auto-sync watchers to their workspace root (<a href="https://github.com/deltabox-studio/toolchain/commit/6604b23">#6604b23</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- String globs match across every workspace folder, and any watcher event synced every root. Scope each resolved input to its owning root (watching a concrete nested file from its own directory so the watcher stays non-recursive), drop absolute/ancestor globs, and sync only the root whose input changed. The CLI also rejects unsafe user globs.

</details>
</li>
</ul>
<ul>
<li>
<details>
<summary>Sync configless projects from Sync all (<a href="https://github.com/deltabox-studio/toolchain/commit/d9c185e">#d9c185e</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- keep the CLI recursive pass for projects with their own config
- sync projects that only inherit the root config individually
- refresh the project graph first so newly discovered projects are included

</details>
</li>
</ul>

</details>

<details>
<summary>Refactors</summary>

#### Vscode
<ul>
<li>
<details>
<summary>Extract sync, generate, migrate and reset commands (<a href="https://github.com/deltabox-studio/toolchain/commit/b2b146d">#b2b146d</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Move the sync/check, config generation, migrate and reset handlers out of extension.ts into commands modules. Expand CommandDeps with the shared run/refresh helpers and add a focused syncAll/syncSelected test.

</details>
</li>
</ul>

</details>

<details>
<summary>Documentation</summary>

<ul>
<li>
<details>
<summary>Document watcher scoping and project identity inheritance (<a href="https://github.com/deltabox-studio/toolchain/commit/074bfcd">#074bfcd</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Update the VS Code auto-sync section and the project guide to match the implementation: watchers are root-scoped and sync only the changed root; project name/scope/description/type are never inherited. Regenerate llms-full.txt.

</details>
</li>
</ul>

#### Vscode
<ul>
<li>
<details>
<summary>Expand the extension guide and README (<a href="https://github.com/deltabox-studio/toolchain/commit/942aa55">#942aa55</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Restore the updated provider/template sections, settings and auto-sync documentation in both the guide and the extension README.

</details>
</li>
</ul>

</details>

## 2.4.0 (November 2026)

<details>
<summary>New features</summary>

#### Vscode
<ul>
<li>
<details>
<summary>Add tooling actions and config generation (<a href="https://github.com/deltabox-studio/toolchain/commit/31da418">#31da418</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Add the format import-group setting, migrate/global Home actions, and config generation prompts (TS/JS, graph-only) that also work from the Command Palette.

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

## 2.3.2 (November 2026)

<details>
<summary>Bug fixes</summary>

#### Vscode
<ul>
<li>
<details>
<summary>Load the tsdown base config from source (<a href="https://github.com/deltabox-studio/toolchain/commit/0537c62">#0537c62</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- The VS Code integration job builds the extension after only \yarn install\, so the private \@deltabox/toolchain-tsdown\ dist does not exist and unrun failed to load the config. Import baseTsdownConfig\ from the workspace source instead (as the root tsdown config already does).

</details>
</li>
</ul>

</details>

## 2.3.1 (November 2026)

<details>
<summary>Bug fixes</summary>

#### Vscode
<ul>
<li>
<details>
<summary>Validate webview messages and use a secure nonce (<a href="https://github.com/deltabox-studio/toolchain/commit/94bed68">#94bed68</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- The Home webview handler trusted the incoming shape and acted on arbitrary project paths, and the CSP nonce came from Math.random. Validate every message, only act on projects the dashboard listed, and generate the nonce from crypto.randomBytes.

</details>
</li>
</ul>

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
