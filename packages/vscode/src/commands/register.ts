import * as vscode from 'vscode';

import { workspaceRoots, type DbxSource, chooseDbxSource, selectVersion } from '../cli/index.js';
import type { Project } from '../core/projects.js';
import type { ProviderCommandNode, ProviderNode } from '../views/providers.js';
import type { RegistryItemNode } from '../views/registries.js';
import type { Template } from '../views/templates.js';
import type { GenerateCommands } from './generate.js';
import type { SyncCommands } from './sync.js';

export interface CommandServices {
    context: vscode.ExtensionContext;
    output: vscode.OutputChannel;
    syncCommands: SyncCommands;
    generateCommands: GenerateCommands;
    manageTsconfig: () => Promise<void>;
    migrateTooling: (cwd?: string) => Promise<void>;
    resetToolchain: (targets?: Project[]) => Promise<void>;
    runWorkflow: (cwd: string) => Promise<void>;
    scaffold: () => Promise<void>;
    createFromTemplate: (node?: Template) => Promise<void>;
    createViteProject: (cwd?: string) => Promise<void>;
    addTemplate: () => Promise<void>;
    removeTemplate: () => Promise<void>;
    addProvider: () => Promise<void>;
    removeProvider: (node?: ProviderNode) => Promise<void>;
    runProviderCommand: (node?: ProviderNode | ProviderCommandNode) => Promise<void>;
    openProviderHomepage: (node?: ProviderNode) => void;
    copyProviderId: (node?: ProviderNode) => void;
    newRegistry: () => Promise<void>;
    removeRegistry: () => Promise<void>;
    removeRegistryEntry: (node?: RegistryItemNode) => Promise<void>;
    addRegistryEntry: (node?: RegistryItemNode) => Promise<void>;
    openRegistryItem: (node?: RegistryItemNode) => void;
    providers: { refresh(): void | Promise<void> };
    templates: { refresh(): void | Promise<void> };
    registries: { refresh(): void | Promise<void> };
    files: { refresh(): void };
    decorations: { refresh(): void };
    showTemplateInfo: (node?: Template) => Promise<void>;
    showActionPalette: () => Promise<void>;
    runActionById: (id: string) => Promise<void>;
    runVite: (cwd?: string) => Promise<void>;
    installMcp: (cwd?: string) => Promise<void>;
    installSkills: (cwd?: string) => Promise<void>;
    initProject: (command: string) => Promise<void>;
    runRoots: (args: string[]) => Promise<number[]>;
    runRootCli: (args: string[]) => Promise<number>;
    refreshGraph: () => Promise<void>;
    goToProject: (dir: string) => void;
    toggleWorkspace: () => Promise<void>;
}

