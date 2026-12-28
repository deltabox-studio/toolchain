---
title: config-docs
outline: [2, 3, 4]
---

# config-docs

This page is generated from the toolchain config engine markdown generator.

## `toolchain`

<a id="option-enabled"></a>

### `enabled`

- **Type**: `ToolchainEnabledConfig`

Enable/disable the toolchain. The shorthand is workspace-scoped; the object form is reserved for APIs and the VS Code extension.

<a id="option-enabled-disabled"></a>

#### `disabled`

- **Type**: `boolean`
- **Default**: `false`

Disable the toolchain for this scope.

<a id="option-enabled-scope"></a>

#### `scope`

- **Required**
- **Type**: `'global' | 'workspace'`

The scope the value applies to. Config files and the Vite plugin may only use `workspace`; `global` is reserved for the CLI/programmatic API and the VS Code extension.

<a id="option-project"></a>

### `project`

- **Type**: `ToolchainProjectConfig`

Project metadata: canonical `package.json` fields and template tokens (inherited by workspaces).

<a id="option-project-type"></a>

#### `type`

- **Type**: `'monorepo-root' | 'monorepo-workspace' | 'project'`

The project kind (detected when omitted).

<a id="option-project-regenerate"></a>

#### `regenerate`

- **Type**: `boolean`

Regenerate this section's managed files during `dbx sync`. When false, existing files are left untouched and are neither written nor drift-checked.

<a id="option-project-name"></a>

#### `name`

- **Type**: `string`

The unscoped project name (written as `<scope>/<name>`).

<a id="option-project-scope"></a>

#### `scope`

- **Type**: `string`

The npm scope, eg. `@org`.

<a id="option-project-author"></a>

#### `author`

- **Type**: `string`

Package author (`package.json` `author`).

<a id="option-project-license"></a>

#### `license`

- **Type**: `string`

SPDX license id (`package.json` `license`).

<a id="option-project-homepage"></a>

#### `homepage`

- **Type**: `string`

Project homepage (`package.json` `homepage`).

<a id="option-project-repo"></a>

#### `repo`

- **Type**: `string`

Repository URL (`package.json` `repository`). For a workspace it also resolves to the workspace path (`repository.directory`).

<a id="option-project-nodeversion"></a>

#### `nodeVersion`

- **Type**: `string`

Node version for CI/templates, eg. `22` (not `package.json` `engines`).

<a id="option-project-packagemanager"></a>

#### `packageManager`

- **Type**: `string`
- **Default**: `"yarn"`

Package manager name, written as `<name>@<version>`.

<a id="option-project-packagemanagerversion"></a>

#### `packageManagerVersion`

- **Type**: `string`

Package manager version, eg. `4.17.1`.

<a id="option-project-description"></a>

#### `description`

- **Type**: `string`

One-line description (`package.json` `description`).

<a id="option-project-inherit"></a>

#### `inherit`

- **Type**: `boolean`
- **Default**: `true`

Inherit the parent project metadata. Set false to keep this project metadata independent of the root config (other sections still merge normally).

<a id="option-project-manageconfigless"></a>

#### `manageConfigless`

- **Type**: `boolean`
- **Default**: `false`

Manage projects that have no dbx.config.* of their own by inheriting the nearest ancestor config. Disabled by default so configless projects are never touched unless explicitly opted in.

<a id="option-ci"></a>

### `ci`

- **Type**: `boolean | ToolchainCiConfig`

GitHub Actions workflows to generate (CI, release, issues, changelog, sync).

<a id="option-ci-ci"></a>

#### `ci`

- **Type**: `CiWorkflowSetting`

The CI checks workflow (`ci.yml`), including command overrides.

<a id="option-ci-ci-provider"></a>

##### `provider`

- **Required**
- **Type**: `'github'`
- **Default**: `"github"`

Workflow vendor for a full `workflow` object.

<a id="option-ci-ci-workflow"></a>

##### `workflow`

- **Required**
- **Type**: `AzurePipelines`
- **See**: https://learn.microsoft.com/en-us/azure/devops/pipelines/yaml-schema/

The complete pipeline object.

<a id="option-ci-ci-filename"></a>

##### `filename`

- **Type**: `string`

Override the generated workflow file name (eg. `deploy.yml`).

<a id="option-ci-ci-dir"></a>

##### `dir`

- **Type**: `string`
- **Default**: `".github/workflows"`

Directory for the workflow file.

<a id="option-ci-ci-setup"></a>

##### `setup`

- **Type**: `boolean`
- **Default**: `false`

Inject the shared checkout/Node/Corepack/install steps into custom workflow jobs; built-in workflows already include them.

<a id="option-ci-ci-enabled"></a>

##### `enabled`

- **Type**: `boolean`

Enable/disable this workflow (default: enabled when present).

<a id="option-ci-ci-pushbranches"></a>

##### `pushBranches`

- **Type**: `Array<string>`

Replace `on.push.branches`.

<a id="option-ci-ci-pullrequestbranches"></a>

##### `pullRequestBranches`

- **Type**: `Array<string>`

Replace `on.pull_request.branches`.

<a id="option-ci-ci-triggers"></a>

##### `triggers`

- **Type**: `WorkflowTriggers`

Extra `on.*` workflow triggers.

<a id="option-ci-ci-triggers-push"></a>

###### `push`

- **Type**: `JsonObject`

Push trigger (`on.push`).

<a id="option-ci-ci-triggers-pull-request"></a>

###### `pull_request`

- **Type**: `JsonObject`

Pull-request trigger (`on.pull_request`).

<a id="option-ci-ci-triggers-pull-request-target"></a>

###### `pull_request_target`

- **Type**: `JsonObject`

Pull-request-target trigger (`on.pull_request_target`).

<a id="option-ci-ci-triggers-workflow-dispatch"></a>

###### `workflow_dispatch`

- **Type**: `JsonObject`

Manual trigger (`on.workflow_dispatch`).

<a id="option-ci-ci-triggers-workflow-call"></a>

###### `workflow_call`

- **Type**: `JsonObject`

Reusable workflow trigger (`on.workflow_call`).

<a id="option-ci-ci-triggers-workflow-run"></a>

###### `workflow_run`

- **Type**: `JsonObject`

Triggered by another workflow (`on.workflow_run`).

<a id="option-ci-ci-triggers-schedule"></a>

###### `schedule`

- **Type**: `Array<JsonObject>`

Scheduled trigger list (`on.schedule`).

<a id="option-ci-ci-triggers-release"></a>

###### `release`

- **Type**: `JsonObject`

Release trigger (`on.release`).

<a id="option-ci-ci-extra"></a>

##### `extra`

- **Type**: `WorkflowExtra`

Extra top-level workflow keys (`permissions`, `concurrency`, `env`, ...).

<a id="option-ci-ci-extra-permissions"></a>

###### `permissions`

- **Type**: `Record<string, string>`

Workflow permissions.

<a id="option-ci-ci-extra-concurrency"></a>

###### `concurrency`

- **Type**: `string | object`

Workflow concurrency.

<a id="option-ci-ci-extra-concurrency-group"></a>

###### `group`

- **Required**
- **Type**: `string`

Concurrency group.

<a id="option-ci-ci-extra-concurrency-cancel-in-progress"></a>

###### `cancel-in-progress`

- **Type**: `boolean | string`

Cancel in-progress runs (boolean or expression).

<a id="option-ci-ci-extra-env"></a>

###### `env`

- **Type**: `Record<string, string>`

Workflow environment variables.

<a id="option-ci-ci-extra-defaults"></a>

###### `defaults`

- **Type**: `object`

Default settings for `run` steps.

<a id="option-ci-ci-extra-defaults-run"></a>

###### `run`

- **Type**: `object`

<a id="option-ci-ci-extra-defaults-run-shell"></a>

###### `shell`

- **Type**: `string`

Default shell.

<a id="option-ci-ci-extra-defaults-run-working-directory"></a>

###### `working-directory`

- **Type**: `string`

Default working directory.

<a id="option-ci-ci-extra-name"></a>

###### `name`

- **Type**: `string`

Workflow name.

<a id="option-ci-ci-extra-run-name"></a>

###### `run-name`

- **Type**: `string`

Workflow run name.

<a id="option-ci-ci-extra-timeout-minutes"></a>

###### `timeout-minutes`

- **Type**: `number`

Job timeout in minutes.

<a id="option-ci-ci-extra-container"></a>

###### `container`

- **Type**: `JsonObject`

Container for the job.

<a id="option-ci-ci-extra-strategy"></a>

###### `strategy`

- **Type**: `JsonObject`

Build matrix / strategy.

<a id="option-ci-ci-steps"></a>

##### `steps`

- **Type**: `WorkflowStepsConfig | Array<WorkflowStepsConfig>`

Extra steps for a job (one group, or per-job groups).

<a id="option-ci-ci-steps-job"></a>

###### `job`

- **Type**: `string`

Target job id (defaults to the primary/first job).

<a id="option-ci-ci-steps-before"></a>

###### `before`

- **Type**: `Array<WorkflowStep>`

Steps inserted at the start of the job, before checkout.

<a id="option-ci-ci-steps-before-name"></a>

###### `name`

- **Type**: `string`

Step display name.

<a id="option-ci-ci-steps-before-id"></a>

###### `id`

- **Type**: `string`

Step id (for `steps.<id>` outputs).

<a id="option-ci-ci-steps-before-if"></a>

###### `if`

- **Type**: `string`

Conditional expression (`if:`).

<a id="option-ci-ci-steps-before-uses"></a>

###### `uses`

- **Type**: `string`

Action to run (`uses:`), eg. `actions/checkout@v4`.

<a id="option-ci-ci-steps-before-run"></a>

###### `run`

- **Type**: `string`

Shell command(s) to run (`run:`).

<a id="option-ci-ci-steps-before-shell"></a>

###### `shell`

- **Type**: `string`

Shell to run `run` in, eg. `bash`.

<a id="option-ci-ci-steps-before-working-directory"></a>

###### `working-directory`

- **Type**: `string`

Directory the step runs in.

<a id="option-ci-ci-steps-before-with"></a>

###### `with`

- **Type**: `Record<string, string | number | boolean>`

Inputs for a `uses` action.

<a id="option-ci-ci-steps-before-env"></a>

###### `env`

- **Type**: `Record<string, string>`

Environment variables for the step.

<a id="option-ci-ci-steps-aftercheckout"></a>

###### `afterCheckout`

- **Type**: `Array<WorkflowStep>`

Steps inserted right after the job's first `actions/checkout` step (at the start when the job has no checkout).

<a id="option-ci-ci-steps-after"></a>

###### `after`

- **Type**: `Array<WorkflowStep>`

Steps appended at the end.

<a id="option-ci-ci-jobs"></a>

##### `jobs`

- **Type**: `Record<string, WorkflowJob>`

Extra complete jobs merged in.

<a id="option-ci-ci-joboverrides"></a>

##### `jobOverrides`

- **Type**: `Record<string, WorkflowJobOverride>`

Partial job overrides keyed by existing job id (runner, timeout, env, permissions, strategy, ...).

<a id="option-ci-ci-tokens"></a>

##### `tokens`

- **Type**: `WorkflowTokens`

Per-workflow token overrides (`nodeVersion`, `packageManager`, ...).

<a id="option-ci-ci-tokens-name"></a>

###### `name`

- **Type**: `string`

Project name (`{{ name }}`).

<a id="option-ci-ci-tokens-scope"></a>

###### `scope`

- **Type**: `string`

Package scope (`{{ scope }}`).

<a id="option-ci-ci-tokens-author"></a>

###### `author`

- **Type**: `string`

Author (`{{ author }}`).

<a id="option-ci-ci-tokens-license"></a>

###### `license`

- **Type**: `string`

License (`{{ license }}`).

<a id="option-ci-ci-tokens-homepage"></a>

###### `homepage`

- **Type**: `string`

Homepage (`{{ homepage }}`).

<a id="option-ci-ci-tokens-repo"></a>

###### `repo`

- **Type**: `string`

Repository URL (`{{ repo }}`).

<a id="option-ci-ci-tokens-description"></a>

###### `description`

- **Type**: `string`

Description (`{{ description }}`).

<a id="option-ci-ci-tokens-nodeversion"></a>

###### `nodeVersion`

- **Type**: `string`

Node version (`{{ nodeVersion }}`).

<a id="option-ci-ci-tokens-packagemanager"></a>

###### `packageManager`

- **Type**: `string`

Package manager (`{{ packageManager }}`).

<a id="option-ci-ci-tokens-yarnversion"></a>

###### `yarnVersion`

- **Type**: `string`

Yarn version (`{{ yarnVersion }}`).

<a id="option-ci-ci-tokens-packagemanagerversion"></a>

###### `packageManagerVersion`

- **Type**: `string`

Package manager version (`{{ packageManagerVersion }}`).

<a id="option-ci-ci-tokens-mainbranch"></a>

###### `mainBranch`

- **Type**: `string`

Main branch (`{{ mainBranch }}`).

<a id="option-ci-ci-tokens-devbranch"></a>

