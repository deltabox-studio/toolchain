import { extensionManifest } from '../manifest/index.js';
import type { CommandId, PromptAction } from '../types/index.js';

/** Every VS Code action, grouped by the CLI area it covers. */
export function actionGroups(): PromptAction[] {
    return [
        // General
        action(
            'general.cliHelp',
            'Show CLI help message',
            'General',
            extensionManifest.getCommand('cliHelp').command,
            'Run `dbx -H`.'
        ),
        action(
            'general.cliVersion',
            'Show CLI version',
            'General',
            extensionManifest.getCommand('cliVersion').command,
            'Run `dbx --version`.'
        ),
        action(
            'general.extensionVersion',
            'Show VS Code Extension version',
            'General',
            extensionManifest.getCommand('extensionVersion').command,
            'Run `dbx version --json`.'
        ),

        // Changelog
        action(
            'changelog.generate',
            'Generate changelog',
            'Changelog',
            extensionManifest.getCommand('changelog').command,
            'Run the changelog pipeline.'
        ),
        action(
            'changelog.dryRun',
            'Preview changelog (dry run)',
            'Changelog',
            extensionManifest.getCommand('changelogDryRun').command,
            'Write CHANGELOG.proposed.md without touching the tree.'
        ),
        action(
            'changelog.format',
            'Format changelogs',
            'Changelog',
            extensionManifest.getCommand('changelogFormat').command,
            'Regroup existing changelog entries.'
        ),
        action(
            'changelog.releaseNotes',
            'Extract release notes',
            'Changelog',
            extensionManifest.getCommand('changelogReleaseNotes').command,
            'Print the notes for a released version.'
        ),
        action(
            'changelog.workflow',
            'Run workflow',
            'Changelog',
            extensionManifest.getCommand('runWorkflow').command,
            'Trigger one or more generated workflows.'
        ),

        // CI
        action(
            'ci.configs',
            'Generate configs',
            'CI',
            extensionManifest.getCommand('generateConfigs').command,
            'Regenerate env/types/schema/docs artifacts.'
        ),
        action(
            'ci.runWorkflow',
            'Run CI workflow',
            'CI',
            extensionManifest.getCommand('runWorkflow').command,
            'Trigger the generated CI workflow.'
        ),

        // Cleanup
        action(
            'cleanup.build',
            'Clean build artifacts',
            'Cleanup',
            extensionManifest.getCommand('cleanup').command,
            'Remove dist/ and *.tsbuildinfo.'
        ),
        action(
            'cleanup.reset',
            'Reset tooling',
            'Cleanup',
            extensionManifest.getCommand('resetToolchain').command,
            'Remove generated files and the manifest.'
        ),

        // MCP
        action(
            'mcp.install',
            'Install MCP server',
            'MCP',
            extensionManifest.getCommand('installMcp').command,
            'Install the dbx MCP server.'
        ),
        action(
            'mcp.skills',
            'Install official skill',
            'MCP',
            extensionManifest.getCommand('installSkills').command,
            'Install the official dbx docs skill for an AI agent.'
        ),
        action(
            'mcp.list',
            'List MCP installations',
            'MCP',
            extensionManifest.getCommand('mcpList').command,
            'Show where the MCP server is installed.'
        ),
        action(
            'mcp.serve',
            'Serve MCP',
            'MCP',
            extensionManifest.getCommand('mcpServe').command,
            'Start the MCP stdio server.'
        ),

        // Migrate
        action(
            'migrate.run',
            'Migrate tooling',
            'Migrate',
            extensionManifest.getCommand('migrate').command,
            'Migrate Biome/ESLint/Prettier/Dprint config.'
        ),
        action(
            'migrate.list',
            'List migrations',
            'Migrate',
            extensionManifest.getCommand('migrateList').command,
            'Show available migrations.'
        ),

        // Pack
        action(
            'pack.cleanup',
            'Clean build artifacts',
            'Pack',
            extensionManifest.getCommand('cleanup').command,
            'Run `dbx cleanup`.'
        ),
        // Project
        action(
            'project.init',
            'Initialize project',
            'Project',
            extensionManifest.getCommand('projectInit').command,
            'Scaffold a single-package project.'
        ),
        action(
            'project.workspace',
            'Initialize workspace',
            'Project',
            extensionManifest.getCommand('projectInitWorkspace').command,
            'Scaffold a monorepo workspace package.'
        ),
        action(
            'project.monorepo',
            'Initialize monorepo',
            'Project',
            extensionManifest.getCommand('projectInitMonorepo').command,
            'Scaffold a monorepo root.'
        ),
        action(
            'project.scaffold',
            'Scaffold project',
            'Project',
            extensionManifest.getCommand('scaffold').command,
            'Scaffold from a builtin/custom template.'
        ),
        action(
            'project.vite',
            'Create Vite+ project',
            'Project',
            extensionManifest.getCommand('createVite').command,
            'Scaffold a Vite+ application.'
        ),
        action(
            'project.config',
            'Project config',
            'Project',
            extensionManifest.getCommand('projectConfig').command,
            'Run `dbx project config`.'
        ),

        // Providers
        action(
            'providers.add',
            'Add provider',
            'Providers',
            extensionManifest.getCommand('providers.add').command,
            'Add a provider registry entry.'
        ),
        action(
            'providers.refresh',
            'Refresh providers',
            'Providers',
            extensionManifest.getCommand('providers.refresh').command,
            'Reload the provider list.'
        ),

        // Registries
        action(
            'registries.new',
            'New registry',
            'Registries',
            extensionManifest.getCommand('registry.new').command,
            'Create a registry entry.'
        ),
        action(
            'registries.remove',
            'Remove registry',
            'Registries',
            extensionManifest.getCommand('registry.remove').command,
            'Remove a registry entry.'
        ),

        // Sync
        action(
            'sync.all',
            'Sync all',
            'Sync',
            extensionManifest.getCommand('syncAll').command,
            'Run `dbx sync --recursive`.'
        ),
        action(
            'sync.active',
            'Sync active project',
            'Sync',
            extensionManifest.getCommand('sync').command,
            'Sync the active project.'
        ),
        action(
            'sync.check',
            'Check sync',
            'Sync',
            extensionManifest.getCommand('syncCheck').command,
            'Run `dbx sync --check`.'
        ),
        action(
            'sync.tsconfig',
            'Sync tsconfig',
            'Sync',
            extensionManifest.getCommand('tsconfig').command,
            'Regenerate workspace tsconfigs.'
        ),
        action(
            'sync.fmt',
            'Format project',
            'Sync',
            extensionManifest.getCommand('fmt').command,
            'Run the detected formatter.'
        ),
        action(
            'sync.lint',
            'Lint project',
            'Sync',
            extensionManifest.getCommand('lint').command,
            'Run the detected linter.'
        ),
        action(
            'sync.toggle',
            'Toggle auto-sync',
            'Sync',
            extensionManifest.getCommand('toggle').command,
            'Enable or disable auto-sync.'
        ),

        // Templates
        action(
            'templates.add',
            'Add template',
            'Templates',
            extensionManifest.getCommand('templateAdd').command,
            'Register a local template.'
        ),
        action(
            'templates.remove',
            'Remove template',
            'Templates',
            extensionManifest.getCommand('templateRemove').command,
            'Remove a registered template.'
        ),
        action(
            'templates.create',
            'Create from template',
            'Templates',
            extensionManifest.getCommand('templates.create').command,
            'Scaffold from a template.'
        ),
        action(
            'templates.info',
            'Template info',
            'Templates',
            extensionManifest.getCommand('templates.info').command,
            'Show a template manifest.'
        ),
        action(
            'templates.refresh',
            'Refresh templates',
            'Templates',
            extensionManifest.getCommand('templates.refresh').command,
            'Reload the template list.'
        ),
        action(
            'templates.list',
            'List templates',
            'Templates',
            extensionManifest.getCommand('templates.list').command,
            'Run `dbx template list`.'
        ),
        action(
            'templates.registry',
            'Template registry',
            'Templates',
            extensionManifest.getCommand('templates.registry').command,
            'Run `dbx template registry`.'
        ),
        action(
            'templates.source',
            'Template source',
            'Templates',
            extensionManifest.getCommand('templates.source').command,
            'Run `dbx source`.'
        ),

        // Tools
        action(
            'tools.dbxSource',
            'Choose dbx source',
            'Tools',
            extensionManifest.getCommand('chooseDbxSource').command,
            'Pick which dbx binary the extension uses.'
        ),
        action(
            'tools.version',
            'Select dbx version',
            'Tools',
            extensionManifest.getCommand('selectVersion').command,
            'Pin the toolchain version.'
        ),
        action(
            'tools.refresh',
            'Refresh projects',
            'Tools',
            extensionManifest.getCommand('refresh').command,
            'Rediscover projects.'
        ),
        action(
            'tools.refreshFiles',
            'Refresh tracked files',
            'Tools',
            extensionManifest.getCommand('refreshFiles').command,
            'Reload the managed-file view.'
        ),
        action(
            'tools.vite',
            'Run Vite+ command',
            'Tools',
            extensionManifest.getCommand('runVite').command,
            'Run a Vite+ command.'
        ),
        action(
            'tools.projects',
            'Discover projects',
            'Tools',
            extensionManifest.getCommand('projects').command,
            'Run `dbx projects`.'
        ),
        action(
            'tools.providers',
            'List providers',
            'Tools',
            extensionManifest.getCommand('providersList').command,
            'Run `dbx providers`.'
        ),
        action(
            'tools.watch',
            'Watch and sync',
            'Tools',
            extensionManifest.getCommand('watch').command,
            'Start `dbx watch` (long-running).'
        ),
        action(
            'tools.enable',
            'Enable toolchain',
            'Tools',
            extensionManifest.getCommand('enable').command,
            'Run `dbx enable`.'
        ),
        action(
            'tools.disable',
            'Disable toolchain',
            'Tools',
            extensionManifest.getCommand('disable').command,
            'Run `dbx disable`.'
        ),
        action(
            'tools.state',
            'Show enabled state',
            'Tools',
            extensionManifest.getCommand('state').command,
            'Run `dbx enabled --json`.'
        ),
    ];
}

function action(
    id: string,
    label: string,
    group: string,
    command: CommandId,
    description?: string
): PromptAction {
    return { id, label, group, command, ...(description ? { description } : {}) };
}

/** Group actions for the Actions tree (sorted groups; sorted actions). */
export function groupedActions(): { group: string; actions: PromptAction[] }[] {
    const groups = new Map<string, PromptAction[]>();
    for (const entry of actionGroups()) {
        const list = groups.get(entry.group) ?? [];
        list.push(entry);
        groups.set(entry.group, list);
    }
    return [...groups.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([group, actions]) => ({
            group,
            actions: actions.sort((a, b) => a.label.localeCompare(b.label)),
        }));
}
