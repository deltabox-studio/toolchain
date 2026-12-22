---
title: cli-docs
outline: [2, 3, 4]
---

# cli-docs

## dbx CLI & TUI

CLI/TUI guide generated from the extended toolchain config schema. Shows install/usage details, full real-world CLI examples, scriptable commands with arguments/options/examples, interactive TUI views/keybindings and the CLI flags derived from the schema.

The deltabox CLI reads `dbx.config.*` (or the `dbx()` Vite plugin options) and manages sync, changelog/versioning, project scaffolding, watch mode, MCP integration and the interactive TUI. Every config leaf with `cli` metadata also becomes a CLI flag.

| CLI         | Value                                                                                                    |
| ----------- | -------------------------------------------------------------------------------------------------------- |
| **Binary**  | `dbx`                                                                                                    |
| **Version** | `3.3.0`                                                                                                  |
| **Usage**   | `dbx <command> [options]`                                                                                |
| **Install** | `npm install -D @deltabox/toolchain` `yarn add -D @deltabox/toolchain` `pnpm add -D @deltabox/toolchain` |
| **TUI**     | `dbx tui --config dbx.config.ts`                                                                         |

## Usage Examples

### First sync and validation

Generate/update every managed file from the full real-world dbx config and verify there is no drift.

```bash
# Validate and write managed files
dbx sync --config dbx.config.ts --verbose

# Re-check in CI without writing (exit code 1 on drift)
dbx sync --check --config dbx.config.ts
```

### Monorepo recursive sync

Sync every discovered workspace in dependency order, writing each workspace config plus the root files.

```bash
dbx projects --json > .dbx/projects.json
dbx sync --recursive --filter "@acme/*" --verbose
```

### Changelog and release preview

Preview the generated changelog and version bumps before writing, then run the full release pipeline.

```bash
dbx changelog --dry-run --from origin/main --to HEAD
dbx changelog --prerelease beta --write
```

### Scaffold a new workspace package

Create a new package inside the monorepo with the toolchain workspace template and catalog wiring.

```bash
dbx project init monorepo --name acme-platform --scope @acme --out .

dbx project init workspace \
  --name billing \
  --scope @acme \
  --root . \
  --dir packages/billing \
  --template application
```

### Serve MCP tools to AI agents

Expose project inspection, sync and template tools over MCP, or install the generated skill files into agent harnesses.

```bash
dbx mcp serve --transport stdio --config dbx.config.ts
dbx mcp install --agents claude,opencode,vscode
```

### Run the interactive TUI

Browse the project graph, run package tasks, inspect drift and watch live sync logs from the terminal UI.

```bash
dbx tui --config dbx.config.ts --project apps/web
```

## Commands

<a id="command-sync"></a>

### `dbx sync`

Run the enabled sync sections and write/update managed files (package.json, workflows, tsconfig, formatter/linter configs, catalogs, Vite shim, etc.).

**Usage:**

```bash
dbx sync [options]
```

**Aliases:** `s`

#### Options

| Flag                  | Type      | Required | Default | Description                                                       | Example |
| --------------------- | --------- | -------- | ------- | ----------------------------------------------------------------- | ------- |
| `--check`             | `boolean` | No       |         | Check for drift without writing; exits non-zero when out of date. |         |
| `--recursive`         | `boolean` | No       |         | Sync every discovered project/workspace in dependency order.      |         |
| `-c, --config <file>` | `string`  | No       |         | Explicit config file path (defaults to discovery).                |         |
| `--filter <pattern>`  | `string`  | No       |         | Only sync projects whose name/path matches the glob.              |         |
| `--verbose`           | `boolean` | No       |         | Print every task and written/removed file.                        |         |

#### Examples

##### Verify config in CI

Fail the build when generated files are stale.

```bash
dbx sync --check --config dbx.config.ts
```

##### Sync all workspaces

```bash
dbx sync --recursive --filter "@acme/*" --verbose
```

<a id="command-changelog"></a>

### `dbx changelog`

Generate/update `CHANGELOG.md`, bump versions and create prereleases from Conventional Commits.

