---
title: fetch-docs
outline: [2, 3, 4]
---

# fetch-docs

## dbx.config

Fetch-style GraphQL API reference generated from the toolchain Zod schema extended with demo-only docs metadata. Shows the GraphQL endpoint/query/variables, auth, parameters, per-status response bodies, API versions, multi-language code tabs (curl, fetch, Python) and full real-world configuration examples.

- **API Versions:** `v3`, `v3.3`
- **Tags:** `Config`, `GraphQL`
- **Operation ID:** `applyDbxConfig`
- **Base URL:** `https://api.deltabox.studio`

## Endpoint

```http
POST https://api.deltabox.studio/graphql
```

## Authentication

- **bearer** in header `Authorization` (env `DBX_TOKEN`) - Use a deltabox API token with config sync scope.

## Request Parameters

| Name                                                        | In      | Type                                                        | Required | Default | Description                                                    | Example         |
| ----------------------------------------------------------- | ------- | ----------------------------------------------------------- | -------- | ------- | -------------------------------------------------------------- | --------------- |
| <a id="param-workspace"></a>[`workspace`](#param-workspace) | graphql | [`String!`](https://graphql.org/learn/schema/#scalar-types) | Yes      |         | Workspace/project selector passed as a GraphQL variable.       | `acme-platform` |
| <a id="param-config"></a>[`config`](#param-config)          | graphql | [`DbxConfigInput!`](/config/template-demos/config-docs)     | Yes      |         | Full toolchain configuration payload (see full example below). |                 |
| <a id="param-dryrun"></a>[`dryRun`](#param-dryrun)          | graphql | [`Boolean`](https://graphql.org/learn/schema/#scalar-types) | No       | `false` | Validate without writing managed files.                        |                 |

## GraphQL Request

```graphql
mutation ApplyDbxConfig($workspace: String!, $config: DbxConfigInput!, $dryRun: Boolean = false) {
    applyDbxConfig(workspace: $workspace, config: $config, dryRun: $dryRun) {
        synced
        applied {
            section
            files
        }
        warnings {
            section
            message
        }
    }
}
```

### Variables

```json
{
    "workspace": "acme-platform",
    "dryRun": false,
    "config": {
        "enabled": true,
        "project": {
            "type": "monorepo-root",
            "name": "acme-platform",
            "scope": "@acme",
            "author": "Acme Engineering <engineering@acme.example>",
            "license": "MIT",
            "homepage": "https://acme.example/platform",
            "repo": "https://github.com/acme/platform",
            "nodeVersion": "22",
            "packageManager": "yarn",
            "packageManagerVersion": "4.17.1",
            "description": "Acme platform monorepo: web, API, docs and shared packages."
        },
        "ci": {
            "ci": true,
            "changelog": true,
            "release": true,
            "issues": true,
            "sync": true,
            "dependabot": true
        },
        "changelog": {
            "commitlint": {
                "scopes": ["api", "web", "docs", "tooling"]
            },
            "versioning": {
                "target": "individual"
            },
            "vscode": true
        },
        "fmt": {
            "vscode": true,
            "oxc": {
                "semi": true,
                "singleQuote": true,
                "trailingComma": "all",
                "printWidth": 100
            }
        },
        "lint": {
            "vscode": true,
            "oxc": true
        },
        "tsconfig": {
            "refs": true,
            "aliases": true,
            "composite": true,
            "auto": true
        },
        "loader": {
            "tsconfig": true
        },
        "templates": {
            "sources": [
                {
                    "type": "local",
                    "locate": "./templates",
                    "kind": "application"
                }
            ]
        },
        "registry": {
            "templates": {
                "allow": ["https://github.com/acme/**", "*.acme.example"],
                "deny": ["https://*.untrusted.example/**"]
            },
            "providers": {
                "allow": ["https://registry.npmjs.org/**"]
            }
        },
        "catalogs": {
            "packages": {
                "typescript": "^5.9.0",
                "vitest": "^4.0.0",
                "zod": "^4.0.0",
                "vite-plus": "^0.1.0"
            },
            "named": {
                "react": {
                    "react": "^19.0.0",
                    "react-dom": "^19.0.0"
                }
            }
        },
        "vite": {
            "config": "vite.config.ts",
            "shim": "runtime",
            "fmt": {
                "semi": true,
                "singleQuote": true
            },
            "lint": true,
            "test": {
                "include": ["**/*.test.ts"]
            }
        },
        "watch": {
            "enabled": true,
            "debounce": 150,
            "gitignore": true
        },
        "sync": {
            "enabled": true,
            "format": {
                "enabled": true,
                "fix": true
            }
        },
        "logger": {
            "enabled": true,
            "level": "info",
            "color": true,
            "name": "dbx"
        },
        "providers": {
            "enabled": true,
            "color": true
        },
        "mcp": {
            "enabled": true,
            "skills": true
        },
        "docsDemo": {
            "enabled": true,
            "label": "docs-demo"
        }
    }
}
```

## Code Examples

::: code-group

```bash [curl]
# dbx.config.json contains the full toolchain config (see the Variables
# block above or the Full Config example below).
CONFIG=$(cat dbx.config.json)

QUERY='mutation ApplyDbxConfig($workspace: String!, $config: DbxConfigInput!, $dryRun: Boolean = false) {
  applyDbxConfig(workspace: $workspace, config: $config, dryRun: $dryRun) {
    synced
    applied { section files }
    warnings { section message }
  }
}'

curl --request POST \
  --url "https://api.deltabox.studio/graphql" \
  --header "Authorization: Bearer $DBX_TOKEN" \
  --header "Content-Type: application/json" \
  --data "{\"query\":$(jq -Rs . <<<"$QUERY"),\"variables\":{\"workspace\":\"acme-platform\",\"dryRun\":false,\"config\":$CONFIG}}"
```

```ts [TypeScript]
import config from './dbx.config.json' with { type: 'json' };

const query = `mutation ApplyDbxConfig(
  $workspace: String!
  $config: DbxConfigInput!
  $dryRun: Boolean = false
) {
  applyDbxConfig(workspace: $workspace, config: $config, dryRun: $dryRun) {
    synced
    applied {
      section
      files
    }
    warnings {
      section
      message
    }
  }
}`;

const response = await fetch('https://api.deltabox.studio/graphql', {
    method: 'POST',
    headers: {
        Authorization: `Bearer ${process.env.DBX_TOKEN}`,
        'Content-Type': 'application/json',
    },
    body: JSON.stringify({
        query,
        variables: {
            workspace: 'acme-platform',
            dryRun: false,
            config: config.toolchain,
        },
    }),
});
const { data, errors } = await response.json();
```

```python [Python]
import json, os, requests

with open("dbx.config.json") as file:
    config = json.load(file)["toolchain"]

query = """
mutation ApplyDbxConfig(
  $workspace: String!
  $config: DbxConfigInput!
  $dryRun: Boolean = false
) {
  applyDbxConfig(workspace: $workspace, config: $config, dryRun: $dryRun) {
    synced
    applied {
      section
      files
    }
    warnings {
      section
      message
    }
  }
}
"""

response = requests.post(
    "https://api.deltabox.studio/graphql",
    headers={"Authorization": f"Bearer {os.environ['DBX_TOKEN']}"},
    json={
        "query": query,
        "variables": {
            "workspace": "acme-platform",
            "dryRun": False,
            "config": config,
        },
    },
)
print(response.json())
```

:::

## Responses

| Status | Meaning           | Description                                               |
| ------ | ----------------- | --------------------------------------------------------- |
| `200`  | OK                | Configuration applied and managed files generated         |
| `400`  | Bad Request       | Validation errors in the GraphQL variables/config payload |
| `401`  | Unauthorized      | Missing or invalid bearer token                           |
| `429`  | Too Many Requests | Rate limit exceeded                                       |

### 200 Configuration applied and managed files generated

```json
{
    "data": {
        "applyDbxConfig": {
            "synced": true,
            "applied": [
                {
                    "section": "project",
                    "files": ["package.json"]
                },
                {
                    "section": "ci",
                    "files": [".github/workflows/ci.yml", ".github/workflows/changelog.yml"]
                },
                {
                    "section": "fmt",
                    "files": [".oxfmtrc.json", "vite.config.ts"]
                },
                {
                    "section": "lint",
                    "files": [".oxlintrc.json", "vite.config.ts"]
                },
                {
                    "section": "tsconfig",
                    "files": ["tsconfig.json", "tsconfig.workspaces.json"]
                },
                {
                    "section": "catalogs",
                    "files": ["yarn.config.cjs", ".yarnrc.yml"]
                }
            ],
            "warnings": []
        }
    }
}
```

### 400 Validation errors in the GraphQL variables/config payload

```json
{
    "errors": [
        {
            "message": "Invalid configuration: toolchain.ci.release must be a boolean",
            "path": ["applyDbxConfig", "config", "ci", "release"],
            "extensions": {
                "code": "BAD_USER_INPUT"
            }
        }
    ]
}
```

### 401 Missing or invalid bearer token

```json
{
    "errors": [
        {
            "message": "Unauthorized",
            "extensions": {
                "code": "UNAUTHENTICATED"
            }
        }
    ]
}
```

### 429 Rate limit exceeded

```json
{
    "errors": [
        {
            "message": "Too many requests; retry after 60s",
            "extensions": {
                "code": "RATE_LIMITED",
                "retryAfter": 60
            }
        }
    ]
}
```

## Configuration Options

| Name                                                                                                                      | Type                                                                                                                            | Required | Default | Env / CLI                                                               | Description                                                                                                                                                                                | Example |
| ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | -------- | ------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------- |
| <a id="option-enabled"></a>[`enabled`](#option-enabled)                                                                   | `boolean \| { disabled?: boolean; scope: 'global' \| '`[`workspace`](#param-workspace)`' }`                                     | No       | `{}`    |                                                                         | Enable/disable the toolchain. The shorthand is workspace-scoped; the object form is reserved for APIs and the VS Code extension.                                                           |         |
| <a id="option-project-type"></a>[`project.type`](#option-project-type)                                                    | `'monorepo-root' \| 'monorepo-`[`workspace`](#param-workspace)`' \| 'project'`                                                  | No       |         | `DBX_PROJECT_TYPE / --project-type`                                     | The project kind (detected when omitted).                                                                                                                                                  |         |
| <a id="option-project-regenerate"></a>[`project.regenerate`](#option-project-regenerate)                                  | `boolean`                                                                                                                       | No       |         | `DBX_PROJECT_REGENERATE`                                                | Regenerate this section's managed files during `dbx sync`. When false, existing files are left untouched and are neither written nor drift-checked.                                        |         |
| <a id="option-project-name"></a>[`project.name`](#option-project-name)                                                    | `string`                                                                                                                        | No       |         | `DBX_PROJECT_NAME / --project-name`                                     | The unscoped project name (written as `<scope>/<name>`).                                                                                                                                   |         |
| <a id="option-project-scope"></a>[`project.scope`](#option-project-scope)                                                 | `string`                                                                                                                        | No       |         | `DBX_PROJECT_SCOPE / --project-scope`                                   | The npm scope, eg. `@org`.                                                                                                                                                                 |         |
| <a id="option-project-author"></a>[`project.author`](#option-project-author)                                              | `string`                                                                                                                        | No       |         | `DBX_PROJECT_AUTHOR / --project-author`                                 | Package author (`package.json` `author`).                                                                                                                                                  |         |
| <a id="option-project-license"></a>[`project.license`](#option-project-license)                                           | `string`                                                                                                                        | No       |         | `DBX_PROJECT_LICENSE / --project-license`                               | SPDX license id (`package.json` `license`).                                                                                                                                                |         |
| <a id="option-project-homepage"></a>[`project.homepage`](#option-project-homepage)                                        | `string`                                                                                                                        | No       |         | `DBX_PROJECT_HOMEPAGE / --project-homepage`                             | Project homepage (`package.json` `homepage`).                                                                                                                                              |         |
| <a id="option-project-repo"></a>[`project.repo`](#option-project-repo)                                                    | `string`                                                                                                                        | No       |         | `DBX_PROJECT_REPO / --project-repo`                                     | Repository URL (`package.json` `repository`). For a workspace it also resolves to the workspace path (`repository.directory`).                                                             |         |
| <a id="option-project-nodeversion"></a>[`project.nodeVersion`](#option-project-nodeversion)                               | `string`                                                                                                                        | No       |         | `DBX_PROJECT_NODEVERSION / --project-node-version`                      | Node version for CI/templates, eg. `22` (not `package.json` `engines`).                                                                                                                    |         |
| <a id="option-project-packagemanager"></a>[`project.packageManager`](#option-project-packagemanager)                      | `string`                                                                                                                        | No       | `yarn`  | `DBX_PROJECT_PACKAGEMANAGER / --project-package-manager`                | Package manager name, written as `<name>@<version>`.                                                                                                                                       |         |
| <a id="option-project-packagemanagerversion"></a>[`project.packageManagerVersion`](#option-project-packagemanagerversion) | `string`                                                                                                                        | No       |         | `DBX_PROJECT_PACKAGEMANAGERVERSION / --project-package-manager-version` | Package manager version, eg. `4.17.1`.                                                                                                                                                     |         |
| <a id="option-project-description"></a>[`project.description`](#option-project-description)                               | `string`                                                                                                                        | No       |         | `DBX_PROJECT_DESCRIPTION / --project-description`                       | One-line description (`package.json` `description`).                                                                                                                                       |         |
| <a id="option-project-inherit"></a>[`project.inherit`](#option-project-inherit)                                           | `boolean`                                                                                                                       | No       | `true`  | `DBX_PROJECT_INHERIT / --project-inherit`                               | Inherit the parent project metadata. Set false to keep this project metadata independent of the root config (other sections still merge normally).                                         |         |
| <a id="option-project-manageconfigless"></a>[`project.manageConfigless`](#option-project-manageconfigless)                | `boolean`                                                                                                                       | No       | `false` | `DBX_PROJECT_MANAGECONFIGLESS / --project-manage-configless`            | Manage projects that have no dbx.config.* of their own by inheriting the nearest ancestor config. Disabled by default so configless projects are never touched unless explicitly opted in. |         |
| <a id="option-ci"></a>[`ci`](#option-ci)                                                                                  | `boolean \| ToolchainCiConfig`                                                                                                  | No       | `{}`    | `--ci`                                                                  | GitHub Actions workflows to generate (CI, release, issues, changelog, sync).                                                                                                               |         |
| <a id="option-changelog"></a>[`changelog`](#option-changelog)                                                             | `boolean \| ChangelogConfig`                                                                                                    | No       | `{}`    | `--changelog`                                                           | Manual changelog pipeline options for `dbx changelog`, the VS Code actions and the API. `ci.changelog` inherits these options.                                                             |         |
| <a id="option-fmt"></a>[`fmt`](#option-fmt)                                                                               | `boolean \| ToolchainFmtConfig`                                                                                                 | No       | `{}`    | `--fmt`                                                                 | Formatter configuration: Oxc/Biome options, editor defaults and tools.                                                                                                                     |         |
| <a id="option-lint"></a>[`lint`](#option-lint)                                                                            | `boolean \| ToolchainLintConfig`                                                                                                | No       | `{}`    | `--lint`                                                                | Linter configuration: Oxc/Biome/ESLint options and editor defaults.                                                                                                                        |         |
| <a id="option-tsconfig"></a>[`tsconfig`](#option-tsconfig)                                                                | `boolean \| ToolchainTsconfigConfig`                                                                                            | No       | `{}`    | `--tsconfig`                                                            | Workspace tsconfig generation (path aliases + project references).                                                                                                                         |         |
| <a id="option-loader"></a>[`loader`](#option-loader)                                                                      | `boolean \| ToolchainLoaderConfig`                                                                                              | No       | `{}`    | `--loader`                                                              | How `dbx.config.*` files are imported (tsconfig discovery).                                                                                                                                |         |
| <a id="option-templates"></a>[`templates`](#option-templates)                                                             | `boolean \| ToolchainTemplatesConfig`                                                                                           | No       | `{}`    | `--templates`                                                           | Template sources / scaffolding.                                                                                                                                                            |         |
| <a id="option-registry"></a>[`registry`](#option-registry)                                                                | `boolean \| ToolchainRegistryConfig`                                                                                            | No       | `{}`    | `--registry`                                                            | Allow/deny host and path globs for template/provider registries.                                                                                                                           |         |
| <a id="option-catalogs"></a>[`catalogs`](#option-catalogs)                                                                | `boolean \| ToolchainCatalogsConfig`                                                                                            | No       | `{}`    | `--catalogs`                                                            | Package catalogs written to the package manager catalog file (`catalog:`).                                                                                                                 |         |
| <a id="option-vite"></a>[`vite`](#option-vite)                                                                            | `boolean \| ToolchainViteConfig`                                                                                                | No       | `{}`    | `--vite`                                                                | The full Vite+ config; `dbx sync` writes the root `vite.config.ts` from it.                                                                                                                |         |
| <a id="option-watch"></a>[`watch`](#option-watch)                                                                         | `boolean \| ToolchainWatchConfig`                                                                                               | No       | `{}`    | `--watch`                                                               | Watch behaviour for `dbx watch`.                                                                                                                                                           |         |
| <a id="option-sync"></a>[`sync`](#option-sync)                                                                            | `boolean \| ToolchainSyncConfig`                                                                                                | No       | `{}`    | `--sync`                                                                | `dbx sync` behaviour (formatting of the generated managed files).                                                                                                                          |         |
| <a id="option-logger"></a>[`logger`](#option-logger)                                                                      | `boolean \| ToolchainLoggerConfig`                                                                                              | No       | `{}`    | `--logger`                                                              | Logging level, colours and prefix for toolchain output.                                                                                                                                    |         |
| <a id="option-providers"></a>[`providers`](#option-providers)                                                             | `boolean \| ToolchainProvidersConfig`                                                                                           | No       | `{}`    | `--providers`                                                           | Provider command behaviour (eg. colour for the passthrough commands).                                                                                                                      |         |
| <a id="option-mcp"></a>[`mcp`](#option-mcp)                                                                               | `boolean \| ToolchainMcpConfig`                                                                                                 | No       | `{}`    | `--mcp`                                                                 | Install the official dbx skill (and MCP helpers) into AI agent harnesses.                                                                                                                  |         |
| <a id="option-hooks-afterload"></a>[`hooks.afterLoad`](#option-hooks-afterload)                                           | `(info: { cwd: string;` [`config`](#param-config)`: ToolchainConfig; tokens: Replacements; path?: string }) => Awaitable<void>` | No       | `{}`    | `--hooks-after-load`                                                    | Runs after the config is loaded and its tokens are resolved.                                                                                                                               |         |
| <a id="option-hooks-beforesync"></a>[`hooks.beforeSync`](#option-hooks-beforesync)                                        | `(ctx: SyncContext) => Awaitable<void>`                                                                                         | No       | `{}`    | `--hooks-before-sync`                                                   | Runs once before the sync tasks.                                                                                                                                                           |         |
| <a id="option-hooks-beforetask"></a>[`hooks.beforeTask`](#option-hooks-beforetask)                                        | `(info: { task: SyncTask; ctx: SyncContext }) => Awaitable<void>`                                                               | No       | `{}`    | `--hooks-before-task`                                                   | Runs before each sync task.                                                                                                                                                                |         |
| <a id="option-hooks-aftertask"></a>[`hooks.afterTask`](#option-hooks-aftertask)                                           | `(info: { task: SyncTask; ctx: SyncContext; files?: ManagedFile[] }) => Awaitable<void>`                                        | No       | `{}`    | `--hooks-after-task`                                                    | Runs after each sync task, with the files it produced (if any).                                                                                                                            |         |
| <a id="option-hooks-aftersync"></a>[`hooks.afterSync`](#option-hooks-aftersync)                                           | `(info: { cwd: string;` [`config`](#param-config)`: ToolchainConfig; result: SyncSummary }) => Awaitable<void>`                 | No       | `{}`    | `--hooks-after-sync`                                                    | Runs once after the sync tasks with the result summary.                                                                                                                                    |         |
| <a id="option-hooks-beforeversion"></a>[`hooks.beforeVersion`](#option-hooks-beforeversion)                               | `(info: { cwd: string; version: string; previousVersion: string; changelog?: ChangelogConfig }) => Awaitable<void>`             | No       | `{}`    | `--hooks-before-version`                                                | Runs after the bump is planned and before `dbx changelog` writes versions/changelogs.                                                                                                      |         |
| <a id="option-hooks-afterversion"></a>[`hooks.afterVersion`](#option-hooks-afterversion)                                  | `(info: { cwd: string; version: string; changelog?: ChangelogConfig }) => Awaitable<void>`                                      | No       | `{}`    | `--hooks-after-version`                                                 | Runs after `dbx changelog` writes the new versions and changelogs.                                                                                                                         |         |
| <a id="option-hooks-onchange"></a>[`hooks.onChange`](#option-hooks-onchange)                                              | `(info: { path?: string }) => Awaitable<void>`                                                                                  | No       | `{}`    | `--hooks-on-change`                                                     | Runs on every watch-triggered change.                                                                                                                                                      |         |
| <a id="option-docsdemo"></a>[`docsDemo`](#option-docsdemo)                                                                | `boolean \| { enabled?: boolean; label?: string }`                                                                              | No       | `{}`    | `--docs-demo`                                                           | Demo-only docs section added by the extended toolchain schema (not part of the official `toolchainConfigSchema`).                                                                          |         |

## Examples

### Full Config

```json
{
    "toolchain": {
        "enabled": true,
        "project": {
            "type": "monorepo-root",
            "name": "acme-platform",
            "scope": "@acme",
            "author": "Acme Engineering <engineering@acme.example>",
            "license": "MIT",
            "homepage": "https://acme.example/platform",
            "repo": "https://github.com/acme/platform",
            "nodeVersion": "22",
            "packageManager": "yarn",
            "packageManagerVersion": "4.17.1",
            "description": "Acme platform monorepo: web, API, docs and shared packages."
        },
        "ci": {
            "ci": true,
            "changelog": true,
            "release": true,
            "issues": true,
            "sync": true,
            "dependabot": true
        },
        "changelog": {
            "commitlint": {
                "scopes": ["api", "web", "docs", "tooling"]
            },
            "versioning": {
                "target": "individual"
            },
            "vscode": true
        },
        "fmt": {
            "vscode": true,
            "oxc": {
                "semi": true,
                "singleQuote": true,
                "trailingComma": "all",
                "printWidth": 100
            }
        },
        "lint": {
            "vscode": true,
            "oxc": true
        },
        "tsconfig": {
            "refs": true,
            "aliases": true,
            "composite": true,
            "auto": true
        },
        "loader": {
            "tsconfig": true
        },
        "templates": {
            "sources": [
                {
                    "type": "local",
                    "locate": "./templates",
                    "kind": "application"
                }
            ]
        },
        "registry": {
            "templates": {
                "allow": ["https://github.com/acme/**", "*.acme.example"],
                "deny": ["https://*.untrusted.example/**"]
            },
            "providers": {
                "allow": ["https://registry.npmjs.org/**"]
            }
        },
        "catalogs": {
            "packages": {
                "typescript": "^5.9.0",
                "vitest": "^4.0.0",
                "zod": "^4.0.0",
                "vite-plus": "^0.1.0"
            },
            "named": {
                "react": {
                    "react": "^19.0.0",
                    "react-dom": "^19.0.0"
                }
            }
        },
        "vite": {
            "config": "vite.config.ts",
            "shim": "runtime",
            "fmt": {
                "semi": true,
                "singleQuote": true
            },
            "lint": true,
            "test": {
                "include": ["**/*.test.ts"]
            }
        },
        "watch": {
            "enabled": true,
            "debounce": 150,
            "gitignore": true
        },
        "sync": {
            "enabled": true,
            "format": {
                "enabled": true,
                "fix": true
            }
        },
        "logger": {
            "enabled": true,
            "level": "info",
            "color": true,
            "name": "dbx"
        },
        "providers": {
            "enabled": true,
            "color": true
        },
        "mcp": {
            "enabled": true,
            "skills": true
        },
        "docsDemo": {
            "enabled": true,
            "label": "docs-demo"
        }
    }
}
```

### Sync Result

```json
{
    "data": {
        "applyDbxConfig": {
            "synced": true,
            "applied": [
                {
                    "section": "project",
                    "files": ["package.json"]
                },
                {
                    "section": "ci",
                    "files": [".github/workflows/ci.yml", ".github/workflows/changelog.yml"]
                },
                {
                    "section": "fmt",
                    "files": [".oxfmtrc.json", "vite.config.ts"]
                },
                {
                    "section": "lint",
                    "files": [".oxlintrc.json", "vite.config.ts"]
                },
                {
                    "section": "tsconfig",
                    "files": ["tsconfig.json", "tsconfig.workspaces.json"]
                },
                {
                    "section": "catalogs",
                    "files": ["yarn.config.cjs", ".yarnrc.yml"]
                }
            ],
            "warnings": []
        }
    }
}
```

### Validation Error

```json
{
    "errors": [
        {
            "message": "Invalid configuration: toolchain.ci.release must be a boolean",
            "path": ["applyDbxConfig", "config", "ci", "release"],
            "extensions": {
                "code": "BAD_USER_INPUT"
            }
        }
    ]
}
```
