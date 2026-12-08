import path from 'node:path';

import * as vscode from 'vscode';

import { projectRoot, workspaceRoots } from '../cli/index.js';
import { homeStyleSettings } from '../config/index.js';
import { DEFAULT_HOME_QUICK_ACTIONS, DOCS_URL } from '../constants/index.js';
import { deepestProjectDir } from '../core/managed-files.js';
import {
    detectPackageManager,
    discoverProjectGroups,
    discoverProjects,
    readProjectGraph,
} from '../core/projects.js';
import { extensionManifest } from '../manifest/index.js';
import type {
    ExtensionCommandIdShort,
    HomeAction,
    HomeActionDeps,
    HomeModel,
    HomeModelDeps,
    HomeQuickAction,
    Project,
} from '../types/index.js';
import { BUNDLED_DBX_VERSION, EXTENSION_VERSION } from '../versions.js';

/** Commands whose Home handler has extra work beyond executing the command. */
const QUICK_ACTION_TYPES: Partial<Record<ExtensionCommandIdShort, HomeAction['type']>> = {
    'providers.add': 'addProvider',
    templateAdd: 'templateAdd',
    syncCheck: 'syncCheck',
    syncTsconfig: 'syncTsconfig',
    fmt: 'fmt',
    lint: 'lint',
    refresh: 'refresh',
    migrate: 'migrate',
    installMcp: 'installMcp',
    installSkills: 'installSkills',
};

type DefaultHomeQuickAction = {
    title: string;
    command: ExtensionCommandIdShort;
    variant: HomeQuickAction['variant'];
};

/** Compile-time check that every default quick action names a real command. */
const DEFAULT_QUICK_ACTIONS: readonly DefaultHomeQuickAction[] = DEFAULT_HOME_QUICK_ACTIONS;

/** Whether a configured value is a known command shorthand. */
function isCommandShorthand(value: string): value is ExtensionCommandIdShort {
    return Object.prototype.hasOwnProperty.call(extensionManifest.ctx.meta.commandMappedIds, value);
}

/** Read and resolve the configurable quick actions against the active manifest. */
function resolveQuickActions(): HomeQuickAction[] {
    const section = extensionManifest.ctx.constants.EXTENSION_CONFIGURATION_SECTION;
    const configured =
        typeof vscode.workspace?.getConfiguration === 'function'
            ? vscode.workspace
                  .getConfiguration(section)
                  .get<Array<{ title?: unknown; command?: unknown; variant?: unknown }>>(
                      'quickActions'
                  )
            : undefined;
    const entries = configured === undefined ? DEFAULT_QUICK_ACTIONS : configured;
    const mapped = extensionManifest.ctx.meta.commandMappedIds;
    const out: HomeQuickAction[] = [];
    for (const entry of entries) {
        if (!entry || typeof entry.title !== 'string' || typeof entry.command !== 'string')
            continue;
        if (!isCommandShorthand(entry.command)) continue;
        const command = mapped[entry.command];
        if (!command) continue;
        const action = QUICK_ACTION_TYPES[entry.command];
        out.push({
            title: entry.title,
            command,
            variant: entry.variant === 'primary' ? 'primary' : 'secondary',
            ...(action ? { action } : {}),
        });
    }
    return out;
}

/** Build the Home view's model from the discovered project graph. */
export function buildHomeModel({
    providers,
    enabled,
    companion,
    versions = { extension: EXTENSION_VERSION, dbx: BUNDLED_DBX_VERSION },
}: HomeModelDeps): HomeModel {
    const groups = discoverProjectGroups();
    const projects = groups.flatMap(group => group.projects);
    const root = workspaceRoots()[0];
    const graph = root ? readProjectGraph(root) : undefined;
    const packageManager = graph?.packageManager ?? (root ? detectPackageManager(root) : undefined);
    const syncTimes = projects
        .map(project => project.syncedAt)
        .filter((value): value is string => Boolean(value))
        .sort();
    const listed = providers.list();
    const enabledState = enabled.current();
    const editor = vscode.window.activeTextEditor;
    const activeProjectDir =
        editor && editor.document.uri.scheme === 'file'
            ? deepestProjectDir(editor.document.uri.fsPath, projects)
            : undefined;
    const sameDir = (left: string, right: string): boolean =>
        process.platform === 'win32'
            ? path.resolve(left).toLowerCase() === path.resolve(right).toLowerCase()
            : path.resolve(left) === path.resolve(right);
    const activeProject = activeProjectDir
        ? projects.find(project => sameDir(project.dir, activeProjectDir))
        : undefined;
    const ordered = activeProject
        ? [activeProject, ...projects.filter(project => project !== activeProject)]
        : projects;
    return {
        enabled: enabledState.enabled,
        enabledSource: enabledState.source,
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
        projects: ordered.map(project => ({
            label: project.label,
            dir: project.dir,
            relativePath: project.relativePath,
            type: project.type,
            hasConfig: project.hasConfig,
            plugin: project.plugin,
            dependencies: project.dependencies,
            ...(project.syncedAt ? { syncedAt: project.syncedAt } : {}),
            ...(project === activeProject ? { active: true } : {}),
            trackedFiles: project.trackedFiles,
        })),
        ...(packageManager ? { packageManager } : {}),
        ...(syncTimes.length ? { lastSync: syncTimes[syncTimes.length - 1] } : {}),
        companion: {
            label: companion.counterpartLabel,
            available: companion.available(),
        },
        style: homeStyleSettings(),
        versions,
        quickActions: resolveQuickActions(),
    };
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
                await vscode.commands.executeCommand(extensionManifest.getCommand('sync').command);
                break;
            case 'syncSelected':
                await vscode.commands.executeCommand(
                    extensionManifest.getCommand('syncSelected').command
                );
                break;
            case 'syncCheck':
                await deps.syncCommands.checkSync();
                break;
            case 'syncTsconfig':
                await vscode.commands.executeCommand(
                    extensionManifest.getCommand('syncTsconfig').command
                );
                break;
            case 'fmt':
                await vscode.commands.executeCommand(extensionManifest.getCommand('fmt').command);
                break;
            case 'lint':
                await vscode.commands.executeCommand(extensionManifest.getCommand('lint').command);
                break;
            case 'scaffold':
                await vscode.commands.executeCommand(
                    extensionManifest.getCommand('scaffold').command
                );
                break;
            case 'refresh':
                await deps.refreshGraph();
                break;
            case 'generateConfigs':
                await deps.generateCommands.generateConfigs();
                break;
            case 'runWorkflow':
                await deps.runWorkflow(projectRoot() ?? process.cwd());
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
            case 'toggleToolchain':
                await deps.toggleToolchain();
                break;
            case 'toggle':
                await vscode.commands.executeCommand(
                    extensionManifest.getCommand('toggle').command
                );
                break;
            case 'setHorizontal':
                await deps.setHorizontal(action.value);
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
                await vscode.commands.executeCommand(
                    extensionManifest.getCommand('providers.runCommand').command
                );
                break;
            case 'createVite':
                await deps.createViteProject();
                break;
            case 'chooseDbxSource':
                await vscode.commands.executeCommand(
                    extensionManifest.getCommand('chooseDbxSource').command
                );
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
            case 'manageQuickActions':
                await vscode.commands.executeCommand(
                    'workbench.action.openSettings',
                    `${extensionManifest.ctx.constants.EXTENSION_CONFIGURATION_SECTION}.quickActions`
                );
                break;
            case 'runCommand':
                await vscode.commands.executeCommand(action.command);
                break;
        }
    };
}
