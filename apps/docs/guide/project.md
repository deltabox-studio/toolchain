# Project

The `project` section is a package's **canonical metadata**. It is the single
place to declare who a package is, and it does three jobs:

1. **Defines `package.json` fields.** On `dbx sync`, the fields the section
   defines are written into the project's `package.json` (everything else is left
   untouched).
2. **Feeds the <code v-pre>{{ token }}</code> replacements.** Every template
   (workflows, tsconfigs, `biome.json`, READMEs, ...) reads these values.
3. **Drives scaffolding.** `dbx project init*` uses the section as its defaults
   (and `project.type` picks the kind of project to generate).

```ts [dbx.config.ts]
export default defineConfig({
    toolchain: {
        project: {
            type: 'monorepo-root',
            name: 'myapp',
            scope: '@org',
            author: 'Myapp Inc. <hello@myapp.dev>',
            license: 'MIT',
            homepage: 'https://myapp.dev',
            repo: 'https://github.com/myapp/myapp',
            description: 'The myapp monorepo',
            nodeVersion: '22',
            packageManager: 'yarn',
            packageManagerVersion: '4.17.1',
        },
    },
});
```

## `package.json` mapping

A sync writes only the fields the config **defines**; a field you omit is never
touched. The mapping:

| `project` field  | `package.json` field | Notes                                              |
| ---------------- | -------------------- | -------------------------------------------------- |
| `name` + `scope` | `name`               | `@org/app` when a scope is set, else `app`.        |
| `description`    | `description`        |                                                    |
| `author`         | `author`             |                                                    |
| `license`        | `license`            |                                                    |
| `homepage`       | `homepage`           |                                                    |
| `repo`           | `repository`         | `{ type: 'git', url }` (+ `directory`, see below). |
| `packageManager` | `packageManager`     | `yarn@4.17.1` when `packageManagerVersion` is set. |
| `type`           | —                    | Project kind for detection/scaffolding.            |
| `nodeVersion`    | —                    | Node version for CI/templates (not `engines`).     |

`nodeVersion` is intentionally **not** written to `engines`: it is the Node
version the generated workflows run on (`node-version: '{{nodeVersion}}'`), which
is a different concern from the published `engines.node` range.

## Workspace inheritance

A non-root `dbx.config.*` is merged over the nearest ancestor config (see
[Configuration → Nested configs](/guide/config/nested-configs)). Tooling
sections are strictly opt-in for nested configs; `project` metadata is the
exception because it is metadata, not a task section. For `project`
specifically:

- **Identity fields are never inherited**: `name`, `scope`, `description` and
  `type` are per-project. A workspace keeps its own values, falling back to its
  `package.json` for `name`/`scope`/`description`, and is still detected from its
  own files — a root `project` never renames or rescopes a workspace. The scope
  therefore comes from the workspace's own `package.json` name (eg.
  `@org/web`); an unscoped name stays unscoped unless the workspace config sets
  `scope`.
- **Shared metadata is inherited** (`author`, `license`, `homepage`, `repo`,
  `packageManager`, ...), so those `package.json` values and replacement tokens
  stay shared.
- **`inherit: false`** opts out entirely: the project keeps only its own `project`
  and ignores the parent's (useful for an unrelated package inside the tree).