**Usage:**

```bash
dbx changelog [options]
```

**Aliases:** `version`

#### Options

| Flag                | Type      | Required | Default | Description                                             | Example |
| ------------------- | --------- | -------- | ------- | ------------------------------------------------------- | ------- |
| `--dry-run`         | `boolean` | No       |         | Preview changelog and version bumps without writing.    |         |
| `--from <ref>`      | `string`  | No       |         | Start revision/tag for commit range.                    |         |
| `--to <ref>`        | `string`  | No       | `HEAD`  | End revision/tag for commit range.                      |         |
| `--prerelease <id>` | `string`  | No       |         | Write a prerelease for the given identifier (eg. beta). |         |
| `--write`           | `boolean` | No       |         | Apply the generated changelog/version files.            |         |

#### Examples

##### Preview release changes

```bash
dbx changelog --dry-run --from v3.2.0 --to HEAD
```

##### Create a beta prerelease

```bash
dbx changelog --prerelease beta --write
```

<a id="command-project-init"></a>

### `dbx project init`

Scaffold a monorepo root, workspace package or standalone project from the toolchain templates.

**Usage:**

```bash
dbx project init <type> [options]
```

#### Arguments

| Argument | Type                                                   | Required | Default | Description                                                                      | Example |
| -------- | ------------------------------------------------------ | -------- | ------- | -------------------------------------------------------------------------------- | ------- |
| `type`   | `'project' \| 'monorepo-root' \| 'monorepo-workspace'` | Yes      |         | Project template kind; `monorepo` and `workspace` are shorthand command aliases. |         |

#### Options

| Flag                | Type     | Required | Default | Description                                      | Example |
| ------------------- | -------- | -------- | ------- | ------------------------------------------------ | ------- |
| `--name <name>`     | `string` | No       |         | Unscoped package/project name.                   |         |
| `--scope <scope>`   | `string` | No       |         | Npm scope (eg. @acme).                           |         |
| `--out <dir>`       | `string` | No       | `.`     | Output directory.                                |         |
| `--dir <dir>`       | `string` | No       |         | Workspace directory inside an existing monorepo. |         |
| `--template <name>` | `string` | No       |         | Template id/name from builtin/custom sources.    |         |

#### Examples

##### Create a monorepo root

```bash
dbx project init monorepo --name acme-platform --scope @acme --out .
```

##### Add a workspace package

```bash
dbx project init workspace --name billing --scope @acme --root . --dir packages/billing
```

<a id="command-watch"></a>

### `dbx watch`

Sync once then watch config/schema inputs and re-run sync on changes.

**Usage:**

```bash
dbx watch [options]
```

#### Options

| Flag                  | Type     | Required | Default | Description                                   | Example |
| --------------------- | -------- | -------- | ------- | --------------------------------------------- | ------- |
| `-c, --config <file>` | `string` | No       |         | Config file to watch (defaults to discovery). |         |
| `--debounce <ms>`     | `number` | No       | `150`   | Debounce window before re-syncing.            |         |

#### Examples

##### Watch the monorepo config

```bash
dbx watch --config dbx.config.ts --debounce 200
```

<a id="command-mcp"></a>

### `dbx mcp`

Expose the public toolchain API over MCP or install the generated skill into AI agent harnesses.

**Usage:**

```bash
dbx mcp <serve|install> [options]
```

#### Arguments

| Argument | Type                   | Required | Default | Description                           | Example |
| -------- | ---------------------- | -------- | ------- | ------------------------------------- | ------- |
| `action` | `'serve' \| 'install'` | Yes      |         | Run the MCP server or install skills. |         |

#### Options

| Flag                 | Type                | Required | Default | Description                                                                  | Example |
| -------------------- | ------------------- | -------- | ------- | ---------------------------------------------------------------------------- | ------- |
| `--transport <kind>` | `'stdio' \| 'http'` | No       | `stdio` | MCP server transport.                                                        |         |
| `--agents <list>`    | `string`            | No       |         | Comma-separated agent targets (claude, codex, vscode, opencode, pi, custom). |         |
| `--dir <dir>`        | `string`            | No       |         | Target directory for custom agent installs.                                  |         |