###### `devBranch`

- **Type**: `string`

Dev branch (`{{ devBranch }}`).

<a id="option-ci-ci-tokens-viteplus"></a>

###### `vitePlus`

- **Type**: `boolean`

Use `voidzero-dev/setup-vp` for this workflow (default: detected from the project).

<a id="option-ci-ci-tokens-releaseprerelease"></a>

###### `releasePrerelease`

- **Type**: `boolean | 'auto'`

Whether a version with a prerelease suffix (eg. `3.0.0-beta.2`) should be marked as a GitHub prerelease (`{{ releasePrerelease }}`). `auto` detects the suffix, `true` always marks and `false` never marks.

<a id="option-ci-ci-tokens-setupvpversion"></a>

###### `setupVpVersion`

- **Type**: `string`

Exact `voidzero-dev/setup-vp` version or commit SHA to pin.

<a id="option-ci-ci-tokens-checkoutversion"></a>

###### `checkoutVersion`

- **Type**: `string`

Exact `actions/checkout` version to pin (default `v7`).

<a id="option-ci-ci-tokens-setupnodeversion"></a>

###### `setupNodeVersion`

- **Type**: `string`

Exact `actions/setup-node` version to pin (default `v7`).

<a id="option-ci-ci-tokens-setupbunversion"></a>

###### `setupBunVersion`

- **Type**: `string`

Exact `oven-sh/setup-bun` version to pin (default `v2`).

<a id="option-ci-ci-tokens-githubtokensecret"></a>

###### `githubTokenSecret`

- **Type**: `string`

GitHub Actions secret name used for checkout/push/release tokens (default `GITHUB_TOKEN`).

<a id="option-ci-ci-tokens-admintokensecret"></a>

###### `adminTokenSecret`

- **Type**: `string`

GitHub Actions secret name used for admin actions such as Dependabot security updates (default `DBX_GITHUB_TOKEN`).

<a id="option-ci-ci-commitlint"></a>

##### `commitlint`

- **Type**: `boolean`

Include the commitlint check in the `ci` workflow. Defaults to the `ci.changelog.commitlint` setting.

<a id="option-ci-ci-regenerate"></a>

##### `regenerate`

- **Type**: `boolean`
- **Default**: `true`

Regenerate this section's managed files during `dbx sync`. When false, existing files are left untouched and are neither written nor drift-checked.

<a id="option-ci-ci-build"></a>

##### `build`

- **Type**: `string | false`

Shorthand for `commands.build`: override the default build command, or set `false` to omit the Build step.

<a id="option-ci-ci-commands"></a>

##### `commands`

- **Type**: `CiCommandsOptions`

Built-in CI commands to swap or disable.

<a id="option-ci-ci-commands-build"></a>

###### `build`

- **Type**: `string | false`

Override `"<packageManager> build"` or set `false` to omit the Build step.

<a id="option-ci-ci-commands-sync"></a>

###### `sync`

- **Type**: `string | false`

Override `"dbx sync --check --recursive"` or set `false` to omit the sync-check step.

<a id="option-ci-ci-commands-commitlint"></a>

###### `commitlint`

- **Type**: `string | false`

Replace the generated commitlint run script or set `false` to omit the step (keeps the generated `if` condition).

<a id="option-ci-ci-commands-install"></a>

###### `install`

- **Type**: `string | false`

Replace the setup install command or set `false` to omit dependency installation.

<a id="option-ci-changelog"></a>

#### `changelog`

- **Type**: `ChangelogWorkflowSetting`

The changelog/version workflow (`changelog.yml`) plus the changelog pipeline config (versioning, VS Code settings, commitlint).

<a id="option-ci-changelog-provider"></a>

##### `provider`

- **Type**: `'github'`
- **Default**: `"github"`

Workflow vendor for a full `workflow` object.

<a id="option-ci-changelog-pushbranches"></a>

##### `pushBranches`

- **Type**: `Array<string>`

Replace `on.push.branches`.

<a id="option-ci-changelog-pullrequestbranches"></a>

##### `pullRequestBranches`

- **Type**: `Array<string>`

Replace `on.pull_request.branches`.

<a id="option-ci-changelog-triggers"></a>

##### `triggers`

- **Type**: `WorkflowTriggers`

Extra `on.*` workflow triggers.

<a id="option-ci-changelog-extra"></a>

##### `extra`

- **Type**: `WorkflowExtra`

Extra top-level workflow keys (`permissions`, `concurrency`, `env`, ...).

<a id="option-ci-changelog-steps"></a>

##### `steps`

- **Type**: `WorkflowStepsConfig | Array<WorkflowStepsConfig>`

Extra steps for a job (one group, or per-job groups).

<a id="option-ci-changelog-jobs"></a>

##### `jobs`

- **Type**: `Record<string, WorkflowJob>`

Extra complete jobs merged in.

<a id="option-ci-changelog-joboverrides"></a>

##### `jobOverrides`

- **Type**: `Record<string, WorkflowJobOverride>`

Partial job overrides keyed by existing job id (runner, timeout, env, permissions, strategy, ...).

<a id="option-ci-changelog-tokens"></a>

##### `tokens`

- **Type**: `WorkflowTokens`

Per-workflow token overrides (`nodeVersion`, `packageManager`, ...).

<a id="option-ci-changelog-filename"></a>

##### `filename`

- **Type**: `string`

Override the generated workflow file name (eg. `deploy.yml`).

<a id="option-ci-changelog-dir"></a>

##### `dir`

- **Type**: `string`
- **Default**: `".github/workflows"`

Directory for the workflow file.

<a id="option-ci-changelog-setup"></a>

##### `setup`

- **Type**: `boolean`
- **Default**: `false`

Inject the shared checkout/Node/Corepack/install steps into custom workflow jobs; built-in workflows already include them.

<a id="option-ci-changelog-commitlint"></a>

##### `commitlint`

- **Type**: `boolean | ChangelogCommitlintConfig`

commitlint config; set `false` to disable the Conventional-Commits pipeline.

<a id="option-ci-changelog-commitlint-dir"></a>

###### `dir`

- **Type**: `string`

Directory the generated `commitlint.config.mjs` is written to (default: the project root). The generated commit hook and CI use `--config` to point at it.

<a id="option-ci-changelog-commitlint-types"></a>

###### `types`

- **Type**: `Array<string>`

Allowed commit types (commitlint).

<a id="option-ci-changelog-commitlint-scopes"></a>

###### `scopes`

- **Type**: `Array<string>`

Allowed commit scopes (commitlint).

<a id="option-ci-changelog-commitlint-extends"></a>

###### `extends`

- **Type**: `string | Array<string>`

Additional commitlint configs to extend after `@commitlint/config-conventional`.

<a id="option-ci-changelog-commitlint-rules"></a>

###### `rules`

- **Type**: `Record<string, ConfigJsonValue>`

Additional/overriding commitlint rules merged over the generated rules.

<a id="option-ci-changelog-commitlint-enabled"></a>

###### `enabled`

- **Type**: `boolean`

Enable commitlint (default true when the changelog is enabled). Set false to generate changelogs without the Conventional-Commits pipeline.

<a id="option-ci-changelog-commitlint-regenerate"></a>

###### `regenerate`

- **Type**: `boolean`
- **Default**: `true`

Regenerate this section's managed files during `dbx sync`. When false, existing files are left untouched and are neither written nor drift-checked.

<a id="option-ci-changelog-enabled"></a>

##### `enabled`

- **Type**: `boolean`

Enable/disable the changelog workflow and pipeline (default: enabled when present).

<a id="option-ci-changelog-regenerate"></a>

##### `regenerate`

- **Type**: `boolean`
- **Default**: `true`

Regenerate this section's managed files during `dbx sync`. When false, existing files are left untouched and are neither written nor drift-checked.

<a id="option-ci-changelog-branches"></a>

##### `branches`

- **Type**: `ChangelogBranchesConfig`

Branches the generated workflows target.

<a id="option-ci-changelog-branches-main"></a>

###### `main`

- **Type**: `string | Array<string>`
- **Default**: `["main"]`

Branch glob(s) the CI + release workflows run on, and the release PR base.

<a id="option-ci-changelog-branches-dev"></a>

###### `dev`

- **Type**: `string | Array<string>`

Branch glob(s) the changelog/version workflow runs on. No default: when omitted it reuses `main` (so a single-branch repo needs no `dev`).

<a id="option-ci-changelog-versioning"></a>

##### `versioning`

- **Type**: `ChangelogVersioning`
- **Default**: `true`

Automatic version bumping on changelog generation.

<a id="option-ci-changelog-versioning-target"></a>

###### `target`

- **Type**: `'uniform' | 'root-only' | 'individual'`
- **Default**: `"uniform"`

`uniform` bumps the root and every workspace to one shared version; `root-only` bumps the root only; `individual` bumps each changed workspace independently.

<a id="option-ci-changelog-versioning-workspaces"></a>

###### `workspaces`

- **Type**: `Array<string>`

Glob patterns selecting the workspaces to version (relative to the root). Defaults to the root `package.json` `workspaces` field; when there is none the root `package.json` is used on its own.

<a id="option-ci-changelog-versioning-prerelease"></a>

###### `prerelease`

- **Type**: `ChangelogTargetedPrerelease | Array<ChangelogTargetedPrerelease | string> | string`

The prerelease tag globally, or per-target via `{ target, options }`.

<a id="option-ci-changelog-versioning-prerelease-target"></a>

###### `target`

- **Type**: `string`

A workspace path relative to the repository root (`.` for the root), or a glob such as `apps/*`. When omitted the entry applies to every target.

<a id="option-ci-changelog-versioning-prerelease-include"></a>

###### `include`

- **Type**: `string | Array<string>`

Only apply to workspaces whose repo-relative directory matches one of these globs (tsconfig-style include).

<a id="option-ci-changelog-versioning-prerelease-exclude"></a>

###### `exclude`

- **Type**: `string | Array<string>`

Skip workspaces whose repo-relative directory matches these globs.

<a id="option-ci-changelog-versioning-prerelease-options"></a>

###### `options`

- **Required**
- **Type**: `string`

Opt into a prerelease cycle (eg. `beta`, `rc`). Stable versions bump their core and start at `<tag>.0`; existing prereleases keep their core and increment the counter for the same tag, so the suffix is never appended twice.

<a id="option-ci-changelog-versioning-bump"></a>

###### `bump`

- **Type**: `object`

Custom bump rules for major/minor/patch (matchers or callbacks), globally or per-target via `{ target, options }`. Configuring any level replaces Conventional-Commits detection for that target; the result is at least a patch bump.

<a id="option-ci-changelog-versioning-bump-major"></a>

###### `major`

- **Type**: `ChangelogTargetedBump | Array<ChangelogTargetedBump | ChangelogBumpRule> | ChangelogBumpRule`

A bump rule globally, or per-target via `{ target, include, exclude, options }`.

<a id="option-ci-changelog-versioning-bump-major-target"></a>

###### `target`

- **Type**: `string`

A workspace path relative to the repository root (`.` for the root), or a glob such as `apps/*`. When omitted the entry applies to every target.

<a id="option-ci-changelog-versioning-bump-major-include"></a>

###### `include`

- **Type**: `string | Array<string>`

Only apply to workspaces whose repo-relative directory matches one of these globs (tsconfig-style include).

<a id="option-ci-changelog-versioning-bump-major-exclude"></a>

###### `exclude`

- **Type**: `string | Array<string>`

Skip workspaces whose repo-relative directory matches these globs.

<a id="option-ci-changelog-versioning-bump-major-options"></a>

###### `options`

- **Required**
- **Type**: `ChangelogBumpRule`

A bump rule: a matcher/callback or a list of matchers/callbacks.

<a id="option-ci-changelog-versioning-bump-major-breaking"></a>

###### `breaking`

- **Type**: `boolean`

Match only commits whose breaking state equals this value.

<a id="option-ci-changelog-versioning-bump-major-type"></a>

###### `type`

- **Type**: `string`

Match this Conventional-Commits type.

<a id="option-ci-changelog-versioning-bump-major-types"></a>

###### `types`

- **Type**: `Array<string>`

Match any of these CC types.

<a id="option-ci-changelog-versioning-bump-major-scope"></a>

###### `scope`

- **Type**: `string`

Match this Conventional-Commits scope.

<a id="option-ci-changelog-versioning-bump-major-scopes"></a>

###### `scopes`

- **Type**: `Array<string>`

Match any of these CC scopes.

<a id="option-ci-changelog-versioning-bump-major-pattern"></a>

###### `pattern`

- **Type**: `string`

Match this regular expression.

<a id="option-ci-changelog-versioning-bump-major-match"></a>

###### `match`

- **Type**: `string`

Match this substring.

<a id="option-ci-changelog-versioning-bump-minor"></a>

###### `minor`

- **Type**: `ChangelogTargetedBump | Array<ChangelogTargetedBump | ChangelogBumpRule> | ChangelogBumpRule`

A bump rule globally, or per-target via `{ target, include, exclude, options }`.

<a id="option-ci-changelog-versioning-bump-patch"></a>