/** Register every contributed `deltabox.toolchain.*` command. */
export function registerCommands(deps: CommandServices): vscode.Disposable[] {
    const chooseSource = (): Promise<DbxSource | undefined> => chooseDbxSource(deps.context);

    return [
        vscode.commands.registerCommand('deltabox.toolchain.sync', deps.syncCommands.syncActive),
        vscode.commands.registerCommand('deltabox.toolchain.syncAll', deps.syncCommands.syncAll),
        vscode.commands.registerCommand(
            'deltabox.toolchain.syncTsconfig',
            deps.syncCommands.syncTsconfig
        ),
        vscode.commands.registerCommand('deltabox.toolchain.fmt', () => deps.runRoots(['fmt'])),
        vscode.commands.registerCommand('deltabox.toolchain.lint', () => deps.runRoots(['lint'])),
        vscode.commands.registerCommand(
            'deltabox.toolchain.syncSelected',
            deps.syncCommands.syncSelected
        ),
        vscode.commands.registerCommand(
            'deltabox.toolchain.syncProject',
            deps.syncCommands.syncProject
        ),
        vscode.commands.registerCommand(
            'deltabox.toolchain.syncCheck',
            deps.syncCommands.checkSync
        ),
        vscode.commands.registerCommand('deltabox.toolchain.tsconfig', deps.manageTsconfig),
        vscode.commands.registerCommand('deltabox.toolchain.chooseDbxSource', chooseSource),
        vscode.commands.registerCommand('deltabox.toolchain.selectVersion', () => selectVersion()),
        vscode.commands.registerCommand('deltabox.toolchain.scaffold', deps.scaffold),
        vscode.commands.registerCommand('deltabox.toolchain.refresh', deps.refreshGraph),
        vscode.commands.registerCommand('deltabox.toolchain.refreshFiles', () => {
            deps.files.refresh();
            deps.decorations.refresh();
        }),
        vscode.commands.registerCommand(
            'deltabox.toolchain.checkProject',
            async (node?: Project) => {
                if (node) await deps.syncCommands.checkProject(node.dir, node.label);
            }
        ),
        vscode.commands.registerCommand(
            'deltabox.toolchain.generateConfigs',
            deps.generateCommands.generateConfigs
        ),
        vscode.commands.registerCommand('deltabox.toolchain.migrate', () => deps.migrateTooling()),
        vscode.commands.registerCommand('deltabox.toolchain.installMcp', (cwd?: string) =>
            deps.installMcp(cwd)
        ),
        vscode.commands.registerCommand('deltabox.toolchain.installSkills', (cwd?: string) =>
            deps.installSkills(cwd)
        ),
        vscode.commands.registerCommand(
            'deltabox.toolchain.generateConfig',
            async (node?: Project) => {
                await deps.generateCommands.generateProjectConfig(node?.dir, node?.label);
            }
        ),
        vscode.commands.registerCommand(
            'deltabox.toolchain.runWorkflow',
            async (node?: Project) => {
                await deps.runWorkflow(node?.dir ?? workspaceRoots()[0] ?? process.cwd());
            }
        ),
        vscode.commands.registerCommand('deltabox.toolchain.runVite', () => deps.runVite()),
        vscode.commands.registerCommand('deltabox.toolchain.runProjectVite', (node?: Project) =>
            deps.runVite(node?.dir)
        ),
        vscode.commands.registerCommand('deltabox.toolchain.createVite', () =>
            deps.createViteProject()
        ),
        vscode.commands.registerCommand('deltabox.toolchain.actions', () =>
            deps.showActionPalette()
        ),
        vscode.commands.registerCommand('deltabox.toolchain.actions.run', (id: string) =>
            deps.runActionById(id)
        ),
        vscode.commands.registerCommand('deltabox.toolchain.cleanup', () =>
            deps.runRootCli(['cleanup'])
        ),
        vscode.commands.registerCommand('deltabox.toolchain.cleanupTurbo', () =>
            deps.runRootCli(['cleanup:turbo'])
        ),
        vscode.commands.registerCommand('deltabox.toolchain.changelog', () =>
            deps.runRootCli(['changelog'])
        ),
        vscode.commands.registerCommand('deltabox.toolchain.changelogDryRun', () =>
            deps.runRootCli(['changelog', '--dry-run'])
        ),
        vscode.commands.registerCommand('deltabox.toolchain.changelogFormat', () =>
            deps.runRootCli(['changelog', '--format-only'])
        ),
        vscode.commands.registerCommand('deltabox.toolchain.changelogReleaseNotes', async () => {
            const version = await vscode.window.showInputBox({
                prompt: 'Released version (for example 1.2.3)',
                placeHolder: '1.2.3',
            });
            if (!version) return;
            const code = await deps.runRootCli(['changelog', '--release-body', version]);
            if (code === 0) deps.output.show();
        }),
        vscode.commands.registerCommand('deltabox.toolchain.mcpList', () =>
            deps.runRootCli(['mcp:list'])
        ),
        vscode.commands.registerCommand('deltabox.toolchain.mcpServe', () =>
            deps.runRootCli(['mcp:serve'])
        ),
        vscode.commands.registerCommand('deltabox.toolchain.migrateList', () =>
            deps.runRootCli(['migrate:list'])
        ),
        vscode.commands.registerCommand('deltabox.toolchain.projectConfig', () =>
            deps.runRootCli(['project:config'])
        ),
        vscode.commands.registerCommand('deltabox.toolchain.projects', () =>
            deps.runRootCli(['projects'])
        ),
        vscode.commands.registerCommand('deltabox.toolchain.providersList', () =>
            deps.runRootCli(['providers'])
        ),
        vscode.commands.registerCommand('deltabox.toolchain.watch', () =>
            deps.runRootCli(['watch'])
        ),
        vscode.commands.registerCommand('deltabox.toolchain.enable', () =>
            deps.runRootCli(['enable'])
        ),
        vscode.commands.registerCommand('deltabox.toolchain.disable', () =>
            deps.runRootCli(['disable'])
        ),
        vscode.commands.registerCommand('deltabox.toolchain.state', () =>
            deps.runRootCli(['enabled', '--json'])
        ),
        vscode.commands.registerCommand('deltabox.toolchain.templates.list', () =>
            deps.runRootCli(['template:list'])
        ),
        vscode.commands.registerCommand('deltabox.toolchain.templates.registry', () =>
            deps.runRootCli(['template:registry'])
        ),
        vscode.commands.registerCommand('deltabox.toolchain.templates.source', () =>
            deps.runRootCli(['source'])
        ),
        vscode.commands.registerCommand('deltabox.toolchain.projectInit', () =>
            deps.initProject('project:init')
        ),
        vscode.commands.registerCommand('deltabox.toolchain.projectInitWorkspace', () =>
            deps.initProject('project:init:workspace')
        ),
        vscode.commands.registerCommand('deltabox.toolchain.projectInitMonorepo', () =>
            deps.initProject('project:init:monorepo')
        ),
        vscode.commands.registerCommand('deltabox.toolchain.templateAdd', () => deps.addTemplate()),
        vscode.commands.registerCommand('deltabox.toolchain.templateRemove', () =>
            deps.removeTemplate()
        ),
        vscode.commands.registerCommand('deltabox.toolchain.providers.refresh', () =>
            deps.providers.refresh()
        ),
        vscode.commands.registerCommand('deltabox.toolchain.providers.add', deps.addProvider),
        vscode.commands.registerCommand(
            'deltabox.toolchain.providers.remove',
            (node?: ProviderNode) => deps.removeProvider(node)
        ),
        vscode.commands.registerCommand(
            'deltabox.toolchain.providers.runCommand',
            (node?: ProviderNode | ProviderCommandNode) => deps.runProviderCommand(node)
        ),
        vscode.commands.registerCommand(
            'deltabox.toolchain.providers.openHomepage',
            (node?: ProviderNode) => deps.openProviderHomepage(node)
        ),
        vscode.commands.registerCommand(
            'deltabox.toolchain.providers.copyId',
            (node?: ProviderNode) => deps.copyProviderId(node)
        ),
        vscode.commands.registerCommand('deltabox.toolchain.templates.refresh', () =>
            deps.templates.refresh()
        ),
        vscode.commands.registerCommand('deltabox.toolchain.templates.add', async () => {
            await deps.addTemplate();
            await deps.templates.refresh();
        }),
        vscode.commands.registerCommand('deltabox.toolchain.templates.removeSource', async () => {
            await deps.removeTemplate();
            await deps.templates.refresh();
        }),
        vscode.commands.registerCommand('deltabox.toolchain.templates.create', (node?: Template) =>
            deps.createFromTemplate(node)
        ),
        vscode.commands.registerCommand('deltabox.toolchain.templates.info', (node?: Template) =>
            deps.showTemplateInfo(node)
        ),
        vscode.commands.registerCommand(
            'deltabox.toolchain.templates.copyId',
            (node?: Template) => {
                if (node) void vscode.env.clipboard.writeText(node.id);
            }
        ),
        vscode.commands.registerCommand('deltabox.toolchain.registry.refresh', () =>
            deps.registries.refresh()
        ),
        vscode.commands.registerCommand(
            'deltabox.toolchain.registry.open',
            (node?: RegistryItemNode) => deps.openRegistryItem(node)
        ),
        vscode.commands.registerCommand('deltabox.toolchain.registry.new', () =>
            deps.newRegistry()
        ),
        vscode.commands.registerCommand('deltabox.toolchain.registry.remove', () =>
            deps.removeRegistry()
        ),
        vscode.commands.registerCommand(
            'deltabox.toolchain.registry.removeOne',
            (node?: RegistryItemNode) => deps.removeRegistryEntry(node)
        ),
        vscode.commands.registerCommand(
            'deltabox.toolchain.registry.addItem',
            (node?: RegistryItemNode) => deps.addRegistryEntry(node)
        ),
        vscode.commands.registerCommand(
            'deltabox.toolchain.resetToolchain',
            async (node?: Project) => {
                await deps.resetToolchain(node ? [node] : undefined);
            }
        ),
        vscode.commands.registerCommand('deltabox.toolchain.goToProject', (node?: Project) => {
            if (node) deps.goToProject(node.dir);
        }),
        vscode.commands.registerCommand('deltabox.toolchain.toggle', () => deps.toggleWorkspace()),
    ];
}
