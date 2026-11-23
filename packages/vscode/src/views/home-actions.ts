import path from 'node:path';

import * as vscode from 'vscode';

import { workspaceRoots } from '../cli/index.js';
import type { GenerateCommands } from '../commands/generate.js';
import type { SyncCommands } from '../commands/sync.js';
import type { EnabledState, EnabledToggle } from '../config/state.js';
import { SECTION, DOCS_URL } from '../constants.js';
import {
    discoverProjectGroups,
    discoverProjects,
    readProjectGraph,
    type Project,
} from '../core/projects.js';
import type { HomeAction, HomeModel } from './home.js';
import type { Provider } from './providers.js';

export interface HomeModelDeps {
    providers: { list(): Provider[] };
    enabled: EnabledState;
}

/** Build the Home view's model from the discovered project graph. */
export function buildHomeModel({ providers, enabled }: HomeModelDeps): HomeModel {
    const groups = discoverProjectGroups();
    const projects = groups.flatMap(group => group.projects);
    const root = workspaceRoots()[0];
    const graph = root ? readProjectGraph(root) : undefined;
    const syncTimes = projects
        .map(project => project.syncedAt)
        .filter((value): value is string => Boolean(value))
        .sort();
    const listed = providers.list();
    const enabledState = enabled.current();
    return {
        enabled: enabledState.enabled,
        globalEnabled: enabledState.globalEnabled,
        workspaceEnabled: enabledState.workspaceEnabled,
        canSync: projects.some(project => project.hasConfig || project.plugin),
        hasProviders: listed.length > 0,
        hasVite: listed.some(
            provider =>
                provider.id === 'vite-plus' &&
                provider.commands.length > 0 &&
                provider.available !== false
        ),
        projects: projects.map(project => ({
            label: project.label,
            dir: project.dir,
            relativePath: project.relativePath,
            type: project.type,
            hasConfig: project.hasConfig,
            plugin: project.plugin,
            dependencies: project.dependencies,
            ...(project.syncedAt ? { syncedAt: project.syncedAt } : {}),
            trackedFiles: project.trackedFiles,
        })),
        ...(graph?.packageManager ? { packageManager: graph.packageManager } : {}),
        ...(syncTimes.length ? { lastSync: syncTimes[syncTimes.length - 1] } : {}),
    };
}

export interface HomeActionDeps {
    /** The running extension id (`publisher.name`), used by "Open settings". */
    extensionId: string;
    enabled: EnabledState;
    enabledToggle: EnabledToggle;
    files: { refresh(): void };
    decorations: { refresh(): void };
    providers: { refresh(): void | Promise<void> };
    templates: { refresh(): void | Promise<void> };
    syncCommands: SyncCommands;
    generateCommands: GenerateCommands;
    migrateTooling: () => Promise<void>;
    resetToolchain: (targets?: Project[]) => Promise<void>;
    runWorkflow: (cwd: string) => Promise<void>;
    installMcp: (cwd?: string) => Promise<void>;
    installSkills: (cwd?: string) => Promise<void>;
    runVite: (cwd?: string) => Promise<void>;
    showActionPalette: () => Promise<void>;
    addProvider: () => Promise<void>;
    newRegistry: () => Promise<void>;
    removeRegistry: () => Promise<void>;
    selectVersion: () => Promise<void>;
    addTemplate: () => Promise<void>;
    removeTemplate: () => Promise<void>;
    createViteProject: (cwd?: string) => Promise<void>;
    runProjects: (projects: Project[], args: string[]) => Promise<number[]>;
    afterSync: () => Promise<void>;
    refreshGraph: () => Promise<void>;
    goToProject: (dir: string) => void;
}

