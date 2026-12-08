import * as vscode from 'vscode';

import { chooseDbxSource, selectVersion, workspaceRoots } from '../cli/index.js';
import { extensionManifest } from '../manifest/index.js';
import type {
    CommandServices,
    DbxSource,
    Project,
    ProviderCommandNode,
    ProviderNode,
    RegistryItemNode,
    Template,
} from '../types/index.js';

/** Register every contributed `deltabox.toolchain.*` command. */
export function registerCommands(deps: CommandServices): vscode.Disposable[] {
    const chooseSource = (): Promise<DbxSource | undefined> => chooseDbxSource(deps.context);

    return [
        vscode.commands.registerCommand(
            extensionManifest.getCommand('sync').command,
            deps.syncCommands.syncActive
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('syncAll').command,
            deps.syncCommands.syncAll
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('syncTsconfig').command,
            deps.syncCommands.syncTsconfig
        ),
        vscode.commands.registerCommand(extensionManifest.getCommand('fmt').command, () =>
            deps.runRoots(['fmt'])
        ),
        vscode.commands.registerCommand(extensionManifest.getCommand('lint').command, () =>
            deps.runRoots(['lint'])
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('syncSelected').command,
            deps.syncCommands.syncSelected
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('syncProject').command,
            deps.syncCommands.syncProject
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('syncCheck').command,
            deps.syncCommands.checkSync
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('tsconfig').command,
            deps.manageTsconfig
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('chooseDbxSource').command,
            chooseSource
        ),
        vscode.commands.registerCommand(extensionManifest.getCommand('selectVersion').command, () =>
            selectVersion()
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('scaffold').command,
            deps.scaffold
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('refresh').command,
            deps.refreshGraph
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('refreshFiles').command,
            () => {
                deps.files.refresh();
                deps.decorations.refresh();
            }
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('checkProject').command,
            async (node?: Project) => {
                if (node) await deps.syncCommands.checkProject(node.dir, node.label);
            }
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('generateConfigs').command,
            deps.generateCommands.generateConfigs
        ),
        vscode.commands.registerCommand(extensionManifest.getCommand('migrate').command, () =>
            deps.migrateTooling()
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('installMcp').command,
            (cwd?: string) => deps.installMcp(cwd)
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('installSkills').command,
            (cwd?: string) => deps.installSkills(cwd)
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('generateConfig').command,
            async (node?: Project) => {
                await deps.generateCommands.generateProjectConfig(node?.dir, node?.label);
            }
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('runWorkflow').command,
            async (node?: Project) => {
                await deps.runWorkflow(node?.dir ?? workspaceRoots()[0] ?? process.cwd());
            }
        ),
        vscode.commands.registerCommand(extensionManifest.getCommand('runVite').command, () =>
            deps.runVite()
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('runProjectVite').command,
            (node?: Project) => deps.runVite(node?.dir)
        ),
        vscode.commands.registerCommand(extensionManifest.getCommand('createVite').command, () =>
            deps.createViteProject()
        ),
        vscode.commands.registerCommand(extensionManifest.getCommand('actions').command, () =>
            deps.showActionPalette()
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('actions.run').command,
            (id: string) => deps.runActionById(id)
        ),
        vscode.commands.registerCommand(extensionManifest.getCommand('cleanup').command, () =>
            deps.runRootCli(['cleanup'])
        ),
        vscode.commands.registerCommand(extensionManifest.getCommand('changelog').command, () =>
            deps.runRootCli(['changelog'])
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('changelogDryRun').command,
            () => deps.runRootCli(['changelog', '--dry-run'])
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('changelogFormat').command,
            () => deps.runRootCli(['changelog', '--format-only'])
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('changelogReleaseNotes').command,
            async () => {
                const version = await vscode.window.showInputBox({
                    prompt: 'Released version (for example 1.2.3)',
                    placeHolder: '1.2.3',
                });
                if (!version) return;
                const code = await deps.runRootCli(['changelog', '--release-body', version]);
                if (code === 0) deps.output.show();
            }
        ),
        vscode.commands.registerCommand(extensionManifest.getCommand('mcpList').command, () =>
            deps.runRootCli(['mcp', 'list'])
        ),
        vscode.commands.registerCommand(extensionManifest.getCommand('mcpServe').command, () =>
            deps.runRootCli(['mcp', 'serve'])
        ),
        vscode.commands.registerCommand(extensionManifest.getCommand('migrateList').command, () =>
            deps.runRootCli(['migrate', 'list'])
        ),
        vscode.commands.registerCommand(extensionManifest.getCommand('projectConfig').command, () =>
            deps.runRootCli(['project', 'config'])
        ),
        vscode.commands.registerCommand(extensionManifest.getCommand('projects').command, () =>
            deps.runRootCli(['projects'])
        ),
        vscode.commands.registerCommand(extensionManifest.getCommand('providersList').command, () =>
            deps.runRootCli(['providers'])
        ),
        vscode.commands.registerCommand(extensionManifest.getCommand('watch').command, () =>
            deps.runRootCli(['watch'])
        ),
        vscode.commands.registerCommand(extensionManifest.getCommand('enable').command, () =>
            deps.runRootCli(['enable'])
        ),
        vscode.commands.registerCommand(extensionManifest.getCommand('disable').command, () =>
            deps.runRootCli(['disable'])
        ),
        vscode.commands.registerCommand(extensionManifest.getCommand('state').command, () =>
            deps.runRootCli(['enabled', '--json'])
        ),
        vscode.commands.registerCommand(extensionManifest.getCommand('cliHelp').command, () =>
            deps.runRootCli(['-H'])
        ),
        vscode.commands.registerCommand(extensionManifest.getCommand('cliVersion').command, () =>
            deps.runRootCli(['--version'])
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('extensionVersion').command,
            () => deps.runRootCli(['version', '--json'])
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('templates.list').command,
            () => deps.runRootCli(['template', 'list'])
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('templates.registry').command,
            () => deps.runRootCli(['template', 'registry'])
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('templates.source').command,
            () => deps.runRootCli(['source'])
        ),
        vscode.commands.registerCommand(extensionManifest.getCommand('projectInit').command, () =>
            deps.initProject('project init')
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('projectInitWorkspace').command,
            () => deps.initProject('project init workspace')
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('projectInitMonorepo').command,
            () => deps.initProject('project init monorepo')
        ),
        vscode.commands.registerCommand(extensionManifest.getCommand('templateAdd').command, () =>
            deps.addTemplate()
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('templateRemove').command,
            () => deps.removeTemplate()
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('providers.refresh').command,
            () => deps.providers.refresh()
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('providers.add').command,
            deps.addProvider
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('providers.remove').command,
            (node?: ProviderNode) => deps.removeProvider(node)
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('providers.runCommand').command,
            (node?: ProviderNode | ProviderCommandNode) => deps.runProviderCommand(node)
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('providers.openHomepage').command,
            (node?: ProviderNode) => deps.openProviderHomepage(node)
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('providers.copyId').command,
            (node?: ProviderNode) => deps.copyProviderId(node)
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('templates.refresh').command,
            () => deps.templates.refresh()
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('templates.add').command,
            async () => {
                await deps.addTemplate();
                await deps.templates.refresh();
            }
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('templates.removeSource').command,
            async () => {
                await deps.removeTemplate();
                await deps.templates.refresh();
            }
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('templates.create').command,
            (node?: Template) => deps.createFromTemplate(node)
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('templates.info').command,
            (node?: Template) => deps.showTemplateInfo(node)
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('templates.copyId').command,
            (node?: Template) => {
                if (node) void vscode.env.clipboard.writeText(node.id);
            }
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('registry.refresh').command,
            () => deps.registries.refresh()
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('registry.open').command,
            (node?: RegistryItemNode) => deps.openRegistryItem(node)
        ),
        vscode.commands.registerCommand(extensionManifest.getCommand('registry.new').command, () =>
            deps.newRegistry()
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('registry.remove').command,
            () => deps.removeRegistry()
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('registry.removeOne').command,
            (node?: RegistryItemNode) => deps.removeRegistryEntry(node)
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('registry.addItem').command,
            (node?: RegistryItemNode) => deps.addRegistryEntry(node)
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('resetToolchain').command,
            async (node?: Project) => {
                await deps.resetToolchain(node ? [node] : undefined);
            }
        ),
        vscode.commands.registerCommand(
            extensionManifest.getCommand('goToProject').command,
            (node?: Project) => {
                if (node) deps.goToProject(node.dir);
            }
        ),
        vscode.commands.registerCommand(extensionManifest.getCommand('toggle').command, () =>
            deps.toggleWorkspace()
        ),
    ];
}