###### `patch`

- **Type**: `ChangelogTargetedBump | Array<ChangelogTargetedBump | ChangelogBumpRule> | ChangelogBumpRule`

A bump rule globally, or per-target via `{ target, include, exclude, options }`.

<a id="option-ci-changelog-versioning-allowoverbump"></a>

###### `allowOverBump`

- **Type**: `ChangelogTargetedAllowOverBump | Array<ChangelogTargetedAllowOverBump | boolean> | boolean`

Enable over-bumping globally, or per-target via `{ target, options }`.

<a id="option-ci-changelog-versioning-allowoverbump-target"></a>

###### `target`

- **Type**: `string`

A workspace path relative to the repository root (`.` for the root), or a glob such as `apps/*`. When omitted the entry applies to every target.

<a id="option-ci-changelog-versioning-allowoverbump-include"></a>

###### `include`

- **Type**: `string | Array<string>`

Only apply to workspaces whose repo-relative directory matches one of these globs (tsconfig-style include).

<a id="option-ci-changelog-versioning-allowoverbump-exclude"></a>

###### `exclude`

- **Type**: `string | Array<string>`

Skip workspaces whose repo-relative directory matches these globs.

<a id="option-ci-changelog-versioning-allowoverbump-options"></a>

###### `options`

- **Type**: `boolean`
- **Default**: `false`

Apply a bump once per matching change instead of once per run.

<a id="option-ci-changelog-versioning-skip"></a>

###### `skip`

- **Type**: `ChangelogTargetedSkip | Array<ChangelogTargetedSkip | ChangelogSkipSetting> | ChangelogSkipSetting`

Skip one or more candidate versions globally, or per-target via `{ target, options }`. A skipped bump advances the constrained semver index (odd majors move the major; a skipped minor or patch advances that index) until it produces a version that no skip matcher matches.

<a id="option-ci-changelog-versioning-skip-target"></a>

###### `target`

- **Type**: `string`

A workspace path relative to the repository root (`.` for the root), or a glob such as `apps/*`. When omitted the entry applies to every target.

<a id="option-ci-changelog-versioning-skip-include"></a>

###### `include`

- **Type**: `string | Array<string>`

Only apply to workspaces whose repo-relative directory matches one of these globs (tsconfig-style include).

<a id="option-ci-changelog-versioning-skip-exclude"></a>

###### `exclude`

- **Type**: `string | Array<string>`

Skip workspaces whose repo-relative directory matches these globs.

<a id="option-ci-changelog-versioning-skip-options"></a>

###### `options`

- **Required**
- **Type**: `ChangelogSkipSetting`

Skip one or more candidate versions: an exact version string such as `2.1.4`, `false` (disabled), `{ pattern }` / `{ match }` against the candidate version, or a callback (TS/JS configs only). A list skips any matching version.

<a id="option-ci-changelog-versioning-skip-pattern"></a>

###### `pattern`

- **Type**: `string`

A regular expression matched against the version that would be written.

<a id="option-ci-changelog-versioning-skip-match"></a>

###### `match`

- **Type**: `string`

A substring of the version that would be written.

<a id="option-ci-changelog-versioning-commit"></a>

###### `commit`

- **Type**: `ChangelogTargetedCommit | Array<ChangelogTargetedCommit | ChangelogCommitFormatConfig> | ChangelogCommitFormatConfig`

Commit formatting globally, or per-target via `{ target, options }`.

<a id="option-ci-changelog-versioning-commit-target"></a>

###### `target`

- **Type**: `string`

A workspace path relative to the repository root (`.` for the root), or a glob such as `apps/*`. When omitted the entry applies to every target.

<a id="option-ci-changelog-versioning-commit-include"></a>

###### `include`

- **Type**: `string | Array<string>`

Only apply to workspaces whose repo-relative directory matches one of these globs (tsconfig-style include).

<a id="option-ci-changelog-versioning-commit-exclude"></a>

###### `exclude`

- **Type**: `string | Array<string>`

Skip workspaces whose repo-relative directory matches these globs.

<a id="option-ci-changelog-versioning-commit-options"></a>

###### `options`

- **Required**
- **Type**: `ChangelogCommitFormatConfig`

Commit message formatting/credit options (with an optional formatter callback).

<a id="option-ci-changelog-versioning-commit-author"></a>

###### `author`

- **Type**: `boolean`
- **Default**: `true`

Include the `by <author>` credit.

<a id="option-ci-changelog-versioning-commit-commitsha"></a>

###### `commitSha`

- **Type**: `boolean`
- **Default**: `true`

Include the commit hash link.

<a id="option-ci-changelog-versioning-commit-issues"></a>

###### `issues`

- **Type**: `boolean`
- **Default**: `true`

Include issue/fixes links.

<a id="option-ci-changelog-versioning-commit-authoravatar"></a>

###### `authorAvatar`

- **Type**: `boolean`
- **Default**: `false`

Prefix the author with their GitHub avatar.

<a id="option-ci-changelog-versioning-commit-format"></a>

###### `format`

- **Type**: `((ctx: ChangelogCommitFormatContext) => string)`

Fully custom commit line formatter (TS/JS configs only; return the bullet body).

<a id="option-ci-changelog-versioning-commit-details"></a>

###### `details`

- **Type**: `ChangelogDetailsConfig`

Wrap changelog sections/text in markdown `<details>` collapsibles. `true` enables descriptions, release notes, breaking changes and type sections; use an object or `false` to opt out.

<a id="option-ci-changelog-versioning-commit-details-enabled"></a>

###### `enabled`

- **Type**: `boolean`
- **Default**: `true`

Enable/disable details wrapping.

<a id="option-ci-changelog-versioning-commit-details-lifecycle"></a>

###### `lifecycle`

- **Type**: `'after' | 'before'`
- **Default**: `"after"`

Apply details after the changelog formatting pipeline (default `after`, so custom searches regex-match the formatted text) or before it (`before`).

<a id="option-ci-changelog-versioning-commit-details-mincommits"></a>

###### `minCommits`

- **Type**: `number`

Default minimum entries for every details section (a nested minCommits wins; the body defaults to 10).

<a id="option-ci-changelog-versioning-commit-details-descriptions"></a>

###### `descriptions`

- **Type**: `boolean | ChangelogDetailsOptions`
- **Default**: `true`

Wrap a commit with a description in a collapsible whose summary is the commit line (the `title` option is ignored).

<a id="option-ci-changelog-versioning-commit-details-descriptions-title"></a>

###### `title`

- **Type**: `string`

Custom `<summary>` text.

<a id="option-ci-changelog-versioning-commit-details-descriptions-expanded"></a>

###### `expanded`

- **Type**: `boolean`

Render the collapsible open by default.

<a id="option-ci-changelog-versioning-commit-details-descriptions-mincommits"></a>

###### `minCommits`

- **Type**: `number`

Minimum entries in the section before wrapping (nested overrides the top-level default).

<a id="option-ci-changelog-versioning-commit-details-body"></a>

###### `body`

- **Type**: `boolean | ChangelogDetailsOptions`

Wrap the version body in a collapsible titled Release notes (default false; enabled by default with release body wrapping; requires 10 commits by default).

<a id="option-ci-changelog-versioning-commit-details-releasenotes"></a>

###### `releaseNotes`

- **Type**: `boolean | ChangelogDetailsOptions`

Wrap the release body entry in a collapsible titled Release notes.

<a id="option-ci-changelog-versioning-commit-details-intro"></a>

###### `intro`

- **Type**: `boolean | ChangelogDetailsOptions`

Wrap the intro text in a collapsible.

<a id="option-ci-changelog-versioning-commit-details-outro"></a>

###### `outro`

- **Type**: `boolean | ChangelogDetailsOptions`

Wrap the outro text in a collapsible.

<a id="option-ci-changelog-versioning-commit-details-footer"></a>

###### `footer`

- **Type**: `boolean | ChangelogDetailsOptions`

Wrap the package-changes footer in a collapsible.

<a id="option-ci-changelog-versioning-commit-details-breaking"></a>

###### `breaking`

- **Type**: `boolean | ChangelogDetailsOptions`

Wrap the breaking-changes section in a collapsible.

<a id="option-ci-changelog-versioning-commit-details-types"></a>

###### `types`

- **Type**: `boolean | ChangelogDetailsOptions | Array<string>`

Wrap these CC type sections (all types when `true`; enabled by default).

<a id="option-ci-changelog-versioning-commit-details-custom"></a>

###### `custom`

- **Type**: `ChangelogDetailsCustom | Array<ChangelogDetailsCustom>`

Wrap matching text (the match or `start` match becomes the summary).

<a id="option-ci-changelog-versioning-commit-details-custom-title"></a>

###### `title`

- **Type**: `string`

Custom `<summary>` text.

<a id="option-ci-changelog-versioning-commit-details-custom-expanded"></a>

###### `expanded`

- **Type**: `boolean`

Render the collapsible open by default.

<a id="option-ci-changelog-versioning-commit-details-custom-mincommits"></a>

###### `minCommits`

- **Type**: `number`

Minimum entries in the section before wrapping (nested overrides the top-level default).

<a id="option-ci-changelog-versioning-commit-details-custom-start"></a>

###### `start`

- **Type**: `RegExp | string`

The opening marker.

<a id="option-ci-changelog-versioning-commit-details-custom-end"></a>

###### `end`

- **Type**: `RegExp | string`

The closing marker.

<a id="option-ci-changelog-versioning-provider"></a>

###### `provider`

- **Type**: `ChangelogTargetedProvider | Array<ChangelogTargetedProvider | string | ChangelogProviderConfig | ((ctx: ChangelogProviderContext) => string | void)> | string | ChangelogProviderConfig | ((ctx: ChangelogProviderContext) => string | void)`

The provider globally, or per-target via `{ target, options }`. The `changesets` provider is repository-wide and runs once when any versioned target selects it.

<a id="option-ci-changelog-versioning-provider-target"></a>

###### `target`

- **Type**: `string`

A workspace path relative to the repository root (`.` for the root), or a glob such as `apps/*`. When omitted the entry applies to every target.

<a id="option-ci-changelog-versioning-provider-include"></a>

###### `include`

- **Type**: `string | Array<string>`

Only apply to workspaces whose repo-relative directory matches one of these globs (tsconfig-style include).

<a id="option-ci-changelog-versioning-provider-exclude"></a>

###### `exclude`

- **Type**: `string | Array<string>`

Skip workspaces whose repo-relative directory matches these globs.

<a id="option-ci-changelog-versioning-provider-options"></a>

###### `options`

- **Required**
- **Type**: `string | ChangelogProviderConfig | ((ctx: ChangelogProviderContext) => string | void)`

`default`, `changesets`, a built-in provider id, or a custom provider/callback.

<a id="option-ci-changelog-versioning-provider-id"></a>

###### `id`

- **Required**
- **Type**: `string`

The provider id.

<a id="option-ci-changelog-versioning-provider-run"></a>

###### `run`

- **Required**
- **Type**: `((ctx: ChangelogProviderContext) => string | void)`

A custom provider callback returning the changelog body (TS/JS configs only).

<a id="option-ci-changelog-intro"></a>

##### `intro`

- **Type**: `ChangelogTextSetting`

Opt-in text inserted at the start of the new changelog entry, globally or for matching targets (workspaces/root).

<a id="option-ci-changelog-intro-enabled"></a>

###### `enabled`

- **Type**: `boolean`
- **Default**: `true`

Set false to skip this entry.

<a id="option-ci-changelog-intro-target"></a>

###### `target`

- **Type**: `string`

A workspace path relative to the repository root (`.` for the root), or a glob such as `apps/*`. When omitted the entry applies to every target.

<a id="option-ci-changelog-intro-include"></a>

###### `include`

- **Type**: `string | Array<string>`

Only apply to workspaces whose repo-relative directory matches one of these globs (tsconfig-style include).

<a id="option-ci-changelog-intro-exclude"></a>

###### `exclude`

- **Type**: `string | Array<string>`

Skip workspaces whose repo-relative directory matches these globs.

<a id="option-ci-changelog-intro-content"></a>

###### `content`

- **Required**
- **Type**: `unknown`

Not allowed with `file`.

<a id="option-ci-changelog-intro-file"></a>

###### `file`

- **Required**
- **Type**: `string`

Path to a file containing the text (relative to the repository root or absolute). It is read at changelog-generation time.

<a id="option-ci-changelog-outro"></a>

##### `outro`

- **Type**: `ChangelogTextSetting`

Opt-in text appended to the new changelog entry, globally or for matching targets (workspaces/root).

<a id="option-ci-changelog-vscode"></a>

##### `vscode`

- **Type**: `boolean`
- **Default**: `true`

Write the Conventional-Commits VS Code settings.

<a id="option-ci-changelog-groups"></a>

##### `groups`

- **Type**: `Array<string | ChangelogGroupOptions> | Record<string, string | ChangelogGroupOptions | boolean> | ((ctx: ChangelogGroupsContext) => ChangelogGroupsSetting)`