#### Examples

##### Serve stdio MCP

```bash
dbx mcp serve --transport stdio
```

##### Install agent skills

```bash
dbx mcp install --agents claude,codex,opencode,vscode
```

<a id="command-tui"></a>

### `dbx tui`

Launch the interactive terminal UI for projects, tasks, managed files and live logs.

**Usage:**

```bash
dbx tui [options]
```

#### Options

| Flag                     | Type     | Required | Default | Description                    | Example |
| ------------------------ | -------- | -------- | ------- | ------------------------------ | ------- |
| `-c, --config <file>`    | `string` | No       |         | Config file to load.           |         |
| `--project <path\|name>` | `string` | No       |         | Preselect a workspace/project. |         |

#### Examples

##### Open the TUI

```bash
dbx tui --config dbx.config.ts
```

<a id="tui"></a>

## TUI

Interactive terminal dashboard for inspecting the project graph, running package tasks, checking managed-file drift and tailing sync logs without leaving the keyboard.

**Launch:** `dbx tui --config dbx.config.ts`

### Features

- Project graph explorer with dependency order and workspace metadata.
- Runnable tasks from package scripts and Vite+ `run.tasks`, with live output streaming.
- Managed file/drift inspector showing generated files and parents.
- Sync/task log pane with filterable output and error highlighting.

### Views

| View         | Keys           | Description                                                     |
| ------------ | -------------- | --------------------------------------------------------------- |
| **Projects** | `Tab`, `Enter` | Browse workspace packages and select one as the active context. |
| **Tasks**    | `Enter`, `r`   | List and run package tasks; follow live output in Logs.         |
| **Files**    | `o`, `d`       | Inspect managed files, open them or view drift diffs.           |
| **Logs**     | `/`, `f`       | Tail sync/task output and filter lines.                         |

### Keybindings

| Key          | Action                        | Context          | Description                                |
| ------------ | ----------------------------- | ---------------- | ------------------------------------------ |
| `Tab`        | Switch pane                   | Global           | Cycle Projects → Tasks → Files → Logs.     |
| `↑/↓ or j/k` | Move selection                | Lists            | Navigate rows in the focused pane.         |
| `/`          | Filter                        | Lists / Logs     | Fuzzy-filter the focused list or log view. |
| `Enter`      | Run selected task / open item | Projects / Tasks | Run the task or select the project.        |
| `s`          | Sync project                  | Projects         | Run sync for the selected project.         |
| `r`          | Reload                        | Global           | Reload the project graph and config.       |
| `?`          | Toggle help                   | Global           | Show all keybindings and shortcuts.        |
| `q`          | Quit                          | Global           | Exit the TUI cleanly.                      |

### TUI Examples

#### Launch the TUI for a workspace

Open directly in the `apps/web` project with config loaded.

```bash
dbx tui --config dbx.config.ts --project apps/web
```

#### Launch from a package script

```bash
yarn dbx tui --config dbx.config.ts
```

## Global Options

| Flag                  | Type                                                 | Required | Default         | Description                                 | Example |
| --------------------- | ---------------------------------------------------- | -------- | --------------- | ------------------------------------------- | ------- |
| `--no-color`          | `boolean`                                            | No       |                 | Disable ANSI colours in logs and tables.    |         |
| `--json`              | `boolean`                                            | No       |                 | Emit machine-readable JSON where supported. |         |
| `--log-level <level>` | `'debug' \| 'info' \| 'warn' \| 'error' \| 'silent'` | No       | `info`          | Minimum log level.                          |         |
| `--cwd <dir>`         | `string`                                             | No       | `process.cwd()` | Project root directory to operate from.     |         |

## Configuration Options

