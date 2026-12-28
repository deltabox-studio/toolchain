# Changelog

## 3.5.0 (December 2026)

<!-- release:start -->

<details>
<summary>New features</summary>

#### Ci
- Add an `afterCheckout` slot to workflow `steps` that runs right after checkout ([#f865edb](https://github.com/deltabox-studio/toolchain/commit/f865edb) by [T0chi](https://github.com/T0chi))

</details>

<!-- release:end -->


## 3.4.8 (December 2026)

<details>
<summary>Bug fixes</summary>

#### Ci
- Check and publish npm packages one by one, skipping only when all are published ([#3e2f66f](https://github.com/deltabox-studio/toolchain/commit/3e2f66f) by [T0chi](https://github.com/T0chi))

</details>

## 3.4.5 (December 2026)

<details>
<summary>Bug fixes</summary>

#### Ci
- Publish already-versioned `dev` merges instead of opening an empty release PR ([#1de2e0c](https://github.com/deltabox-studio/toolchain/commit/1de2e0c) by [T0chi](https://github.com/T0chi))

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
<summary>Bug fixes</summary>

#### Changelog
- Make generated action versions configurable ([#7cceee5](https://github.com/deltabox-studio/toolchain/commit/7cceee5) by [T0chi](https://github.com/T0chi))

</details>

## 3.1.9 (December 2026)

<details>
<summary>Bug fixes</summary>

#### Changelog
- Reformat existing changelog entries ([#f76f37b](https://github.com/deltabox-studio/toolchain/commit/f76f37b) by [T0chi](https://github.com/T0chi))
- Preserve existing groups when commits are unavailable ([#f0fba3e](https://github.com/deltabox-studio/toolchain/commit/f0fba3e) by [T0chi](https://github.com/T0chi))

</details>

## 3.1.8 (December 2026)

<details>
<summary>Bug fixes</summary>

#### Changelog
- Separate collapsed commits from following markdown ([#c55f1aa](https://github.com/deltabox-studio/toolchain/commit/c55f1aa) by [T0chi](https://github.com/T0chi))

</details>

## 3.1.7 (December 2026)

<details>
<summary>Bug fixes</summary>

#### Changelog
- Stage only existing toolchain manifests ([#6a06e60](https://github.com/deltabox-studio/toolchain/commit/6a06e60) by [T0chi](https://github.com/T0chi))

</details>

## 3.1.6 (December 2026)

<details>
<summary>Chores</summary>

#### Release
- Unify workspace versions at `3.1.5` ([#31170de](https://github.com/deltabox-studio/toolchain/commit/31170de) by [T0chi](https://github.com/T0chi))

</details>

## 3.1.2 (December 2026)

<details>
<summary>Bug fixes</summary>

#### Changelog
- Link `[bot]` authors to their app page ([#f797221](https://github.com/deltabox-studio/toolchain/commit/f797221) by [T0chi](https://github.com/T0chi))
- Separate merged release-note group bodies ([#5c72143](https://github.com/deltabox-studio/toolchain/commit/5c72143) by [T0chi](https://github.com/T0chi))

</details>

## 3.1.1 (December 2026)

<details>
<summary>Bug fixes</summary>

#### Changelog
- Keep collapsed commits inside their `details` section ([#db44681](https://github.com/deltabox-studio/toolchain/commit/db44681) by [T0chi](https://github.com/T0chi))

</details>

## 3.1.0 (December 2026)

<details>
<summary>New features</summary>

#### Changelog
- Fail the security workflow on `critical` alerts ([#2e2778b](https://github.com/deltabox-studio/toolchain/commit/2e2778b) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Bug fixes</summary>

#### Changelog
- Guard `CHANGELOG.*.md` staging ([#f6a03e3](https://github.com/deltabox-studio/toolchain/commit/f6a03e3) by [T0chi](https://github.com/T0chi))
- Correct nested `git` paths, scoped releases and `CHANGELOG.md` recovery ([#423b873](https://github.com/deltabox-studio/toolchain/commit/423b873) by [T0chi](https://github.com/T0chi))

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

## 3.0.0-beta.18 (December 2026)

<details>
<summary>Bug fixes</summary>

#### Changelog
<ul>
<li>
<details>
<summary>Order release body groups by CC default order (<a href="https://github.com/deltabox-studio/toolchain/commit/423c762">#423c762</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Grouped release bodies merge sections in first-encounter order, so Breaking Changes and New features could appear in the middle. Sort the default Conventional-Commits titles with breaking first, then feat, fix and the remaining default groups; custom titles keep their encounter order.

</details>
</li>
</ul>

</details>

## 3.0.0-beta.17 (December 2026)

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

## 3.0.0-beta.16 (December 2026)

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

## 3.0.0-beta.15 (December 2026)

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
<summary>Bug fixes</summary>

#### Changelog
<ul>
<li>
<details>
<summary>Render nested summary links and markdown tables (<a href="https://github.com/deltabox-studio/toolchain/commit/7cbfb22">#7cbfb22</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Markdown is not parsed inside &lt;summary&gt;, so convert balanced-bracket links such as [dependabot[bot]](...) to HTML instead of leaving them literal. Preserve Markdown table rows in commit descriptions rather than flattening them into one bullet, and rebuild already-flattened tables from the original commit body during --format-only.

</details>
</li>
</ul>

</details>

## 3.0.0-beta.14 (December 2026)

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

## 3.0.0-beta.13 (December 2026)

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

</details>

<details>
<summary>Tests</summary>

#### Changelog
<ul>
<li>
<details>
<summary>Cover match-everything skip errors (<a href="https://github.com/deltabox-studio/toolchain/commit/1a9a0aa">#1a9a0aa</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- Assert that a versioning.skip rule which matches every candidate throws the clear 'matches every candidate' error instead of silently leaving the release skipped.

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

## 3.0.0-beta.12 (November 2026)

<details>
<summary>Chores</summary>

- Update domain `toolchain.deltabox.studio` to `toolchain.dbx.studio` ([#966f975](https://github.com/deltabox-studio/toolchain/commit/966f975) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.11 (November 2026)

<details>
<summary>Bug fixes</summary>

#### Changelog
<ul>
<li>
<details>
<summary>Escape html-like tags so the docs build succeeds (<a href="https://github.com/deltabox-studio/toolchain/commit/b63280c">#b63280c</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- VitePress compiles Markdown as Vue SFCs, so a raw '&lt;Group&gt;' placeholder from a commit body was parsed as an unclosed element and failed apps/docs. Escape tag-like sequences in generated commit subjects and bodies (and while reformatting bullets), while leaving inline code spans, autolinks and comparisons untouched. Also escape the existing beta.19 entry in both changelogs.

</details>
</li>
</ul>

</details>

## 3.0.0-beta.10 (November 2026)

<details>
<summary>Bug fixes</summary>

#### Changelog
<ul>
<li>
<details>
<summary>Keep grouped details when merging release footers (<a href="https://github.com/deltabox-studio/toolchain/commit/fef497e">#fef497e</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- mergeBodies emitted the plain-text preamble before the details groups. When an older grouped entry carried a '### Package changes' footer, keepFirstPackageChanges stopped at the following details block and truncated the whole release body down to the footer. Split the footer out of the preamble and append it after the merged groups so it stays last.

</details>
</li>
</ul>

</details>

## 3.0.0-beta.9 (November 2026)

<details>
<summary>New features</summary>

#### Release
- Mark prerelease versions as GitHub prereleases ([#dd1c62f](https://github.com/deltabox-studio/toolchain/commit/dd1c62f) by [T0chi](https://github.com/T0chi))

#### Changelog
- Document bump rules and harden versioning providers ([#5ae5e02](https://github.com/deltabox-studio/toolchain/commit/5ae5e02) by [T0chi](https://github.com/T0chi))
- Group release bodies since the last published release ([#93b8762](https://github.com/deltabox-studio/toolchain/commit/93b8762) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.8 (November 2026)

<details>
<summary>Chores</summary>

- Cleanup references ([#a0027cd](https://github.com/deltabox-studio/toolchain/commit/a0027cd) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.7 (November 2026)

<details>
<summary>New features</summary>

- Align hooks and monorepo guidance with Vite+ ([#0aadd01](https://github.com/deltabox-studio/toolchain/commit/0aadd01) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.6 (November 2026)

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
<summary>Bug fixes</summary>

#### Changelog
- Build release bodies from markers and rename flags ([#825985d](https://github.com/deltabox-studio/toolchain/commit/825985d) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Refactors</summary>

- Normalize default JSDoc annotations ([#04f47e8](https://github.com/deltabox-studio/toolchain/commit/04f47e8) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Styles</summary>

- Replace unicode ellipses with three dots ([#2d7c130](https://github.com/deltabox-studio/toolchain/commit/2d7c130) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.5 (November 2026)

<details>
<summary>Bug fixes</summary>

#### Changelog
- Roll prereleases over to their stable core ([#c27bbb5](https://github.com/deltabox-studio/toolchain/commit/c27bbb5) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.4 (November 2026)

<details>
<summary>Chores</summary>

- Make the workspace packages private ([#3b3c7d6](https://github.com/deltabox-studio/toolchain/commit/3b3c7d6) by [T0chi](https://github.com/T0chi))

</details>

## 3.0.0-beta.3 (November 2026)

<details>
<summary>Chores</summary>

#### Ci
- Bump setup-vp to v1.22.0 ([#9c32cae](https://github.com/deltabox-studio/toolchain/commit/9c32cae) by [T0chi](https://github.com/T0chi))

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
- Group package changes and batch ref reads ([#1a5e8a9](https://github.com/deltabox-studio/toolchain/commit/1a5e8a9) by [T0chi](https://github.com/T0chi))
- Add collapsible `details` rendering ([#f7d1c6a](https://github.com/deltabox-studio/toolchain/commit/f7d1c6a) by [T0chi](https://github.com/T0chi))
- Make releases idempotent and prerelease-aware ([#610138b](https://github.com/deltabox-studio/toolchain/commit/610138b) by [T0chi](https://github.com/T0chi))
- Use `setup-vp` for GitLab and Azure CI ([#268b08b](https://github.com/deltabox-studio/toolchain/commit/268b08b) by [T0chi](https://github.com/T0chi))
- Generate Vite+ CI with `voidzero-dev/setup-vp` ([#6dbf702](https://github.com/deltabox-studio/toolchain/commit/6dbf702) by [T0chi](https://github.com/T0chi))

#### Cli
- Finish spinners and conservative scaffold ranges ([#85ea426](https://github.com/deltabox-studio/toolchain/commit/85ea426) by [T0chi](https://github.com/T0chi))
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

#### Ci
- Add Dependabot security updates ([#467e3eb](https://github.com/deltabox-studio/toolchain/commit/467e3eb) by [T0chi](https://github.com/T0chi))

#### Changelog
- Add `minCommits` and nested `See more...` descriptions ([#9fa603b](https://github.com/deltabox-studio/toolchain/commit/9fa603b) by [T0chi](https://github.com/T0chi))
- Batch GitHub metadata lookups ([#9e90e38](https://github.com/deltabox-studio/toolchain/commit/9e90e38) by [T0chi](https://github.com/T0chi))
- Fix details formatting and add release mode ([#5fa519f](https://github.com/deltabox-studio/toolchain/commit/5fa519f) by [T0chi](https://github.com/T0chi))
- Apply details after formatting and add body collapsibles ([#83dd7da](https://github.com/deltabox-studio/toolchain/commit/83dd7da) by [T0chi](https://github.com/T0chi))
- Add scoped versioning options and changelog `intro`/`outro` ([#09cf5d9](https://github.com/deltabox-studio/toolchain/commit/09cf5d9) by [T0chi](https://github.com/T0chi))
- Add opt-in `ci.dependabot` version updates ([#18670f7](https://github.com/deltabox-studio/toolchain/commit/18670f7) by [T0chi](https://github.com/T0chi))

#### Cli
- Add changelog intro/outro flags and respect `enabled` ([#7d74c71](https://github.com/deltabox-studio/toolchain/commit/7d74c71) by [T0chi](https://github.com/T0chi))

#### Config
- Add `enabled` and `regenerate` controls ([#7f5444a](https://github.com/deltabox-studio/toolchain/commit/7f5444a) by [T0chi](https://github.com/T0chi))

#### Core
- Wire `@deltabox/toolchain-docker` into the umbrella ([#5322f8b](https://github.com/deltabox-studio/toolchain/commit/5322f8b) by [T0chi](https://github.com/T0chi))

#### Biome,changelog
- Make the packages publishable and run on vite-plus ([#23c3f41](https://github.com/deltabox-studio/toolchain/commit/23c3f41) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Bug fixes</summary>

#### Changelog
- Yield between phases so the spinner animates ([#3a82b92](https://github.com/deltabox-studio/toolchain/commit/3a82b92) by [T0chi](https://github.com/T0chi))
- Reformat existing entries with an empty all range ([#c36f3b2](https://github.com/deltabox-studio/toolchain/commit/c36f3b2) by [T0chi](https://github.com/T0chi))
- Preserve reformatted entries and release output ([#5f364e0](https://github.com/deltabox-studio/toolchain/commit/5f364e0) by [T0chi](https://github.com/T0chi))
- Dedupe Azure setup steps in vendor pipelines ([#4752c89](https://github.com/deltabox-studio/toolchain/commit/4752c89) by [T0chi](https://github.com/T0chi))
- Keep commit groups and package footers when reformatting ([#3bea7ab](https://github.com/deltabox-studio/toolchain/commit/3bea7ab) by [T0chi](https://github.com/T0chi))
- Keep manual runs, bullets and release markers intact ([#8af8fc7](https://github.com/deltabox-studio/toolchain/commit/8af8fc7) by [T0chi](https://github.com/T0chi))
- Retry `gh` API calls before falling back ([#def8ce6](https://github.com/deltabox-studio/toolchain/commit/def8ce6) by [T0chi](https://github.com/T0chi))
- Stop retrying `gh` after a timeout ([#d7f5f0c](https://github.com/deltabox-studio/toolchain/commit/d7f5f0c) by [T0chi](https://github.com/T0chi))
- Make release runs idempotent and catalog-aware ([#5bc74af](https://github.com/deltabox-studio/toolchain/commit/5bc74af) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Refactors</summary>

- Move public typings into src/types barrels ([#f727890](https://github.com/deltabox-studio/toolchain/commit/f727890) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Documentation</summary>

#### Changelog
- Apply details formatting to historical entries ([#0bfbd98](https://github.com/deltabox-studio/toolchain/commit/0bfbd98) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Tests</summary>

#### Changelog
- Keep `gh` lookups offline in test runs ([#06b59d9](https://github.com/deltabox-studio/toolchain/commit/06b59d9) by [T0chi](https://github.com/T0chi))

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

## 2.3.3 (November 2026)

<details>
<summary>Bug fixes</summary>

#### Ci
<ul>
<li>
<details>
<summary>Disable setup-node auto-cache so Corepack can enable Yarn (<a href="https://github.com/deltabox-studio/toolchain/commit/571f896">#571f896</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- actions/setup-node@v5 now auto-caches from the packageManager field and runs \yarn cache dir\ before the Enable Corepack step, so every job failed with the global Yarn 1.22.22 error. Set package-manager-cache: false on every setup-node step; Corepack still enables the pinned Yarn/pnpm before install.

</details>
</li>
</ul>

</details>

<details>
<summary>Chores</summary>

#### Ci
<ul>
<li>
<details>
<summary>Bump checkout and setup-node actions to v5 (<a href="https://github.com/deltabox-studio/toolchain/commit/485f29d">#485f29d</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- The runner warns that actions/checkout@v4 and actions/setup-node@v4 target Node 20 and are forced onto Node 24. Bump the generated workflows (and the dogfood config) to v5.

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

#### Changelog
<ul>
<li>
<details>
<summary>Keep hash links when git history is incomplete (<a href="https://github.com/deltabox-studio/toolchain/commit/182b68a">#182b68a</a> by <a href="https://github.com/T0chi">T0chi</a>)</summary>

- A shallow clone or no-git checkout cannot resolve every referenced commit, so valid hashes were left unlinked. Fall back to treating letter-containing refs as commits when history is incomplete, and mock the numeric-hash fixture so the tests do not depend on the checkout's history.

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

#### Changelog
- Dispatch workflows with their vendor CLI ([#eea38ae](https://github.com/deltabox-studio/toolchain/commit/eea38ae) by [T0chi](https://github.com/T0chi))

#### Config
- Accept complete GitHub, GitLab and Azure workflows ([#070a7f2](https://github.com/deltabox-studio/toolchain/commit/070a7f2) by [T0chi](https://github.com/T0chi))
- Type tool options and changelog callbacks ([#10bd933](https://github.com/deltabox-studio/toolchain/commit/10bd933) by [T0chi](https://github.com/T0chi))

</details>

<details>
<summary>Bug fixes</summary>

#### Changelog
- Fix workflow staging, `commitlint` and YAML escaping ([#1bb19ad](https://github.com/deltabox-studio/toolchain/commit/1bb19ad) by [T0chi](https://github.com/T0chi))
- Preserve formatting, links and workspace history ([#af5c5dc](https://github.com/deltabox-studio/toolchain/commit/af5c5dc) by [T0chi](https://github.com/T0chi))
- Restore the standalone bin and `--dry-run` handling ([#97ecef2](https://github.com/deltabox-studio/toolchain/commit/97ecef2) by [T0chi](https://github.com/T0chi))
- Preserve hand-corrected text in `--format-only` ([#2041e5f](https://github.com/deltabox-studio/toolchain/commit/2041e5f) by [T0chi](https://github.com/T0chi))
- Resolve hash links and preserve descriptions ([#7633d24](https://github.com/deltabox-studio/toolchain/commit/7633d24) by [T0chi](https://github.com/T0chi))
- Keep numeric hashes as commits and bold breaking markers ([#0521aee](https://github.com/deltabox-studio/toolchain/commit/0521aee) by [T0chi](https://github.com/T0chi))
- Unwrap descriptions and keep list items ([#0dc4bda](https://github.com/deltabox-studio/toolchain/commit/0dc4bda) by [T0chi](https://github.com/T0chi))

</details>