Conventional-Commits group order/titles: an ordered array of CC types or `{ type, title, order, hidden }`, a type->title/options record, or a callback (TS/JS configs only).

<a id="option-ci-changelog-groups-type"></a>

###### `type`

- **Type**: `string`

The CC type (required for object entries in an array).

<a id="option-ci-changelog-groups-title"></a>

###### `title`

- **Type**: `string | ((ctx: ChangelogGroupContext) => string)`

Custom heading title (or callback; TS/JS configs only).

<a id="option-ci-changelog-groups-order"></a>

###### `order`

- **Type**: `number | ((ctx: ChangelogGroupContext) => number)`

Sort position; lower comes first (or callback; TS/JS configs only).

<a id="option-ci-changelog-groups-hidden"></a>

###### `hidden`

- **Type**: `boolean | ((ctx: ChangelogGroupContext) => boolean)`

Omit this group from the rendered changelog (or callback; TS/JS only).

<a id="option-ci-changelog-filters"></a>

##### `filters`

- **Type**: `ChangelogFiltersConfig`

Commit display filters (`include`/`ignore` by type, scope, pattern or changed path). They only filter rendered changelog entries; version bumps still use every commit.

<a id="option-ci-changelog-filters-include"></a>

###### `include`

- **Type**: `Array<ChangelogCommitFilterConfig>`

Only show commits matching at least one filter (when non-empty).

<a id="option-ci-changelog-filters-include-type"></a>

###### `type`

- **Type**: `string | Array<string>`

Conventional-Commits type(s) to match (case-insensitive).

<a id="option-ci-changelog-filters-include-scope"></a>

###### `scope`

- **Type**: `string | Array<string>`

Conventional-Commits scope(s) to match (case-insensitive).

<a id="option-ci-changelog-filters-include-pattern"></a>

###### `pattern`

- **Type**: `string`

Substring or regular expression (`/pattern/flags`) matched against the subject + body.

<a id="option-ci-changelog-filters-include-path"></a>

###### `path`

- **Type**: `string | Array<string>`

Glob(s) matched against the files changed by the commit.

<a id="option-ci-changelog-filters-ignore"></a>

###### `ignore`

- **Type**: `Array<ChangelogCommitFilterConfig>`

Hide commits matching any filter.

<a id="option-ci-changelog-breaking"></a>

##### `breaking`

- **Type**: `boolean | 'conventional' | 'any' | object | ((commit: ChangelogBreakingCommit) => boolean)`

How breaking changes are detected: `conventional` / `true` (default: a `!` in the CC subject or a `BREAKING CHANGE:` footer), `any` (legacy loose match), `false` (disable), `{ pattern }` / `{ match }`, or a callback (TS/JS configs only).

<a id="option-ci-changelog-breaking-pattern"></a>

###### `pattern`

- **Type**: `string`

A regular expression matched against the subject and body.

<a id="option-ci-changelog-breaking-match"></a>

###### `match`

- **Type**: `string`

A substring matched against the subject and body.

<a id="option-ci-changelog-release"></a>

##### `release`

- **Type**: `ChangelogReleaseConfig`

Release-body aggregation options, used by `dbx changelog --release-body` and the generated release workflow.

<a id="option-ci-changelog-release-maxlength"></a>

###### `maxLength`

- **Type**: `number`