| Flag                                                                                                                                                              | Type                                                   | Env                                 | Default | Required | Description                                                                                                                                                                                | Example |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | ----------------------------------- | ------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------- |
| <a id="cli-flag-project-type"></a>[`--project-type`](/config/template-demos/config-docs#option-project-type)                                                      | `'monorepo-root' \| 'monorepo-workspace' \| 'project'` | `DBX_PROJECT_TYPE`                  |         | No       | The project kind (detected when omitted).                                                                                                                                                  |         |
| <a id="cli-flag-project-name"></a>[`--project-name`](/config/template-demos/config-docs#option-project-name)                                                      | `string`                                               | `DBX_PROJECT_NAME`                  |         | No       | The unscoped project name (written as `<scope>/<name>`).                                                                                                                                   |         |
| <a id="cli-flag-project-scope"></a>[`--project-scope`](/config/template-demos/config-docs#option-project-scope)                                                   | `string`                                               | `DBX_PROJECT_SCOPE`                 |         | No       | The npm scope, eg. `@org`.                                                                                                                                                                 |         |
| <a id="cli-flag-project-author"></a>[`--project-author`](/config/template-demos/config-docs#option-project-author)                                                | `string`                                               | `DBX_PROJECT_AUTHOR`                |         | No       | Package author (`package.json` `author`).                                                                                                                                                  |         |
| <a id="cli-flag-project-license"></a>[`--project-license`](/config/template-demos/config-docs#option-project-license)                                             | `string`                                               | `DBX_PROJECT_LICENSE`               |         | No       | SPDX license id (`package.json` `license`).                                                                                                                                                |         |
| <a id="cli-flag-project-homepage"></a>[`--project-homepage`](/config/template-demos/config-docs#option-project-homepage)                                          | `string`                                               | `DBX_PROJECT_HOMEPAGE`              |         | No       | Project homepage (`package.json` `homepage`).                                                                                                                                              |         |
| <a id="cli-flag-project-repo"></a>[`--project-repo`](/config/template-demos/config-docs#option-project-repo)                                                      | `string`                                               | `DBX_PROJECT_REPO`                  |         | No       | Repository URL (`package.json` `repository`). For a workspace it also resolves to the workspace path (`repository.directory`).                                                             |         |
| <a id="cli-flag-project-nodeversion"></a>[`--project-node-version`](/config/template-demos/config-docs#option-project-nodeversion)                                | `string`                                               | `DBX_PROJECT_NODEVERSION`           |         | No       | Node version for CI/templates, eg. `22` (not `package.json` `engines`).                                                                                                                    |         |
| <a id="cli-flag-project-packagemanager"></a>[`--project-package-manager`](/config/template-demos/config-docs#option-project-packagemanager)                       | `string`                                               | `DBX_PROJECT_PACKAGEMANAGER`        | `yarn`  | No       | Package manager name, written as `<name>@<version>`.                                                                                                                                       |         |
| <a id="cli-flag-project-packagemanagerversion"></a>[`--project-package-manager-version`](/config/template-demos/config-docs#option-project-packagemanagerversion) | `string`                                               | `DBX_PROJECT_PACKAGEMANAGERVERSION` |         | No       | Package manager version, eg. `4.17.1`.                                                                                                                                                     |         |
| <a id="cli-flag-project-description"></a>[`--project-description`](/config/template-demos/config-docs#option-project-description)                                 | `string`                                               | `DBX_PROJECT_DESCRIPTION`           |         | No       | One-line description (`package.json` `description`).                                                                                                                                       |         |
| <a id="cli-flag-project-inherit"></a>[`--project-inherit`](/config/template-demos/config-docs#option-project-inherit)                                             | `boolean`                                              | `DBX_PROJECT_INHERIT`               | `true`  | No       | Inherit the parent project metadata. Set false to keep this project metadata independent of the root config (other sections still merge normally).                                         |         |
| <a id="cli-flag-project-manageconfigless"></a>[`--project-manage-configless`](/config/template-demos/config-docs#option-project-manageconfigless)                 | `boolean`                                              | `DBX_PROJECT_MANAGECONFIGLESS`      | `false` | No       | Manage projects that have no dbx.config.* of their own by inheriting the nearest ancestor config. Disabled by default so configless projects are never touched unless explicitly opted in. |         |