/** Dispatch a Home webview action to the matching command. */
export function createHomeActionHandler(
    deps: HomeActionDeps
): (action: HomeAction) => Promise<void> {
    return async (action: HomeAction): Promise<void> => {
        switch (action.type) {
            case 'syncAll':
                await deps.syncCommands.syncAll();
                break;
            case 'syncActive':
                await vscode.commands.executeCommand(`${SECTION}.sync`);
                break;
            case 'syncSelected':
                await vscode.commands.executeCommand(`${SECTION}.syncSelected`);
                break;
            case 'syncCheck':
                await deps.syncCommands.checkSync();
                break;
            case 'syncTsconfig':
                await vscode.commands.executeCommand(`${SECTION}.syncTsconfig`);
                break;
            case 'fmt':
                await vscode.commands.executeCommand(`${SECTION}.fmt`);
                break;
            case 'lint':
                await vscode.commands.executeCommand(`${SECTION}.lint`);
                break;
            case 'scaffold':
                await vscode.commands.executeCommand(`${SECTION}.scaffold`);
                break;
            case 'refresh':
                await deps.refreshGraph();
                break;
            case 'generateConfigs':
                await deps.generateCommands.generateConfigs();
                break;
            case 'runWorkflow':
                await deps.runWorkflow(workspaceRoots()[0] ?? process.cwd());
                break;
            case 'migrate':
                await deps.migrateTooling();
                break;
            case 'installMcp':
                await deps.installMcp();
                break;
            case 'installSkills':
                await deps.installSkills();
                break;
            case 'resetToolchain':
                await deps.resetToolchain();
                break;
            case 'toggle':
                await vscode.commands.executeCommand(`${SECTION}.toggle`);
                break;
            case 'actions':
                await deps.showActionPalette();
                break;
            case 'toggleGlobal':
                await deps.enabledToggle.setForScope(
                    'global',
                    !deps.enabled.current().globalEnabled
                );
                break;
            case 'toggleWorkspace':
                await deps.enabledToggle.setForScope(
                    'workspace',
                    !deps.enabled.current().workspaceEnabled
                );
                break;
            case 'syncProject': {
                const project = discoverProjects().find(candidate => candidate.dir === action.dir);
                if (project) {
                    await deps.runProjects([project], ['sync']);
                    await deps.afterSync();
                }
                break;
            }
            case 'checkProject': {
                const project = discoverProjects().find(candidate => candidate.dir === action.dir);
                await deps.syncCommands.checkProject(
                    action.dir,
                    project?.label ?? path.basename(action.dir)
                );
                break;
            }
            case 'generateProjectConfig':
                await deps.generateCommands.generateProjectConfig(
                    action.dir,
                    path.basename(action.dir)
                );
                break;
            case 'runProjectWorkflow':
                await deps.runWorkflow(action.dir);
                break;
            case 'resetProject': {
                const project = discoverProjects().find(candidate => candidate.dir === action.dir);
                await deps.resetToolchain(
                    project
                        ? [project]
                        : [{ dir: action.dir, label: path.basename(action.dir) } as Project]
                );
                break;
            }
            case 'goToProject':
                deps.goToProject(action.dir);
                break;
            case 'runVite':
                await deps.runVite();
                break;
            case 'runProviderCommand':
                await vscode.commands.executeCommand(`${SECTION}.providers.runCommand`);
                break;
            case 'createVite':
                await deps.createViteProject();
                break;
            case 'chooseDbxSource':
                await vscode.commands.executeCommand(`${SECTION}.chooseDbxSource`);
                break;
            case 'refreshFiles':
                deps.files.refresh();
                deps.decorations.refresh();
                break;
            case 'addProvider':
                await deps.addProvider();
                await deps.providers.refresh();
                break;
            case 'refreshProviders':
                await deps.providers.refresh();
                break;
            case 'refreshTemplates':
                await deps.templates.refresh();
                break;
            case 'registryNew':
                await deps.newRegistry();
                break;
            case 'registryRemove':
                await deps.removeRegistry();
                break;
            case 'selectVersion':
                await deps.selectVersion();
                break;
            case 'runProjectVite':
                await deps.runVite(action.dir);
                break;
            case 'templateAdd':
                await deps.addTemplate();
                break;
            case 'templateRemove':
                await deps.removeTemplate();
                break;
            case 'openDocs':
                void vscode.env.openExternal(vscode.Uri.parse(DOCS_URL));
                break;
            case 'openSettings':
                await vscode.commands.executeCommand(
                    'workbench.action.openSettings',
                    `@ext:${deps.extensionId}`
                );
                break;
        }
    };
}