Truncate the release body to at most this many characters (eg. 120000 for GitHub's 125000-character release limit).

<a id="option-ci-changelog-release-group"></a>

###### `group`

- **Type**: `boolean`
- **Default**: `false`

Group every changelog version since the previous published release into one release body instead of exposing each intermediate version separately. A stable release skips prerelease versions when it picks that boundary, so all prereleases since the last stable release are part of the same body; a prerelease release still stops at the previous prerelease.

<a id="option-ci-changelog-release-includeprereleases"></a>

###### `includePrereleases`

- **Type**: `boolean`
- **Default**: `false`

Let a prerelease version bound the grouped body even for a stable release (so the stable body only covers the changes since the latest prerelease).

<a id="option-ci-changelog-release-since"></a>

###### `since`

- **Type**: `string`

Explicit lower boundary for the grouped body: a version or tag (eg. `1.2.0`, `v1.2.0`, `@scope/pkg@1.2.0`). Overrides the published-release lookup; a missing version falls back to automatic discovery.

<a id="option-ci-release"></a>

#### `release`

- **Type**: `ReleaseWorkflowSetting`

The release workflow (`release.yml`), including prerelease marking.

<a id="option-ci-release-provider"></a>

##### `provider`

- **Type**: `'github'`
- **Default**: `"github"`

Workflow vendor for a full `workflow` object.

<a id="option-ci-release-pushbranches"></a>

##### `pushBranches`

- **Type**: `Array<string>`

Replace `on.push.branches`.

<a id="option-ci-release-pullrequestbranches"></a>

##### `pullRequestBranches`

- **Type**: `Array<string>`

Replace `on.pull_request.branches`.

<a id="option-ci-release-triggers"></a>

##### `triggers`

- **Type**: `WorkflowTriggers`

Extra `on.*` workflow triggers.

<a id="option-ci-release-extra"></a>

##### `extra`

- **Type**: `WorkflowExtra`

Extra top-level workflow keys (`permissions`, `concurrency`, `env`, ...).

<a id="option-ci-release-steps"></a>

##### `steps`

- **Type**: `WorkflowStepsConfig | Array<WorkflowStepsConfig>`

Extra steps for a job (one group, or per-job groups).

<a id="option-ci-release-jobs"></a>

##### `jobs`

- **Type**: `Record<string, WorkflowJob>`

Extra complete jobs merged in.

<a id="option-ci-release-joboverrides"></a>

##### `jobOverrides`

- **Type**: `Record<string, WorkflowJobOverride>`

Partial job overrides keyed by existing job id (runner, timeout, env, permissions, strategy, ...).

<a id="option-ci-release-tokens"></a>

##### `tokens`

- **Type**: `WorkflowTokens`

Per-workflow token overrides (`nodeVersion`, `packageManager`, ...).

<a id="option-ci-release-filename"></a>

##### `filename`

- **Type**: `string`

Override the generated workflow file name (eg. `deploy.yml`).

<a id="option-ci-release-dir"></a>

##### `dir`

- **Type**: `string`
- **Default**: `".github/workflows"`

Directory for the workflow file.

<a id="option-ci-release-setup"></a>

##### `setup`

- **Type**: `boolean`
- **Default**: `false`

Inject the shared checkout/Node/Corepack/install steps into custom workflow jobs; built-in workflows already include them.

<a id="option-ci-release-commitlint"></a>

##### `commitlint`

- **Type**: `boolean`

Include the commitlint check in the `ci` workflow. Defaults to the `ci.changelog.commitlint` setting.

<a id="option-ci-release-enabled"></a>

##### `enabled`

- **Type**: `boolean`

Enable/disable this workflow (default: enabled when present).

<a id="option-ci-release-regenerate"></a>

##### `regenerate`

- **Type**: `boolean`
- **Default**: `true`

Regenerate this section's managed files during `dbx sync`. When false, existing files are left untouched and are neither written nor drift-checked.

<a id="option-ci-release-prerelease"></a>

##### `prerelease`

- **Type**: `boolean | 'auto'`
- **Default**: `"auto"`

Mark a version with a prerelease suffix (eg. `3.0.0-beta.2`) as a GitHub prerelease when a release job creates it. `auto` (default) detects a semver suffix after `-`; `true` always marks; `false` never marks. Custom release jobs can read the `{{ releasePrerelease }}` token.

<a id="option-ci-release-pr"></a>

##### `pr`

- **Type**: `ReleasePrOptions`

Release PR options.

<a id="option-ci-release-pr-labels"></a>

###### `labels`

- **Type**: `Array<string>`

Labels added to the release PR.

<a id="option-ci-release-pr-reviewers"></a>

###### `reviewers`

- **Type**: `Array<string>`

Reviewers requested on the release PR.

<a id="option-ci-release-pr-assignees"></a>

###### `assignees`

- **Type**: `Array<string>`

Assignees added to the release PR.

<a id="option-ci-release-pr-draft"></a>

###### `draft`

- **Type**: `boolean`

Open the release PR as a draft.

<a id="option-ci-release-pr-base"></a>

###### `base`

- **Type**: `string`

Base branch of the release PR (default: `ci.changelog.branches.main`).

<a id="option-ci-release-pr-branchprefix"></a>

###### `branchPrefix`

- **Type**: `string`

Prefix for the release branch name (default `release/`).

<a id="option-ci-release-pr-title"></a>

###### `title`

- **Type**: `string`

Title of the release PR; `{version}` is replaced with the version (default `release: {version}`).

<a id="option-ci-release-publish"></a>

##### `publish`

- **Type**: `ReleasePublishOptions`

Publishing presets appended to the release workflow.

<a id="option-ci-release-publish-npm"></a>

###### `npm`

- **Type**: `boolean | ReleaseNpmPublishOptions`

Publish the root package to npm after the release PR merges (or on dispatch).

<a id="option-ci-release-publish-npm-access"></a>

###### `access`

- **Type**: `'public' | 'restricted'`

npm publish access (default `public`).

<a id="option-ci-release-publish-npm-provenance"></a>

###### `provenance`

- **Type**: `boolean`

Pass `--provenance` to npm publish (default true).

<a id="option-ci-release-publish-npm-tag"></a>

###### `tag`

- **Type**: `string`

npm dist-tag (default: the prerelease identifier for prerelease versions, otherwise npm's default `latest`).

<a id="option-ci-release-publish-npm-workspaces"></a>

###### `workspaces`

- **Type**: `boolean | Array<string>`

Also publish workspace packages: `true` for every non-private workspace, or a list of package names (`*` wildcards). Each package is checked on its own and only unpublished ones are published (default: only the root package).

<a id="option-ci-release-publish-npm-command"></a>

###### `command`

- **Type**: `string`

Override the publish command. It runs when any selected package is unpublished, with `$version`, `$tag` and `$DBX_NPM_PENDING` (the unpublished package directories, one per line) available; it should tolerate already-published versions (eg. `--tolerate-republish`).

<a id="option-ci-release-publish-npm-tokensecret"></a>

###### `tokenSecret`

- **Type**: `string`

Secret name exposed as `NODE_AUTH_TOKEN` (default `NPM_TOKEN`; set an empty string when using npm trusted publishing without a token).

<a id="option-ci-release-publish-npm-environment"></a>

###### `environment`

- **Type**: `string`

GitHub environment for the publish job.

<a id="option-ci-release-publish-githubrelease"></a>

###### `githubRelease`

- **Type**: `boolean | ReleaseGithubPublishOptions`

Create a GitHub Release for the current version.

<a id="option-ci-release-publish-githubrelease-draft"></a>

###### `draft`

- **Type**: `boolean`

Create the GitHub Release as a draft.

<a id="option-ci-release-publish-githubrelease-generatenotes"></a>

###### `generateNotes`

- **Type**: `boolean`

Use GitHub auto-generated notes (`--generate-notes`) instead of `dbx changelog --release-body`.

<a id="option-ci-release-publish-githubrelease-assets"></a>

###### `assets`

- **Type**: `Array<string>`

Files/globs to attach to the GitHub Release. Supports `{version}` in paths.

<a id="option-ci-release-publish-githubrelease-environment"></a>

###### `environment`

- **Type**: `string`

GitHub environment for the publish job.

<a id="option-ci-release-publish-githubrelease-title"></a>

###### `title`

- **Type**: `string`

Release title; supports `{version}` (default `v{version}`).

<a id="option-ci-release-publish-githubrelease-tag"></a>

###### `tag`

- **Type**: `string`

Release tag; supports `{version}` (default `v{version}`).

<a id="option-ci-release-publish-githubrelease-tokensecret"></a>

###### `tokenSecret`

- **Type**: `string`

Secret name for `GH_TOKEN` (default: the configured `githubTokenSecret`, ie. `GITHUB_TOKEN`).

<a id="option-ci-release-publish-vscode"></a>

###### `vscode`

- **Type**: `ReleaseVscodePublishOptions`

VS Code extension packaging/publishing.

<a id="option-ci-release-publish-vscode-packagecommand"></a>

###### `packageCommand`

- **Required**
- **Type**: `string`

Command that packages the extension (eg. `yarn workspace my-ext run build:vsix`).

<a id="option-ci-release-publish-vscode-publishcommand"></a>

###### `publishCommand`

- **Type**: `string`

Command that publishes the extension (eg. to the VS Code Marketplace).

<a id="option-ci-release-publish-vscode-publishprereleasecommand"></a>

###### `publishPrereleaseCommand`

- **Type**: `string`

Command used instead of `publishCommand` for prerelease versions.

<a id="option-ci-release-publish-vscode-asset"></a>

###### `asset`

- **Type**: `string`

Packaged extension file/glob attached to the GitHub Release. Supports `{version}`.

<a id="option-ci-release-publish-vscode-environment"></a>

###### `environment`

- **Type**: `string`

GitHub environment for the publish job.

<a id="option-ci-issues"></a>

#### `issues`

- **Type**: `IssuesWorkflowSetting`

The issue-title workflow (`issues.yml`), including title rules.

<a id="option-ci-issues-provider"></a>

##### `provider`

- **Type**: `'github'`
- **Default**: `"github"`

Workflow vendor for a full `workflow` object.

<a id="option-ci-issues-pushbranches"></a>

##### `pushBranches`

- **Type**: `Array<string>`

Replace `on.push.branches`.

<a id="option-ci-issues-pullrequestbranches"></a>

##### `pullRequestBranches`

- **Type**: `Array<string>`

Replace `on.pull_request.branches`.

<a id="option-ci-issues-triggers"></a>

##### `triggers`

- **Type**: `WorkflowTriggers`

Extra `on.*` workflow triggers.

<a id="option-ci-issues-extra"></a>

##### `extra`

- **Type**: `WorkflowExtra`

Extra top-level workflow keys (`permissions`, `concurrency`, `env`, ...).

<a id="option-ci-issues-steps"></a>

##### `steps`

- **Type**: `WorkflowStepsConfig | Array<WorkflowStepsConfig>`

Extra steps for a job (one group, or per-job groups).

<a id="option-ci-issues-jobs"></a>

##### `jobs`

- **Type**: `Record<string, WorkflowJob>`

Extra complete jobs merged in.

<a id="option-ci-issues-joboverrides"></a>

##### `jobOverrides`

- **Type**: `Record<string, WorkflowJobOverride>`

Partial job overrides keyed by existing job id (runner, timeout, env, permissions, strategy, ...).

<a id="option-ci-issues-tokens"></a>

##### `tokens`

- **Type**: `WorkflowTokens`

Per-workflow token overrides (`nodeVersion`, `packageManager`, ...).

<a id="option-ci-issues-filename"></a>

##### `filename`

- **Type**: `string`

Override the generated workflow file name (eg. `deploy.yml`).

<a id="option-ci-issues-dir"></a>

##### `dir`

- **Type**: `string`
- **Default**: `".github/workflows"`

Directory for the workflow file.

<a id="option-ci-issues-setup"></a>

##### `setup`

- **Type**: `boolean`
- **Default**: `false`

Inject the shared checkout/Node/Corepack/install steps into custom workflow jobs; built-in workflows already include them.

<a id="option-ci-issues-commitlint"></a>

##### `commitlint`

- **Type**: `boolean`

Include the commitlint check in the `ci` workflow. Defaults to the `ci.changelog.commitlint` setting.

<a id="option-ci-issues-enabled"></a>

##### `enabled`

- **Type**: `boolean`

Enable/disable this workflow (default: enabled when present).

<a id="option-ci-issues-regenerate"></a>

##### `regenerate`

- **Type**: `boolean`
- **Default**: `true`

Regenerate this section's managed files during `dbx sync`. When false, existing files are left untouched and are neither written nor drift-checked.

<a id="option-ci-issues-rules"></a>

##### `rules`

- **Type**: `IssuesRulesOptions`

Issue-title normalization rules.

<a id="option-ci-issues-rules-labels"></a>

###### `labels`

- **Type**: `Record<string, string>`

Label pattern (shell glob, eg. `*bug*`) to title prefix (`[bug]`). Checked in assignment order; first match wins.

<a id="option-ci-issues-rules-ignorelabels"></a>

###### `ignoreLabels`

- **Type**: `Array<string>`

Label patterns that disable renaming for the issue.

<a id="option-ci-issues-rules-title"></a>

###### `title`

- **Type**: `string`

Title template with `{prefix}` and `{title}` placeholders (default `{prefix} {title}`).

<a id="option-ci-sync"></a>

#### `sync`

- **Type**: `WorkflowSetting`

The toolchain sync workflow (`sync.yml`).

<a id="option-ci-sync-provider"></a>

##### `provider`

- **Type**: `'github'`
- **Default**: `"github"`

Workflow vendor for a full `workflow` object.

<a id="option-ci-sync-pushbranches"></a>

##### `pushBranches`

- **Type**: `Array<string>`

Replace `on.push.branches`.

<a id="option-ci-sync-pullrequestbranches"></a>

##### `pullRequestBranches`

- **Type**: `Array<string>`

Replace `on.pull_request.branches`.

<a id="option-ci-sync-triggers"></a>

##### `triggers`

- **Type**: `WorkflowTriggers`

Extra `on.*` workflow triggers.

<a id="option-ci-sync-extra"></a>

##### `extra`

- **Type**: `WorkflowExtra`

Extra top-level workflow keys (`permissions`, `concurrency`, `env`, ...).

<a id="option-ci-sync-steps"></a>

##### `steps`

- **Type**: `WorkflowStepsConfig | Array<WorkflowStepsConfig>`

Extra steps for a job (one group, or per-job groups).

<a id="option-ci-sync-jobs"></a>

##### `jobs`

- **Type**: `Record<string, WorkflowJob>`

Extra complete jobs merged in.

<a id="option-ci-sync-joboverrides"></a>

##### `jobOverrides`

- **Type**: `Record<string, WorkflowJobOverride>`

Partial job overrides keyed by existing job id (runner, timeout, env, permissions, strategy, ...).

<a id="option-ci-sync-tokens"></a>

##### `tokens`

- **Type**: `WorkflowTokens`

Per-workflow token overrides (`nodeVersion`, `packageManager`, ...).

<a id="option-ci-sync-filename"></a>

##### `filename`

- **Type**: `string`

Override the generated workflow file name (eg. `deploy.yml`).

<a id="option-ci-sync-dir"></a>

##### `dir`

- **Type**: `string`
- **Default**: `".github/workflows"`

Directory for the workflow file.

<a id="option-ci-sync-setup"></a>

##### `setup`

- **Type**: `boolean`
- **Default**: `false`

Inject the shared checkout/Node/Corepack/install steps into custom workflow jobs; built-in workflows already include them.

<a id="option-ci-sync-commitlint"></a>

##### `commitlint`

- **Type**: `boolean`

Include the commitlint check in the `ci` workflow. Defaults to the `ci.changelog.commitlint` setting.

<a id="option-ci-sync-enabled"></a>

##### `enabled`

- **Type**: `boolean`

Enable/disable this workflow (default: enabled when present).

<a id="option-ci-sync-regenerate"></a>

##### `regenerate`

- **Type**: `boolean`
- **Default**: `true`

Regenerate this section's managed files during `dbx sync`. When false, existing files are left untouched and are neither written nor drift-checked.

<a id="option-ci-dependabot"></a>

#### `dependabot`

- **Type**: `boolean | ToolchainDependabotConfig`
- **See**: https://docs.github.com/en/code-security/dependabot/dependabot-version-updates/configuration-options-for-the-dependabot.yml-file

Dependabot version-update automation (`.github/dependabot.yml`).

<a id="option-ci-dependabot-updates"></a>

##### `updates`

- **Type**: `Array<ToolchainDependabotUpdateConfig>`

Explicit per-ecosystem/per-directory update entries. When set, replaces the `ecosystems` x `directories` shorthand (global schedule/labels/groups/allow/ignore still act as defaults for entries that omit them).

<a id="option-ci-dependabot-updates-ecosystem"></a>

###### `ecosystem`

- **Required**
- **Type**: `string`

Package ecosystem (eg. `npm`, `github-actions`, `docker`, `uv`).

<a id="option-ci-dependabot-updates-directory"></a>

###### `directory`

- **Type**: `string`

Directory to scan (default `/`).

<a id="option-ci-dependabot-updates-directories"></a>

###### `directories`

- **Type**: `Array<string>`

Multiple directories to scan (alternative to `directory`).

<a id="option-ci-dependabot-updates-schedule"></a>

###### `schedule`

- **Type**: `'daily' | 'weekly' | 'monthly' | object`

Update schedule.

<a id="option-ci-dependabot-updates-schedule-interval"></a>

###### `interval`

- **Required**
- **Type**: `string`

Update interval (`daily`, `weekly`, `monthly`, `quarterly`, `semiannually`, `yearly` or `cron`).

<a id="option-ci-dependabot-updates-schedule-day"></a>

###### `day`

- **Type**: `string`

Day of week for weekly updates (eg. `monday`).

<a id="option-ci-dependabot-updates-schedule-time"></a>

###### `time`

- **Type**: `string`

Time of day in `HH:MM` format.

<a id="option-ci-dependabot-updates-schedule-timezone"></a>

###### `timezone`

- **Type**: `string`

IANA timezone (eg. `America/New_York`).

<a id="option-ci-dependabot-updates-labels"></a>

###### `labels`

- **Type**: `Array<string>`

Labels added to the update PRs.

<a id="option-ci-dependabot-updates-openpullrequestslimit"></a>

###### `openPullRequestsLimit`

- **Type**: `number`

Maximum open update PRs for this entry.

<a id="option-ci-dependabot-updates-groups"></a>

###### `groups`

- **Type**: `Record<string, object>`

Update groups for this entry.

<a id="option-ci-dependabot-updates-allow"></a>

###### `allow`

- **Type**: `Array<object>`

Allow rules for this entry.

<a id="option-ci-dependabot-updates-allow-dependency-name"></a>

###### `dependency-name`

- **Required**
- **Type**: `string`

Dependency name or `*` pattern.

<a id="option-ci-dependabot-updates-allow-dependency-type"></a>

###### `dependency-type`

- **Type**: `'direct' | 'indirect' | 'production' | 'development'`

Restrict the rule to a dependency type.

<a id="option-ci-dependabot-updates-allow-update-types"></a>

###### `update-types`

- **Type**: `Array<string>`

Update types (eg. `version-update:semver-major`).

<a id="option-ci-dependabot-updates-allow-versions"></a>

###### `versions`

- **Type**: `Array<string>`

Version ranges to allow/ignore.

<a id="option-ci-dependabot-updates-ignore"></a>

###### `ignore`

- **Type**: `Array<object>`

Ignore rules for this entry.

<a id="option-ci-dependabot-updates-ignore-dependency-name"></a>

###### `dependency-name`

- **Required**
- **Type**: `string`

Dependency name or `*` pattern.

<a id="option-ci-dependabot-updates-ignore-dependency-type"></a>

###### `dependency-type`

- **Type**: `'direct' | 'indirect' | 'production' | 'development'`

Restrict the rule to a dependency type.

<a id="option-ci-dependabot-updates-ignore-update-types"></a>

###### `update-types`

- **Type**: `Array<string>`

Update types (eg. `version-update:semver-major`).

<a id="option-ci-dependabot-updates-ignore-versions"></a>

###### `versions`

- **Type**: `Array<string>`

Version ranges to allow/ignore.

<a id="option-ci-dependabot-updates-reviewers"></a>

###### `reviewers`

- **Type**: `Array<string>`

Reviewers requested on update PRs.

<a id="option-ci-dependabot-updates-assignees"></a>

###### `assignees`

- **Type**: `Array<string>`

Assignees added to update PRs.

<a id="option-ci-dependabot-updates-milestone"></a>

###### `milestone`

- **Type**: `number`

Milestone id applied to update PRs.

<a id="option-ci-dependabot-updates-targetbranch"></a>

###### `targetBranch`

- **Type**: `string`

Branch update PRs target (default: default branch).

<a id="option-ci-dependabot-updates-versioningstrategy"></a>

###### `versioningStrategy`

- **Type**: `string`

Versioning strategy (eg. `increase`, `increase-if-necessary`, `lockfile-only`, `widen`).

<a id="option-ci-dependabot-updates-rebasestrategy"></a>

###### `rebaseStrategy`

- **Type**: `'auto' | 'disabled'`

Rebase strategy for update PRs.

<a id="option-ci-dependabot-updates-commitmessage"></a>

###### `commitMessage`

- **Type**: `object`

Dependabot commit-message options.

<a id="option-ci-dependabot-updates-commitmessage-prefix"></a>

###### `prefix`

- **Type**: `string`

Prefix added to version-update commit messages.

<a id="option-ci-dependabot-updates-commitmessage-prefixdevelopment"></a>

###### `prefixDevelopment`

- **Type**: `string`

Prefix added to development-dependency commit messages.

<a id="option-ci-dependabot-updates-commitmessage-includescope"></a>

###### `includeScope`

- **Type**: `boolean`

Include the dependency scope in commit messages (`include: scope`).

<a id="option-ci-dependabot-updates-registries"></a>

###### `registries`

- **Type**: `Array<string>`

Named registries (defined in the top-level `registries` list) used for this entry.

<a id="option-ci-dependabot-schedule"></a>

##### `schedule`

- **Type**: `'daily' | 'weekly' | 'monthly'`
- **Default**: `"weekly"`

Dependabot update interval.

<a id="option-ci-dependabot-directories"></a>

##### `directories`

- **Type**: `Array<string>`
- **Default**: `["/"]`

Directories to scan.

<a id="option-ci-dependabot-ecosystems"></a>

##### `ecosystems`

- **Type**: `Array<string>`
- **Default**: `["github-actions","npm"]`

Package ecosystems. `github-actions` keeps `voidzero-dev/setup-vp` and the other actions up to date.

<a id="option-ci-dependabot-labels"></a>

##### `labels`

- **Type**: `Array<string>`

Labels added to the update PRs.

<a id="option-ci-dependabot-openpullrequestslimit"></a>

##### `openPullRequestsLimit`

- **Type**: `number`
- **Default**: `5`

Maximum open update PRs per entry.

<a id="option-ci-dependabot-groups"></a>

##### `groups`

- **Type**: `Record<string, object>`

Dependabot update groups, keyed by group name.

<a id="option-ci-dependabot-security"></a>

##### `security`

- **Type**: `boolean | ToolchainDependabotSecurityConfig`

Security updates: enable Dependabot security updates, group vulnerability PRs, apply a severity threshold and fail on open critical alerts. Requires a repository admin token for the generated workflow.

<a id="option-ci-dependabot-security-enabled"></a>

###### `enabled`

- **Type**: `boolean`

Enable or disable the security-update automation.

<a id="option-ci-dependabot-security-vulnerabilities"></a>

###### `vulnerabilities`

- **Type**: `boolean | object`

Open PRs for vulnerable dependencies. Enabled by default when `security` is set; set false to disable Dependabot security updates.

<a id="option-ci-dependabot-security-vulnerabilities-severity"></a>

###### `severity`

- **Type**: `'low' | 'moderate' | 'medium' | 'high' | 'critical' | 'all' | Array<'low' | 'moderate' | 'medium' | 'high' | 'critical' | 'all'>`
- **Default**: `"all"`

Only keep vulnerability PRs at or above this severity (or exactly the listed severities). `all` keeps every alert. `moderate` is accepted as an alias for GitHub's `medium`.

<a id="option-ci-dependabot-security-pr"></a>

###### `pr`

- **Type**: `object`

Pull-request strategy for security updates.

<a id="option-ci-dependabot-security-pr-strategy"></a>

###### `strategy`

- **Type**: `'grouped' | 'individual'`
- **Default**: `"grouped"`

Group security updates into one PR per ecosystem (default) or one PR per update.

<a id="option-ci-dependabot-security-workflow"></a>

###### `workflow`

- **Type**: `boolean`
- **Default**: `true`

Generate the workflow that enables Dependabot security updates, applies the severity threshold and fails on open critical alerts. Default true.

<a id="option-ci-dependabot-allow"></a>

##### `allow`

- **Type**: `Array<object> | Record<string, Array<object>>`

Rules for every ecosystem (an array) or keyed by package ecosystem (eg. `{ npm: [...] }`; `*` is the fallback).

<a id="option-ci-dependabot-allow-dependency-name"></a>

###### `dependency-name`

- **Required**
- **Type**: `string`

Dependency name or `*` pattern.

<a id="option-ci-dependabot-allow-dependency-type"></a>

###### `dependency-type`

- **Type**: `'direct' | 'indirect' | 'production' | 'development'`

Restrict the rule to a dependency type.

<a id="option-ci-dependabot-allow-update-types"></a>

###### `update-types`

- **Type**: `Array<string>`

Update types (eg. `version-update:semver-major`).

<a id="option-ci-dependabot-allow-versions"></a>

###### `versions`

- **Type**: `Array<string>`

Version ranges to allow/ignore.

<a id="option-ci-dependabot-ignore"></a>

##### `ignore`

- **Type**: `Array<object> | Record<string, Array<object>>`

Rules for every ecosystem (an array) or keyed by package ecosystem (eg. `{ npm: [...] }`; `*` is the fallback).

<a id="option-ci-dependabot-ignore-dependency-name"></a>

###### `dependency-name`

- **Required**
- **Type**: `string`

Dependency name or `*` pattern.

<a id="option-ci-dependabot-ignore-dependency-type"></a>

###### `dependency-type`

- **Type**: `'direct' | 'indirect' | 'production' | 'development'`

Restrict the rule to a dependency type.

<a id="option-ci-dependabot-ignore-update-types"></a>

###### `update-types`

- **Type**: `Array<string>`

Update types (eg. `version-update:semver-major`).

<a id="option-ci-dependabot-ignore-versions"></a>

###### `versions`

- **Type**: `Array<string>`

Version ranges to allow/ignore.

<a id="option-ci-dependabot-filename"></a>

##### `filename`

- **Type**: `string`
- **Default**: `"dependabot.yml"`

Override the generated file name.

<a id="option-ci-dependabot-dir"></a>

##### `dir`

- **Type**: `string`
- **Default**: `".github"`

Directory for the config.

<a id="option-ci-dependabot-enabled"></a>

##### `enabled`

- **Type**: `boolean`

Enable/disable this section (default: enabled when defined).

<a id="option-ci-dependabot-regenerate"></a>

##### `regenerate`

- **Type**: `boolean`
- **Default**: `true`

Regenerate this section's managed files during `dbx sync`. When false, existing files are left untouched and are neither written nor drift-checked.

<a id="option-ci-custom"></a>

#### `custom`

- **Type**: `Record<string, CustomWorkflowSettings>`

Additional custom workflows, keyed by id (eg. `custom.my-workflow`). Each id writes `<dir>/<filename ?? id>.yml`.

<a id="option-ci-tokens"></a>

#### `tokens`

- **Type**: `WorkflowTokens`

Shared workflow token overrides applied to every generated workflow (per-workflow `tokens` win).

<a id="option-ci-joboverrides"></a>

#### `jobOverrides`

- **Type**: `Record<string, WorkflowJobOverride>`

Shared partial job overrides keyed by job id, applied to every generated workflow that defines that job.

<a id="option-ci-enabled"></a>

#### `enabled`

- **Type**: `boolean`

Enable/disable this section (default: enabled when defined).

<a id="option-ci-regenerate"></a>

#### `regenerate`

- **Type**: `boolean`
- **Default**: `true`

Regenerate this section's managed files during `dbx sync`. When false, existing files are left untouched and are neither written nor drift-checked.

<a id="option-changelog"></a>

### `changelog`

- **Type**: `boolean | ChangelogConfig`

Manual changelog pipeline options for `dbx changelog`, the VS Code actions and the API. `ci.changelog` inherits these options.

<a id="option-changelog-commitlint"></a>

#### `commitlint`

- **Type**: `boolean | ChangelogCommitlintConfig`

commitlint config; set `false` to disable the Conventional-Commits pipeline.

<a id="option-changelog-versioning"></a>

#### `versioning`

- **Type**: `ChangelogVersioning`
- **Default**: `true`

Automatic version bumping on changelog generation.

<a id="option-changelog-intro"></a>

#### `intro`

- **Type**: `ChangelogTextSetting`

Opt-in text inserted at the start of the new changelog entry, globally or for matching targets (workspaces/root).

<a id="option-changelog-outro"></a>

#### `outro`

- **Type**: `ChangelogTextSetting`

Opt-in text appended to the new changelog entry, globally or for matching targets (workspaces/root).

<a id="option-changelog-vscode"></a>

#### `vscode`

- **Type**: `boolean`
- **Default**: `true`

Write the Conventional-Commits VS Code settings.

<a id="option-changelog-groups"></a>

#### `groups`

- **Type**: `Array<string | ChangelogGroupOptions> | Record<string, string | ChangelogGroupOptions | boolean> | ((ctx: ChangelogGroupsContext) => ChangelogGroupsSetting)`

Conventional-Commits group order/titles: an ordered array of CC types or `{ type, title, order, hidden }`, a type->title/options record, or a callback (TS/JS configs only).

<a id="option-changelog-filters"></a>

#### `filters`

- **Type**: `ChangelogFiltersConfig`

Commit display filters (`include`/`ignore` by type, scope, pattern or changed path). They only filter rendered changelog entries; version bumps still use every commit.

<a id="option-changelog-breaking"></a>

#### `breaking`

- **Type**: `boolean | 'conventional' | 'any' | object | ((commit: ChangelogBreakingCommit) => boolean)`

How breaking changes are detected: `conventional` / `true` (default: a `!` in the CC subject or a `BREAKING CHANGE:` footer), `any` (legacy loose match), `false` (disable), `{ pattern }` / `{ match }`, or a callback (TS/JS configs only).

<a id="option-changelog-breaking-pattern"></a>

##### `pattern`

- **Type**: `string`

A regular expression matched against the subject and body.

<a id="option-changelog-breaking-match"></a>

##### `match`

- **Type**: `string`

A substring matched against the subject and body.

<a id="option-changelog-release"></a>

#### `release`

- **Type**: `ChangelogReleaseConfig`

Release-body aggregation options, used by `dbx changelog --release-body` and the generated release workflow.

<a id="option-changelog-enabled"></a>

#### `enabled`

- **Type**: `boolean`

Enable/disable this section (default: enabled when defined).

<a id="option-changelog-regenerate"></a>

#### `regenerate`

- **Type**: `boolean`
- **Default**: `true`

Regenerate this section's managed files during `dbx sync`. When false, existing files are left untouched and are neither written nor drift-checked.

<a id="option-fmt"></a>

### `fmt`

- **Type**: `boolean | ToolchainFmtConfig`

Formatter configuration: Oxc/Biome options, editor defaults and tools.

<a id="option-fmt-vscode"></a>

#### `vscode`

- **Type**: `boolean | ToolchainVscodeSettings`
- **Default**: `false`

Add project-scoped VS Code settings: `true`/`false` or `{ overrides, include, exclude }` (existing keys are kept).

<a id="option-fmt-vscode-overrides"></a>

##### `overrides`

- **Type**: `JsonObject`

Settings deep-merged over the generated editor defaults.

<a id="option-fmt-vscode-include"></a>

##### `include`

- **Type**: `Array<string>`

Exact setting paths or glob patterns to keep from the generated defaults (eg. `[typescript*]`, `editor.*`). Ordered: prefix a pattern with `!` to undo an earlier match.

<a id="option-fmt-vscode-exclude"></a>

##### `exclude`

- **Type**: `Array<string>`

Exact setting keys/paths or glob patterns to omit after `overrides` are applied (eg. `[typescript*]`, `editor.codeActionsOnSave`). Ordered: prefix a pattern with `!` to undo an earlier match.

<a id="option-fmt-oxc"></a>

#### `oxc`

- **Type**: `boolean | OxfmtConfig`
- **See**: https://oxc.rs/docs/guide/usage/formatter/config-file-reference.html

Oxfmt options (`true` = defaults, `false` = disabled). `toolchain.vite.fmt` overrides these (deep merge).

<a id="option-fmt-biome"></a>

#### `biome`

- **Type**: `boolean | BiomeConfig`
- **See**: https://biomejs.dev/reference/configuration/

Biome formatter options (`true` = defaults, `false` = disabled); merged into the generated `biome.json` (arrays union; `$remove:`/`$reset` prune or replace them).

<a id="option-fmt-prettier"></a>

#### `prettier`

- **Type**: `boolean | PrettierConfig`
- **See**: https://prettier.io/docs/options

Prettier options (`true` = defaults, `false` = disabled); merged into the generated `.prettierrc.json` / `.prettierignore`.

<a id="option-fmt-dprint"></a>

#### `dprint`

- **Type**: `boolean | DprintConfig`
- **See**: https://dprint.dev/config/

Dprint options (`true` = defaults, `false` = disabled); merged into the generated `dprint.json`.

<a id="option-fmt-enabled"></a>

#### `enabled`

- **Type**: `boolean`

Enable/disable this section (default: enabled when defined).

<a id="option-fmt-regenerate"></a>

#### `regenerate`

- **Type**: `boolean`
- **Default**: `true`

Regenerate this section's managed files during `dbx sync`. When false, existing files are left untouched and are neither written nor drift-checked.

<a id="option-lint"></a>

### `lint`

- **Type**: `boolean | ToolchainLintConfig`

Linter configuration: Oxc/Biome/ESLint options and editor defaults.

<a id="option-lint-vscode"></a>

#### `vscode`

- **Type**: `boolean | ToolchainVscodeSettings`
- **Default**: `false`

Add project-scoped VS Code settings: `true`/`false` or `{ overrides, include, exclude }` (existing keys are kept).

<a id="option-lint-oxc"></a>

#### `oxc`

- **Type**: `boolean | OxlintConfig`
- **See**: https://oxc.rs/docs/guide/usage/linter/config-file-reference.html

Oxlint options (`true` = defaults, `false` = disabled). `toolchain.vite.lint` overrides these (deep merge).

<a id="option-lint-biome"></a>

#### `biome`

- **Type**: `boolean | BiomeConfig`
- **See**: https://biomejs.dev/reference/configuration/

Biome linter options (`true` = defaults, `false` = disabled); merged into the generated `biome.json` (arrays union; `$remove:`/`$reset` prune or replace them).

<a id="option-lint-eslint"></a>

#### `eslint`

- **Type**: `boolean | EslintConfig`
- **See**: https://eslint.org/docs/latest/use/configure/configuration-files

ESLint options (`true` = defaults, `false` = disabled); merged into the generated `.eslintrc.json`.

<a id="option-lint-enabled"></a>

#### `enabled`

- **Type**: `boolean`

Enable/disable this section (default: enabled when defined).

<a id="option-lint-regenerate"></a>

#### `regenerate`

- **Type**: `boolean`
- **Default**: `true`

Regenerate this section's managed files during `dbx sync`. When false, existing files are left untouched and are neither written nor drift-checked.

<a id="option-tsconfig"></a>

### `tsconfig`

- **Type**: `boolean | ToolchainTsconfigConfig`

Workspace tsconfig generation (path aliases + project references).

<a id="option-tsconfig-glob"></a>

#### `glob`

- **Type**: `string | Array<string>`

Glob(s) for the workspace default tsconfig files. Defaults to matching every `defaultFile` recursively.

<a id="option-tsconfig-exclude"></a>

#### `exclude`

- **Type**: `string | Array<string>`

Glob(s) to exclude from `glob`. Defaults to the common ignored paths (`node_modules`, `.dbx`, `dist`, `build`, ...).

<a id="option-tsconfig-gitignore"></a>

#### `gitignore`

- **Type**: `boolean`
- **Default**: `true`

Also respect `.gitignore` files (root + nested) when matching `glob`.

<a id="option-tsconfig-refs"></a>

#### `refs`

- **Type**: `boolean`
- **Default**: `false`

Wire project references.

<a id="option-tsconfig-composite"></a>

#### `composite`

- **Type**: `boolean`
- **Default**: `false`

Emit `composite: true`.

<a id="option-tsconfig-aliases"></a>

#### `aliases`

- **Type**: `boolean`
- **Default**: `true`

Inject path aliases.

<a id="option-tsconfig-flattenremoteextends"></a>

#### `flattenRemoteExtends`

- **Type**: `boolean`
- **Default**: `false`

Inline the compiler options inherited from a remote `http(s)` `extends` chain into the generated workspace configs. Useful when a tool cannot follow a remote URL; path-valued options such as `paths`/`baseUrl` are skipped because they describe the remote tree. Settings the generated config already defines always win.

<a id="option-tsconfig-auto"></a>

#### `auto`

- **Type**: `boolean | ToolchainTsconfigAliasAutoSetting`
- **Default**: `false`

Auto-generate the root workspaces tsconfig paths/references from the project graph. Set true to derive them from the project graph; set false to only use the entries you define yourself. An object additionally accepts `include`/`exclude`, `rewriteAlias`, `modes`, `prefix`, `devMode` and `dist`.

<a id="option-tsconfig-auto-include"></a>

##### `include`

- **Type**: `Array<string>`

Only auto-wire entries matching these globs (`auto`: workspace dirs; `aliasAuto`: rewritten alias keys; `refsAuto`: reference paths).

<a id="option-tsconfig-auto-exclude"></a>

##### `exclude`

- **Type**: `Array<string>`

Skip entries matching these globs (same targets as `include`).

<a id="option-tsconfig-auto-rewritealias"></a>

##### `rewriteAlias`

- **Type**: `ToolchainTsconfigAliasRewrite`

Rewrite the alias keys auto-wiring generates (custom keys are preserved). Patterns are URL-rewrite style: a string is a regular-expression source and replacements support `$1`, `$2`, ... capture groups. Examples: `{ "^@org/(.+)$": "@org/pkg/$1" }` (string patterns), `[{ pattern: /^@org\/(.+)$/, replacement: "@org/pkg/$1" }]` (RegExp patterns), `[{ pattern: ["^@org/a$", "^@org/b$"], replacement: "@org/x" }]` (an array of keys), and an array of such rules (applied in order; the first matching rule wins). `RegExp` patterns are only available from TS/JS configs; JSON configs use string patterns.

<a id="option-tsconfig-auto-modes"></a>

##### `modes`

- **Type**: `'auto' | 'exports' | 'project-structure' | Array<'exports' | 'project-structure'>`

Alias discovery: `auto` (exports, then the project structure), `exports` (package.json exports/types/main only), `project-structure` (scan the source tree), or an array combining `exports` and `project-structure`.

<a id="option-tsconfig-auto-prefix"></a>

##### `prefix`

- **Type**: `'@' | (string & {})`

Prefix for generated aliases instead of the package scope (eg. `@` produces `@/<package>` and `@/<package>/<subpath>`).

<a id="option-tsconfig-auto-devmode"></a>

##### `devMode`

- **Type**: `boolean`
- **Default**: `true`

Resolve generated aliases to source files. Set false to point at the distributed files instead.

<a id="option-tsconfig-auto-dist"></a>

##### `dist`

- **Type**: `string`

Output directory used to map source/dist targets (default: the workspace tsconfig's `outDir`, then `dist`).

<a id="option-tsconfig-aliasauto"></a>

#### `aliasAuto`

- **Type**: `boolean | ToolchainTsconfigAliasAutoSetting`

Auto-generate path aliases (defaults to `auto`; `aliases` must also be enabled). Accepts the same `include`/`exclude`/`rewriteAlias`/`modes`/`prefix`/`devMode`/`dist` object as `auto`.

<a id="option-tsconfig-refsauto"></a>

#### `refsAuto`

- **Type**: `boolean | ToolchainTsconfigAutoSetting`

Auto-generate project references (defaults to `auto`; `refs` must also be enabled).

<a id="option-tsconfig-refsauto-include"></a>

##### `include`

- **Type**: `Array<string>`

Only auto-wire entries matching these globs (`auto`: workspace dirs; `aliasAuto`: rewritten alias keys; `refsAuto`: reference paths).

<a id="option-tsconfig-refsauto-exclude"></a>

##### `exclude`

- **Type**: `Array<string>`

Skip entries matching these globs (same targets as `include`).

<a id="option-tsconfig-autosrcdir"></a>

#### `autoSrcDir`

- **Type**: `'src' | '.' | (string & {})`

Source directory used to resolve workspace entry points when `package.json` does not declare `exports`/`main`/`types` (default: the workspace's final tsconfig `rootDir`/`baseUrl`, falling back to `src`).

<a id="option-tsconfig-indent"></a>

#### `indent`

- **Type**: `number`
- **Default**: `4`

JSON indentation.

<a id="option-tsconfig-rootfile"></a>

#### `rootFile`

- **Type**: `string`
- **Default**: `"tsconfig.workspaces.json"`

The workspaces tsconfig file name that holds `paths` + `references`.

<a id="option-tsconfig-defaultfile"></a>

#### `defaultFile`

- **Type**: `string`
- **Default**: `"tsconfig.default.json"`

The workspace default tsconfig file name that the generator expands.

<a id="option-tsconfig-buildfile"></a>

#### `buildFile`

- **Type**: `string`
- **Default**: `"tsconfig.build.json"`

The workspace build tsconfig file name.

<a id="option-tsconfig-basefile"></a>

#### `baseFile`

- **Type**: `string`
- **Default**: `"tsconfig.base.json"`

The root base tsconfig file name.

<a id="option-tsconfig-extends"></a>

#### `extends`

- **Type**: `object`

Per-file `extends` overrides for generated/scaffolded tsconfig templates.

<a id="option-tsconfig-extends-base"></a>

##### `base`

- **Type**: `string | Array<string> | false`

`extends` written into scaffolded `tsconfig.base.json` files (or `false` to remove the field).

<a id="option-tsconfig-extends-default"></a>

##### `default`

- **Type**: `string | Array<string> | false`

`extends` written into scaffolded `tsconfig.default.json` files (or `false` to remove the field).

<a id="option-tsconfig-extends-build"></a>

##### `build`

- **Type**: `string | Array<string> | false`

`extends` written into scaffolded `tsconfig.build.json` files. Default `./tsconfig.default.json`; use `./tsconfig.json` to let builds reuse the path aliases (at the cost of pulling workspace source into the build).

<a id="option-tsconfig-overrides"></a>

#### `overrides`

- **Type**: `ToolchainTsconfigOverrides`

Managed overrides deep-merged into the base/root/default/build tsconfig files during sync. The originals are snapshotted in the manifest, so removing a key reverts it (restoring the original value when the file defined one).

<a id="option-tsconfig-overrides-base"></a>

##### `base`

- **Type**: `TsConfigJson`
- **See**: https://www.typescriptlang.org/tsconfig

Deep-merged into the root base tsconfig (`baseFile`) during sync.

<a id="option-tsconfig-overrides-default"></a>

##### `default`

- **Type**: `TsConfigJson`
- **See**: https://www.typescriptlang.org/tsconfig

Deep-merged into every workspace default tsconfig (`defaultFile`) during sync.

<a id="option-tsconfig-overrides-build"></a>

##### `build`

- **Type**: `TsConfigJson`
- **See**: https://www.typescriptlang.org/tsconfig

Deep-merged into every workspace build tsconfig (`buildFile`) during sync.

<a id="option-tsconfig-overrides-root"></a>

##### `root`

- **Type**: `TsConfigJson`
- **See**: https://www.typescriptlang.org/tsconfig

Deep-merged into the root workspaces tsconfig (`rootFile`) during sync.

<a id="option-tsconfig-enabled"></a>

#### `enabled`

- **Type**: `boolean`

Enable/disable this section (default: enabled when defined).

<a id="option-tsconfig-regenerate"></a>

#### `regenerate`

- **Type**: `boolean`
- **Default**: `true`

Regenerate this section's managed files during `dbx sync`. When false, existing files are left untouched and are neither written nor drift-checked.

<a id="option-loader"></a>

### `loader`

- **Type**: `boolean | ToolchainLoaderConfig`
- **See**: https://tsx.is

How `dbx.config.*` files are imported (tsconfig discovery).

<a id="option-loader-tsconfig"></a>

#### `tsconfig`

- **Type**: `boolean | string`
- **Default**: `true`

The tsconfig the config loader uses. `true` selects the nearest `tsconfig.json`; a string selects a different file (relative to the project root); `false` disables tsconfig resolution.

<a id="option-loader-enabled"></a>

#### `enabled`

- **Type**: `boolean`

Enable/disable this section (default: enabled when defined).

<a id="option-loader-regenerate"></a>

#### `regenerate`

- **Type**: `boolean`
- **Default**: `true`

Regenerate this section's managed files during `dbx sync`. When false, existing files are left untouched and are neither written nor drift-checked.

<a id="option-templates"></a>

### `templates`

- **Type**: `boolean | ToolchainTemplatesConfig`

Template sources / scaffolding.

<a id="option-templates-sources"></a>

#### `sources`

- **Type**: `Array<ToolchainTemplateSource>`

Extra sources on top of the builtin + registry sources.

<a id="option-templates-sources-type"></a>

##### `type`

- **Required**
- **Type**: `'builtin' | 'local' | 'npm' | 'git' | 'vite-plus' | 'remote'`

How to load the source.

<a id="option-templates-sources-locate"></a>

##### `locate`

- **Required**
- **Type**: `string`

A builtin id, local dir, npm scope, git URL or Vite+ id.

<a id="option-templates-sources-id"></a>

##### `id`

- **Type**: `string`

Stable id (defaults to the basename/scope).

<a id="option-templates-sources-name"></a>

##### `name`

- **Type**: `string`

Display name override.

<a id="option-templates-sources-description"></a>

##### `description`

- **Type**: `string`

Description override.

<a id="option-templates-sources-kind"></a>

##### `kind`

- **Type**: `'project' | 'workspace' | 'application' | 'folder' | 'tooling' | 'pipeline'`

What the template produces.

<a id="option-templates-sources-ref"></a>

##### `ref`

- **Type**: `string`

Git branch/tag/commit.

<a id="option-templates-sources-registry"></a>

##### `registry`

- **Type**: `string`

Custom npm registry URL (default: the project package manager registry).

<a id="option-templates-sources-subdir"></a>

##### `subdir`

- **Type**: `string`

Subdirectory within the source that holds the template.

<a id="option-templates-sources-tags"></a>

##### `tags`

- **Type**: `Array<string>`

Free-form tags.

<a id="option-templates-sources-online"></a>

##### `online`

- **Type**: `boolean`

Whether the source needs network access.

<a id="option-templates-enabled"></a>

#### `enabled`

- **Type**: `boolean`

Enable/disable this section (default: enabled when defined).

<a id="option-templates-regenerate"></a>

#### `regenerate`

- **Type**: `boolean`
- **Default**: `true`

Regenerate this section's managed files during `dbx sync`. When false, existing files are left untouched and are neither written nor drift-checked.

<a id="option-registry"></a>

### `registry`

- **Type**: `boolean | ToolchainRegistryConfig`

Allow/deny host and path globs for template/provider registries.

<a id="option-registry-templates"></a>

#### `templates`

- **Type**: `ToolchainRegistryPolicy`

Allow/deny globs for template sources and registries.

<a id="option-registry-templates-allow"></a>

##### `allow`

- **Type**: `Array<string>`

Allowed host/path globs. When non-empty, only matching sources are used (eg. `*.example.com`, `https://registry.example.com/**`).

<a id="option-registry-templates-deny"></a>

##### `deny`

- **Type**: `Array<string>`

Denied host/path globs (checked before `allow`).

<a id="option-registry-providers"></a>

#### `providers`

- **Type**: `ToolchainRegistryPolicy`

Allow/deny globs for provider sources and registries.

<a id="option-registry-enabled"></a>

#### `enabled`

- **Type**: `boolean`

Enable/disable this section (default: enabled when defined).

<a id="option-registry-regenerate"></a>

#### `regenerate`

- **Type**: `boolean`
- **Default**: `true`

Regenerate this section's managed files during `dbx sync`. When false, existing files are left untouched and are neither written nor drift-checked.

<a id="option-catalogs"></a>

### `catalogs`

- **Type**: `boolean | ToolchainCatalogsConfig`

Package catalogs written to the package manager catalog file (`catalog:`).

<a id="option-catalogs-packages"></a>

#### `packages`

- **Type**: `Record<string, string>`

The default catalog: package name -> version range.

<a id="option-catalogs-named"></a>

#### `named`

- **Type**: `Record<string, Record<string, string>>`

Named catalogs (Yarn `catalogs:` / pnpm `catalogs:`): name -> packages.

<a id="option-catalogs-enabled"></a>

#### `enabled`

- **Type**: `boolean`

Enable/disable this section (default: enabled when defined).

<a id="option-catalogs-regenerate"></a>

#### `regenerate`

- **Type**: `boolean`
- **Default**: `true`

Regenerate this section's managed files during `dbx sync`. When false, existing files are left untouched and are neither written nor drift-checked.

<a id="option-vite"></a>

### `vite`

- **Type**: `boolean | ToolchainViteConfig`

The full Vite+ config; `dbx sync` writes the root `vite.config.ts` from it.

<a id="option-vite-config"></a>

#### `config`

- **Type**: `boolean | string`
- **Default**: `true`

Write the managed Vite config. A string sets its file name/path (relative to the project, or an absolute path inside it).

<a id="option-vite-shim"></a>

#### `shim`

- **Type**: `'runtime' | 'static'`
- **Default**: `"runtime"`

How the generated `vite.config.ts` is rendered. `runtime` loads the config from `dbx.config.*`; `static` serializes it into the file so the shim does not import `@deltabox/toolchain` (it then needs no built `dist`).

<a id="option-vite-shimimport"></a>

#### `shimImport`

- **Type**: `string`

Module specifier used to import `resolveVite` in runtime shims (default `@deltabox/toolchain/vite`; the legacy `vite-plugin-dbx` is still accepted). A relative path is resolved from the repo root and rewritten relative to each generated config - useful for dogfooding a source checkout without a built `dist`.

<a id="option-vite-fmt"></a>

#### `fmt`

- **Type**: `boolean | OxfmtConfig`
- **See**: https://oxc.rs/docs/guide/usage/formatter/config-file-reference.html

Oxfmt options; `true` uses the toolchain defaults.

<a id="option-vite-lint"></a>

#### `lint`

- **Type**: `boolean | OxlintConfig`
- **See**: https://oxc.rs/docs/guide/usage/linter/config-file-reference.html

Oxlint options; `true` uses the toolchain defaults.

<a id="option-vite-enabled"></a>

#### `enabled`

- **Type**: `boolean`

Enable/disable this section (default: enabled when defined).

<a id="option-vite-regenerate"></a>

#### `regenerate`

- **Type**: `boolean`
- **Default**: `true`

Regenerate this section's managed files during `dbx sync`. When false, existing files are left untouched and are neither written nor drift-checked.

<a id="option-watch"></a>

### `watch`

- **Type**: `boolean | ToolchainWatchConfig`

Watch behaviour for `dbx watch`.

<a id="option-watch-debounce"></a>

#### `debounce`

- **Type**: `number`
- **Default**: `150`

Debounce window in ms.

<a id="option-watch-exclude"></a>

#### `exclude`

- **Type**: `string | Array<string>`

Glob(s) excluded from watching. Defaults to the common ignored paths (`node_modules`, `.dbx`, `dist`, `build`, ...).

<a id="option-watch-gitignore"></a>

#### `gitignore`

- **Type**: `boolean`
- **Default**: `true`

Also respect `.gitignore` files (root + nested) when watching.

<a id="option-watch-enabled"></a>

#### `enabled`

- **Type**: `boolean`

Enable/disable this section (default: enabled when defined).

<a id="option-watch-regenerate"></a>

#### `regenerate`

- **Type**: `boolean`
- **Default**: `true`

Regenerate this section's managed files during `dbx sync`. When false, existing files are left untouched and are neither written nor drift-checked.

<a id="option-sync"></a>

### `sync`

- **Type**: `boolean | ToolchainSyncConfig`

`dbx sync` behaviour (formatting of the generated managed files).

<a id="option-sync-format"></a>

#### `format`

- **Type**: `boolean | object`

Opt-in formatting of the managed files after generation. `true` uses the defaults, `false` disables it, and an object tunes `enabled`/`fix`/`command`/`exclude`.

<a id="option-sync-format-enabled"></a>

##### `enabled`

- **Type**: `boolean`

Format the managed files after writing them (default true once enabled).

<a id="option-sync-format-fix"></a>

##### `fix`

- **Type**: `boolean`

Rewrite the managed files with the formatter (default true). Set false to run the formatter in check mode instead.

<a id="option-sync-format-command"></a>

##### `command`

- **Type**: `string`

Override the formatter command. `{files}` expands to the managed files (space-separated); when it is absent the files are appended.

<a id="option-sync-format-exclude"></a>

##### `exclude`

- **Type**: `Array<string>`

Globs of managed files to leave unformatted (per-file opt-out).

<a id="option-sync-enabled"></a>

#### `enabled`

- **Type**: `boolean`

Enable/disable this section (default: enabled when defined).

<a id="option-sync-regenerate"></a>

#### `regenerate`

- **Type**: `boolean`
- **Default**: `true`

Regenerate this section's managed files during `dbx sync`. When false, existing files are left untouched and are neither written nor drift-checked.

<a id="option-logger"></a>

### `logger`

- **Type**: `boolean | ToolchainLoggerConfig`

Logging level, colours and prefix for toolchain output.

<a id="option-logger-level"></a>

#### `level`

- **Type**: `'debug' | 'info' | 'warn' | 'error' | 'silent'`
- **Default**: `"info"`

Minimum level to print.

<a id="option-logger-color"></a>

#### `color`

- **Type**: `boolean`
- **Default**: `true`

Force colours on/off; `--no-color` disables.

<a id="option-logger-name"></a>

#### `name`

- **Type**: `string`
- **Default**: `"dbx"`

Prefix non-indented lines with `<name>:`.

<a id="option-logger-suppress"></a>

#### `suppress`

- **Type**: `string | Array<string>`

Warning/error id, message substring, or `/regex/` to silence (single value or array).

<a id="option-logger-logger"></a>

#### `logger`

- **Type**: `object`

Custom `ToolchainLogger` implementation (TS/JS configs only; JSON cannot carry functions).

<a id="option-logger-logger-raw"></a>

##### `raw`

- **Required**
- **Type**: `(message?: string) => void`

Write raw stdout.

<a id="option-logger-logger-rawerror"></a>

##### `rawError`

- **Required**
- **Type**: `(message?: string) => void`

Write raw stderr.

<a id="option-logger-logger-write"></a>

##### `write`

- **Required**
- **Type**: `(channel: 'out' | 'err', text: string) => void`

Write to a specific output channel.

<a id="option-logger-logger-debug"></a>

##### `debug`

- **Required**
- **Type**: `(message?: string) => void`

Print a debug message.

<a id="option-logger-logger-info"></a>

##### `info`

- **Required**
- **Type**: `(message?: string) => void`

Print an info message.

<a id="option-logger-logger-success"></a>

##### `success`

- **Required**
- **Type**: `(message?: string) => void`

Print a success message.

<a id="option-logger-logger-warn"></a>

##### `warn`

- **Required**
- **Type**: `(message?: string, id?: string) => void`

Print a warning.

<a id="option-logger-logger-error"></a>

##### `error`

- **Required**
- **Type**: `(message?: string, id?: string) => void`

Print an error.

<a id="option-logger-enabled"></a>

#### `enabled`

- **Type**: `boolean`

Enable/disable this section (default: enabled when defined).

<a id="option-logger-regenerate"></a>

#### `regenerate`

- **Type**: `boolean`
- **Default**: `true`

Regenerate this section's managed files during `dbx sync`. When false, existing files are left untouched and are neither written nor drift-checked.

<a id="option-providers"></a>

### `providers`

- **Type**: `boolean | ToolchainProvidersConfig`

Provider command behaviour (eg. colour for the passthrough commands).

<a id="option-providers-color"></a>

#### `color`

- **Type**: `boolean`

Force provider command colours on/off (default: inherit the logger).

<a id="option-providers-enabled"></a>

#### `enabled`

- **Type**: `boolean`

Enable/disable this section (default: enabled when defined).

<a id="option-providers-regenerate"></a>

#### `regenerate`

- **Type**: `boolean`
- **Default**: `true`

Regenerate this section's managed files during `dbx sync`. When false, existing files are left untouched and are neither written nor drift-checked.

<a id="option-mcp"></a>

### `mcp`

- **Type**: `boolean | ToolchainMcpConfig`

Install the official dbx skill (and MCP helpers) into AI agent harnesses.

<a id="option-mcp-skills"></a>

#### `skills`

- **Type**: `boolean | ToolchainMcpSkillsConfig`

Install the official dbx skill into agent harnesses during `dbx sync`. Opt in by defining this section.

<a id="option-mcp-skills-agents"></a>

##### `agents`

- **Type**: `'claude' | 'codex' | 'vscode' | 'opencode' | 'pi' | 'custom' | Array<'claude' | 'codex' | 'vscode' | 'opencode' | 'pi' | 'custom'>`

Agent harness(es) to install into (default: every builtin provider). `custom` requires `dir`.

<a id="option-mcp-skills-scope"></a>

##### `scope`

- **Type**: `'project' | 'global'`
- **Default**: `"project"`

Write the skill into the project (default) or the user profile.

<a id="option-mcp-skills-dir"></a>

##### `dir`

- **Type**: `string`

Custom directory to write the skill into (with `agents: ['custom']`).

<a id="option-mcp-skills-force"></a>

##### `force`

- **Type**: `boolean`
- **Default**: `false`

Overwrite an existing skill file even when it looks locally modified (default: refresh outdated official skills only).

<a id="option-mcp-skills-enabled"></a>

##### `enabled`

- **Type**: `boolean`

Enable/disable this section (default: enabled when defined).

<a id="option-mcp-skills-regenerate"></a>

##### `regenerate`

- **Type**: `boolean`
- **Default**: `true`

Regenerate this section's managed files during `dbx sync`. When false, existing files are left untouched and are neither written nor drift-checked.

<a id="option-mcp-enabled"></a>

#### `enabled`

- **Type**: `boolean`

Enable/disable this section (default: enabled when defined).

<a id="option-mcp-regenerate"></a>

#### `regenerate`

- **Type**: `boolean`
- **Default**: `true`

Regenerate this section's managed files during `dbx sync`. When false, existing files are left untouched and are neither written nor drift-checked.

<a id="option-hooks"></a>

### `hooks`

- **Type**: `ToolchainHooks`

Lifecycle hooks (functions; TS/JS configs only). Return values are awaited.

<a id="option-hooks-afterload"></a>

#### `afterLoad`

- **Type**: `(info: { cwd: string; config: ToolchainConfig; tokens: Replacements; path?: string }) => Awaitable<void>`

Runs after the config is loaded and its tokens are resolved.

<a id="option-hooks-beforesync"></a>

#### `beforeSync`

- **Type**: `(ctx: SyncContext) => Awaitable<void>`

Runs once before the sync tasks.

<a id="option-hooks-beforetask"></a>

#### `beforeTask`

- **Type**: `(info: { task: SyncTask; ctx: SyncContext }) => Awaitable<void>`

Runs before each sync task.

<a id="option-hooks-aftertask"></a>

#### `afterTask`

- **Type**: `(info: { task: SyncTask; ctx: SyncContext; files?: ManagedFile[] }) => Awaitable<void>`

Runs after each sync task, with the files it produced (if any).

<a id="option-hooks-aftersync"></a>

#### `afterSync`

- **Type**: `(info: { cwd: string; config: ToolchainConfig; result: SyncSummary }) => Awaitable<void>`

Runs once after the sync tasks with the result summary.

<a id="option-hooks-beforeversion"></a>

#### `beforeVersion`

- **Type**: `(info: { cwd: string; version: string; previousVersion: string; changelog?: ChangelogConfig }) => Awaitable<void>`

Runs after the bump is planned and before `dbx changelog` writes versions/changelogs.

<a id="option-hooks-afterversion"></a>

#### `afterVersion`

- **Type**: `(info: { cwd: string; version: string; changelog?: ChangelogConfig }) => Awaitable<void>`

Runs after `dbx changelog` writes the new versions and changelogs.

<a id="option-hooks-onchange"></a>

#### `onChange`

- **Type**: `(info: { path?: string }) => Awaitable<void>`

Runs on every watch-triggered change.