- **`manageConfigless: true`** opts into managing projects that have no
  `dbx.config.*` of their own. It is repository-scoped (set it on the root
  config) and is **disabled by default**: configless projects are discovered
  but never synced or generated for unless you opt in. See
  [Configless projects](/guide/config/nested-configs#configless-projects).

```ts [packages/web/dbx.config.ts]
export default defineConfig({
    toolchain: {
        // `name`/`scope` are identity; here the scope comes from the package's
        // `@org/web` name. `author`/`license`/`repo` still inherit from the root.
        project: { name: 'web' },
        // ...
    },
});
```

### `repo` resolves to the workspace path

For a non-root project, `repo` also resolves to the workspace's location in the
repository, written as `repository.directory`:

```json [package.json]
{
    "repository": {
        "type": "git",
        "url": "https://github.com/myapp/myapp",
        "directory": "packages/web"
    }
}
```

The directory is computed relative to the repository root, exactly like npm
expects for a monorepo workspace. The root is the first match of:

1. the nearest ancestor with a `.git`;
2. the nearest ancestor with a `dbx.config.*`;
3. the nearest ancestor workspace root (a `package.json` with `workspaces`, or a
   `pnpm-workspace.yaml`).

Some build environments copy the source without `.git`, for example deploy
platforms such as Railway. If none of these roots is found there, the
`repository.directory` already in the committed `package.json` is kept. The
regenerated file then matches the committed one, so the CI check for
up-to-date files still passes.

## When the section is absent

If `project` is not defined, nothing is written to `package.json` — and the
replacement tokens fall back to the project's **own `package.json`** values
(`name`/`scope` from `name`, plus `description`, `author`, `license`, `homepage`,
`repository`, `engines.node`, `packageManager`). So a repo with no `project`
section still generates correct tokens from its existing metadata.

## Scaffolding

`dbx project init`, `dbx project init monorepo` and
`dbx project init workspace` read `project` as their defaults, and:

- **`name`** comes from `--name`, or from `project.name` when the scaffold writes
  **into** the current project. A scaffold `--out` elsewhere never inherits the
  parent project's name — it uses the target directory's basename instead (pass
  `--name` to override). A workspace always needs an explicit `--name` (the
  root's name is not the workspace name).
- **Names, scopes and workspace dirs are validated** before any file is written:
  a `--name` (or a name derived from the `--out` basename) must be a lowercase npm
  package name, a `--scope` must look like `@scope`, and workspace `--dir`
  segments must be valid package-name segments.
- **`--type` must be valid** (`project`, `monorepo-root` or `monorepo-workspace`)
  when passed explicitly; an invalid value is rejected. `dbx project config
  --type` validates it the same way before writing any config. A `project.type`
  in the config still drives `dbx sync` detection, but scaffolding deliberately
  ignores it (a scaffold launched from a monorepo root must not tag a workspace
  with the root's type).

```sh
dbx project init --name my-app --scope @org --type project --out ./my-app
dbx project init monorepo --name myapp --scope @org --out .
dbx project init monorepo --name myapp --scope @org --example --out .
dbx project init workspace --name web --root . --dir packages/web
```

The scaffolded `dbx.config.ts` spells the resolved `project` fields out, so a
generated project is self-describing from day one. Existing files in the output
directory are never overwritten (pass `--force` to replace them), and a scaffold
refuses to write outside its output directory.

A nested `project init` below a root that already has `.oxfmtrc.json` /
`.oxlintrc.json` skips its own Oxc files and `fmt.oxc` / `lint.oxc` opt-ins, so it
uses the root formatting/linting setup.

Pass `--package-manager <pm>` (`yarn` default, or `pnpm` / `npm` / `bun`) to
choose the manager the scaffold targets.

## Package manager and catalogs

The scaffold and `dbx sync` write a **catalog** (`package -> version range`) into
the file the package manager reads it from, so dependencies can be declared with
`catalog:`:

| Manager | Catalog file          | Notes                                        |
| ------- | --------------------- | -------------------------------------------- |
| `yarn`  | `.yarnrc.yml`         | `catalog:` / `catalogs:` (default + named).  |
| `pnpm`  | `pnpm-workspace.yaml` | `catalog:` / `catalogs:`.                    |
| `bun`   | `package.json`        | `workspaces.catalog`.                        |
| `npm`   | —                     | No catalog support; dependencies are pinned. |

Scaffolding resolves the manager from the `packageManager` input, writes the
catalog of the packages the project depends on, and **opts into it in the
generated `dbx.config.*`**, so `dbx sync` owns the file. To manage catalogs in an
existing project, add a `catalogs` section (see
[Package catalogs](/guide/catalogs)):

```ts [dbx.config.ts]
export default defineConfig({
    toolchain: {
        project: { packageManager: 'yarn' },
        catalogs: {
            packages: { react: '^19.0.0', lodash: '^4.17.21' },
            named: { legacy: { react: '^18.0.0' } },
        },
    },
});
```

`dbx sync` writes (and keeps in sync) `catalog:` / `catalogs:` in `.yarnrc.yml`
(Yarn) or `pnpm-workspace.yaml` (pnpm). A catalog file is only written when it is
absent or already toolchain-managed (it carries a marker comment); a hand-written
one is left untouched. Bun catalogs live in `package.json` and npm has no catalog
support — both emit a warning.

## Programmatic API

```ts
import { projectFromPackageJson, projectToPackageJson, projectSyncTask } from '@deltabox/toolchain';

// Seed a config from an existing package.json.
const project = projectFromPackageJson(require('./package.json'));

// Map the defined fields onto package.json fields.
const pkgFields = projectToPackageJson(project, { directory: 'packages/web' });

// The sync task itself.
projectSyncTask();
```

| Export                        | Description                                                         |
| ----------------------------- | ------------------------------------------------------------------- |
| `projectFromPackageJson(pkg)` | Derive project metadata from a `package.json`.                      |
| `projectToPackageJson(p, o?)` | Map defined project fields onto `package.json` fields.              |
| `projectSyncTask()`           | The sync task that applies the `project` section to `package.json`. |
