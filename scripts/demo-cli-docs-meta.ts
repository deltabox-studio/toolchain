/** Docs metadata for the cli-docs template demo (CLI + TUI usage). */

import type { ConfigDocsMeta } from '@deltabox/toolchain/config';

export const cliDocsMeta: ConfigDocsMeta = {
    template: 'cli-docs',
    title: 'dbx CLI & TUI',
    summary:
        'CLI/TUI guide generated from the extended toolchain config schema. Shows install/usage details, full real-world CLI examples, scriptable commands with arguments/options/examples, interactive TUI views/keybindings and the CLI flags derived from the schema.',
    apiVersion: 'v3.3',
    tags: ['CLI', 'TUI'],
    configDocsUrl: '/config/template-demos/config-docs',
    links: {
        'config-docs': '/config/template-demos/config-docs',
        'fetch-docs': '/config/template-demos/fetch-docs',
        'code-docs': '/config/template-demos/code-docs',
    },
    cli: {
        bin: 'dbx',
        version: '3.3.0',
        usage: 'dbx <command> [options]',
        install: [
            'npm install -D @deltabox/toolchain',
            'yarn add -D @deltabox/toolchain',
            'pnpm add -D @deltabox/toolchain',
        ],
        description:
            'The deltabox CLI reads `dbx.config.*` (or the `dbx()` Vite plugin options) and manages sync, changelog/versioning, project scaffolding, watch mode, MCP integration and the interactive TUI. Every config leaf with `cli` metadata also becomes a CLI flag.',
        examples: [
            {
                title: 'First sync and validation',
                description:
                    'Generate/update every managed file from the full real-world dbx config and verify there is no drift.',
                code: `# Validate and write managed files
dbx sync --config dbx.config.ts --verbose

# Re-check in CI without writing (exit code 1 on drift)
dbx sync --check --config dbx.config.ts`,
            },
            {
                title: 'Monorepo recursive sync',
                description:
                    'Sync every discovered workspace in dependency order, writing each workspace config plus the root files.',
                code: `dbx projects --json > .dbx/projects.json
dbx sync --recursive --filter "@acme/*" --verbose`,
            },
            {
                title: 'Changelog and release preview',
                description:
                    'Preview the generated changelog and version bumps before writing, then run the full release pipeline.',
                code: `dbx changelog --dry-run --from origin/main --to HEAD
dbx changelog --prerelease beta --write`,
            },
            {
                title: 'Scaffold a new workspace package',
                description:
                    'Create a new package inside the monorepo with the toolchain workspace template and catalog wiring.',
                code: `dbx project init monorepo --name acme-platform --scope @acme --out .

dbx project init workspace \\
  --name billing \\
  --scope @acme \\
  --root . \\
  --dir packages/billing \\
  --template application`,
            },
            {
                title: 'Serve MCP tools to AI agents',
                description:
                    'Expose project inspection, sync and template tools over MCP, or install the generated skill files into agent harnesses.',
                code: `dbx mcp serve --transport stdio --config dbx.config.ts
dbx mcp install --agents claude,opencode,vscode`,
            },
            {
                title: 'Run the interactive TUI',
                description:
                    'Browse the project graph, run package tasks, inspect drift and watch live sync logs from the terminal UI.',
                code: `dbx tui --config dbx.config.ts --project apps/web`,
            },
        ],
        options: [
            {
                flag: '--no-color',
                type: 'boolean',
                description: 'Disable ANSI colours in logs and tables.',
            },
            {
                flag: '--json',
                type: 'boolean',
                description: 'Emit machine-readable JSON where supported.',
            },
            {
                flag: '--log-level <level>',
                type: "'debug' | 'info' | 'warn' | 'error' | 'silent'",
                default: 'info',
                description: 'Minimum log level.',
            },
            {
                flag: '--cwd <dir>',
                type: 'string',
                default: 'process.cwd()',
                description: 'Project root directory to operate from.',
            },
        ],
        commands: [
            {
                name: 'sync',
                usage: 'dbx sync [options]',
                aliases: ['s'],
                description:
                    'Run the enabled sync sections and write/update managed files (package.json, workflows, tsconfig, formatter/linter configs, catalogs, Vite shim, etc.).',
                options: [
                    {
                        flag: '--check',
                        type: 'boolean',
                        description:
                            'Check for drift without writing; exits non-zero when out of date.',
                    },
                    {
                        flag: '--recursive',
                        type: 'boolean',
                        description: 'Sync every discovered project/workspace in dependency order.',
                    },
                    {
                        flag: '--config <file>',
                        short: '-c',
                        type: 'string',
                        description: 'Explicit config file path (defaults to discovery).',
                    },
                    {
                        flag: '--filter <pattern>',
                        type: 'string',
                        description: 'Only sync projects whose name/path matches the glob.',
                    },
                    {
                        flag: '--verbose',
                        type: 'boolean',
                        description: 'Print every task and written/removed file.',
                    },
                ],
                examples: [
                    {
                        title: 'Verify config in CI',
                        description: 'Fail the build when generated files are stale.',
                        code: 'dbx sync --check --config dbx.config.ts',
                    },
                    {
                        title: 'Sync all workspaces',
                        code: 'dbx sync --recursive --filter "@acme/*" --verbose',
                    },
                ],
            },
            {
                name: 'changelog',
                usage: 'dbx changelog [options]',
                aliases: ['version'],
                description:
                    'Generate/update `CHANGELOG.md`, bump versions and create prereleases from Conventional Commits.',
                options: [
                    {
                        flag: '--dry-run',
                        type: 'boolean',
                        description: 'Preview changelog and version bumps without writing.',
                    },
                    {
                        flag: '--from <ref>',
                        type: 'string',
                        description: 'Start revision/tag for commit range.',
                    },
                    {
                        flag: '--to <ref>',
                        type: 'string',
                        default: 'HEAD',
                        description: 'End revision/tag for commit range.',
                    },
                    {
                        flag: '--prerelease <id>',
                        type: 'string',
                        description: 'Write a prerelease for the given identifier (eg. beta).',
                    },
                    {
                        flag: '--write',
                        type: 'boolean',
                        description: 'Apply the generated changelog/version files.',
                    },
                ],
                examples: [
                    {
                        title: 'Preview release changes',
                        code: 'dbx changelog --dry-run --from v3.2.0 --to HEAD',
                    },
                    {
                        title: 'Create a beta prerelease',
                        code: 'dbx changelog --prerelease beta --write',
                    },
                ],
            },
            {
                name: 'project init',
                usage: 'dbx project init <type> [options]',
                description:
                    'Scaffold a monorepo root, workspace package or standalone project from the toolchain templates.',
                args: [
                    {
                        name: 'type',
                        type: "'project' | 'monorepo-root' | 'monorepo-workspace'",
                        required: true,
                        description:
                            'Project template kind; `monorepo` and `workspace` are shorthand command aliases.',
                    },
                ],
                options: [
                    {
                        flag: '--name <name>',
                        type: 'string',
                        description: 'Unscoped package/project name.',
                    },
                    {
                        flag: '--scope <scope>',
                        type: 'string',
                        description: 'Npm scope (eg. @acme).',
                    },
                    {
                        flag: '--out <dir>',
                        type: 'string',
                        default: '.',
                        description: 'Output directory.',
                    },
                    {
                        flag: '--dir <dir>',
                        type: 'string',
                        description: 'Workspace directory inside an existing monorepo.',
                    },
                    {
                        flag: '--template <name>',
                        type: 'string',
                        description: 'Template id/name from builtin/custom sources.',
                    },
                ],
                examples: [
                    {
                        title: 'Create a monorepo root',
                        code: 'dbx project init monorepo --name acme-platform --scope @acme --out .',
                    },
                    {
                        title: 'Add a workspace package',
                        code: 'dbx project init workspace --name billing --scope @acme --root . --dir packages/billing',
                    },
                ],
            },
            {
                name: 'watch',
                usage: 'dbx watch [options]',
                description:
                    'Sync once then watch config/schema inputs and re-run sync on changes.',
                options: [
                    {
                        flag: '--config <file>',
                        short: '-c',
                        type: 'string',
                        description: 'Config file to watch (defaults to discovery).',
                    },
                    {
                        flag: '--debounce <ms>',
                        type: 'number',
                        default: 150,
                        description: 'Debounce window before re-syncing.',
                    },
                ],
                examples: [
                    {
                        title: 'Watch the monorepo config',
                        code: 'dbx watch --config dbx.config.ts --debounce 200',
                    },
                ],
            },
            {
                name: 'mcp',
                usage: 'dbx mcp <serve|install> [options]',
                description:
                    'Expose the public toolchain API over MCP or install the generated skill into AI agent harnesses.',
                args: [
                    {
                        name: 'action',
                        type: "'serve' | 'install'",
                        required: true,
                        description: 'Run the MCP server or install skills.',
                    },
                ],
                options: [
                    {
                        flag: '--transport <kind>',
                        type: "'stdio' | 'http'",
                        default: 'stdio',
                        description: 'MCP server transport.',
                    },
                    {
                        flag: '--agents <list>',
                        type: 'string',
                        description:
                            'Comma-separated agent targets (claude, codex, vscode, opencode, pi, custom).',
                    },
                    {
                        flag: '--dir <dir>',
                        type: 'string',
                        description: 'Target directory for custom agent installs.',
                    },
                ],
                examples: [
                    {
                        title: 'Serve stdio MCP',
                        code: 'dbx mcp serve --transport stdio',
                    },
                    {
                        title: 'Install agent skills',
                        code: 'dbx mcp install --agents claude,codex,opencode,vscode',
                    },
                ],
            },
            {
                name: 'tui',
                usage: 'dbx tui [options]',
                description:
                    'Launch the interactive terminal UI for projects, tasks, managed files and live logs.',
                options: [
                    {
                        flag: '--config <file>',
                        short: '-c',
                        type: 'string',
                        description: 'Config file to load.',
                    },
                    {
                        flag: '--project <path|name>',
                        type: 'string',
                        description: 'Preselect a workspace/project.',
                    },
                ],
                examples: [
                    {
                        title: 'Open the TUI',
                        code: 'dbx tui --config dbx.config.ts',
                    },
                ],
            },
        ],
        tui: {
            command: 'dbx tui',
            launch: 'dbx tui --config dbx.config.ts',
            description:
                'Interactive terminal dashboard for inspecting the project graph, running package tasks, checking managed-file drift and tailing sync logs without leaving the keyboard.',
            features: [
                'Project graph explorer with dependency order and workspace metadata.',
                'Runnable tasks from package scripts and Vite+ `run.tasks`, with live output streaming.',
                'Managed file/drift inspector showing generated files and parents.',
                'Sync/task log pane with filterable output and error highlighting.',
            ],
            views: [
                {
                    name: 'Projects',
                    keys: ['Tab', 'Enter'],
                    description: 'Browse workspace packages and select one as the active context.',
                },
                {
                    name: 'Tasks',
                    keys: ['Enter', 'r'],
                    description: 'List and run package tasks; follow live output in Logs.',
                },
                {
                    name: 'Files',
                    keys: ['o', 'd'],
                    description: 'Inspect managed files, open them or view drift diffs.',
                },
                {
                    name: 'Logs',
                    keys: ['/', 'f'],
                    description: 'Tail sync/task output and filter lines.',
                },
            ],
            keys: [
                {
                    key: 'Tab',
                    action: 'Switch pane',
                    context: 'Global',
                    description: 'Cycle Projects → Tasks → Files → Logs.',
                },
                {
                    key: '↑/↓ or j/k',
                    action: 'Move selection',
                    context: 'Lists',
                    description: 'Navigate rows in the focused pane.',
                },
                {
                    key: '/',
                    action: 'Filter',
                    context: 'Lists / Logs',
                    description: 'Fuzzy-filter the focused list or log view.',
                },
                {
                    key: 'Enter',
                    action: 'Run selected task / open item',
                    context: 'Projects / Tasks',
                    description: 'Run the task or select the project.',
                },
                {
                    key: 's',
                    action: 'Sync project',
                    context: 'Projects',
                    description: 'Run sync for the selected project.',
                },
                {
                    key: 'r',
                    action: 'Reload',
                    context: 'Global',
                    description: 'Reload the project graph and config.',
                },
                {
                    key: '?',
                    action: 'Toggle help',
                    context: 'Global',
                    description: 'Show all keybindings and shortcuts.',
                },
                {
                    key: 'q',
                    action: 'Quit',
                    context: 'Global',
                    description: 'Exit the TUI cleanly.',
                },
            ],
            examples: [
                {
                    title: 'Launch the TUI for a workspace',
                    description: 'Open directly in the `apps/web` project with config loaded.',
                    code: 'dbx tui --config dbx.config.ts --project apps/web',
                },
                {
                    title: 'Launch from a package script',
                    code: 'yarn dbx tui --config dbx.config.ts',
                },
            ],
        },
    },
};
