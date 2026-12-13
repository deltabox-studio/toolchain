# MCP (Model Context Protocol)

`@deltabox/toolchain` ships an MCP server that exposes the dbx APIs to AI
harnesses and editors. It is a dependency-free stdio server, so it works with
any MCP client and does not pull the MCP SDK into your project.

```sh
dbx mcp serve
```

The server exposes one tool per public dbx capability:

| Tool                 | Runs                                                         |
| -------------------- | ------------------------------------------------------------ |
| `dbx_sync`           | `dbx sync` (with `check`, `recursive`, `configless`, `only`) |
| `dbx_projects`       | `dbx projects`                                               |
| `dbx_providers`      | `dbx providers`                                              |
| `dbx_templates`      | `dbx template list`                                          |
| `dbx_template_info`  | `dbx template info`                                          |
| `dbx_changelog`      | `dbx changelog`                                              |
| `dbx_migrate`        | `dbx migrate` (preview unless `write`)                       |
| `dbx_project_config` | `dbx project config`                                         |
| `dbx_tsconfig`       | `dbx tsconfig`                                               |
| `dbx_workflow`       | `dbx workflow`                                               |
| `dbx_run`            | an allowlisted `dbx` command                                 |

Every tool runs the project's own resolved `dbx` binary, so the MCP surface
always matches the CLI version the project pins. Plugin-mode projects work
without a `dbx.config.*` (the server reads the `dbx()` Vite plugin options).

## Install

```sh
dbx mcp install --provider claude
dbx mcp install --provider vscode --scope global
dbx mcp install --provider custom --dir ./tools/mcp
```

`dbx mcp list` prints the builtin providers and the exact files each one writes:

| Provider   | Project config       | Skill / instructions                            |
| ---------- | -------------------- | ----------------------------------------------- |
| `claude`   | `.mcp.json`          | `.claude/skills/deltabox/SKILL.md`              |
| `codex`    | `.codex/config.toml` | `.codex/skills/deltabox/SKILL.md`               |
| `vscode`   | `.vscode/mcp.json`   | `.github/instructions/deltabox.instructions.md` |
| `opencode` | `opencode.json`      | `.opencode/skills/deltabox/SKILL.md`            |
| `pi`       | `.pi/mcp.json`       | `.pi/skills/deltabox/SKILL.md`                  |
| `custom`   | `<dir>/mcp.json`     | `<dir>/deltabox/SKILL.md`                       |

`--scope global` writes to the provider's user profile instead
(`~/.claude.json`, `~/.codex/config.toml`, `~/.config/opencode/opencode.json`,
...). `--no-skills` writes only the MCP config, and `--json` prints the exact
paths that were written.

`--dir` is only valid with `--provider custom`; passing it for a builtin provider
is rejected. A relative custom `--dir` (and a relative `--cwd`) is resolved
against the current working directory / the effective `--cwd` root.

The VS Code extension exposes the same flow from **Install MCP server + skill...**
(and the Home view's Quick Actions).

## Skills

`dbx skills` installs the **official dbx toolchain skill** without the MCP
server. The skill is documentation-only: it tells the agent to read
[`https://toolchain.dbx.studio/llms.txt`](https://toolchain.dbx.studio/llms.txt)
and follow the relevant docs page before answering or editing files. It also
tells the agent to inspect the project first:

- `dbx.config.*` / `vite.config.*` (with the `dbx()` plugin) and
  `.vscode/settings.json` (`deltabox.toolchain.enabled`) to see whether the
  toolchain is enabled.
- `.dbx/toolchain/projects.json` for the project graph and config locations, and
  `.dbx/toolchain/manifest.json` for managed files.
- The enabled `toolchain` sections, so conventions such as commitlint/changelog
  commit messages are respected.

The skill also covers the toolchain feature areas even when a request does not
mention dbx: `ci`, config, changelogs/versioning, formatting/linting, `tsconfig`,
catalogs, templates, providers, MCP/skills and migrations. It tells agents to
load the skill once before the first commit in a batch and reuse it for the
rest. Use Conventional Commits when the user prefers them or the project
configures commitlint, default to a subject-only commit unless the user asks for
a description, keep the message within the repository's commit length limits,
wrap references such as `npm`, `src/index.ts` and `--json` in backticks, and
prefer a message file (`git commit -F`) over inline shell strings to avoid BOMs
and shell escaping. It also makes clear that dbx
commands are only used when the project actually uses the toolchain and is
enabled; the commit guidance applies regardless.

```sh
dbx skills                                  # list the install status per agent
dbx skills --official                       # install for every builtin agent
dbx skills --official --provider claude     # one agent
dbx skills --official --provider vscode --scope global
dbx skills --official --provider custom --dir ./tools/agent
dbx skills --official --force               # rewrite even a local edit
```

Installs are idempotent and content-aware: an up-to-date file is left untouched,
an outdated official skill (different contents written before the current
release) is refreshed, and a file written after the release is treated as a local
edit and preserved unless `--force` is passed. `dbx skills` reports `outdated`
and `modified` files, and its JSON includes each file's `updatedAt` write time.
`--json` prints the status or write results. `--dir` is only valid with `--provider custom`, and a relative
`--dir` is resolved against the effective `--cwd` root.

### Automatic installation

Opt in through `toolchain.mcp.skills`; `dbx sync` (and `dbx watch`) then adds the
skill wherever it is missing:

```ts
export default defineConfig({
    toolchain: {
        mcp: {
            skills: {
                agents: ['claude', 'vscode'],
                scope: 'project',
            },
        },
    },
});
```

| Option    | Meaning                                                         |
| --------- | --------------------------------------------------------------- |
| `agents`  | Agent id or ids (default: every builtin provider).              |
| `scope`   | `project` (default) or `global`.                                |
| `dir`     | Custom directory (with `agents: ['custom']`).                   |
| `force`   | Overwrite existing files (default: `false`).                    |
| `enabled` | Set `false` to keep the section configured but stop installing. |

The skill paths mirror the MCP provider table above, using the
`deltabox-toolchain` stem (for example
`.claude/skills/deltabox-toolchain/SKILL.md`). The VS Code extension adds an
**Install official skill...** prompt action alongside the MCP installer.

### Programmatic API

```ts
import {
    checkSkill,
    installOfficialSkill,
    installSkill,
    resolveMcpSkillsConfig,
} from '@deltabox/toolchain/mcp';

checkSkill({ agent: 'claude', cwd }); // { path, exists, outdated, customized, updatedAt }
installOfficialSkill({ agent: 'claude', cwd }); // installs or refreshes an outdated skill
installSkill({ agent: 'vscode', scope: 'global', force: true });
resolveMcpSkillsConfig(config); // the configured agents/scope, or undefined
```
