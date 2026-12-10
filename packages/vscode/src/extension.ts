import * as vscode from 'vscode';

import { createFailureReporter } from './cli/failures.js';
import {
    bundledToolchainVersion,
    captureCli,
    extensionVersion,
    getDbxSource,
    initDbxSource,
    projectRoot,
    projectToolchainVersion,
    rememberActiveFile,
    setExtensionInfo,
    selectVersion,
    workspaceRoots,
} from './cli/index.js';
import { createCliRunner } from './cli/runner.js';
import { createGenerateCommands } from './commands/generate.js';
import { createMigrateCommand } from './commands/migrate.js';
import { createProviderRegistryCommands } from './commands/providers.js';
import { registerCommands } from './commands/register.js';
import { createResetCommand } from './commands/reset.js';
import { createScaffoldCommands } from './commands/scaffold.js';
import { createSyncCommands } from './commands/sync.js';
import { createTemplateCommands } from './commands/templates.js';
import { createTsconfigCommand } from './commands/tsconfig.js';
import { createWorkflowCommands } from './commands/workflows.js';
import { createCompanionState } from './config/companion.js';
import { createGlobalSettings } from './config/globals.js';
import { config } from './config/index.js';
import { createEnabledState, createEnabledToggle } from './config/state.js';
import { ProjectTreeProvider, TrackedFilesTreeProvider } from './core/projects.js';
import { createMcpCommands } from './features/mcp.js';
import { createViteRunner } from './features/vite.js';
import { extensionManifest } from './manifest/index.js';
import { createActionRunner } from './runtime/action-notification.js';
import { createContextKeys } from './runtime/context-keys.js';
import { registerListeners } from './runtime/listeners.js';
import { createProjectReveal, goToProject, openTerminalCommand } from './runtime/navigation.js';
import { createRefresher } from './runtime/refresh.js';
import { createStatusBar } from './runtime/status.js';
import { createSyncService } from './runtime/sync.js';
import type { Project, SyncService } from './types/index.js';
import { ActionsTreeProvider, runActionById, showActionPalette } from './views/actions.js';
import { ManagedFileDecorationProvider } from './views/decorations.js';
import { buildHomeModel, createHomeActionHandler } from './views/home-actions.js';
import { HomeViewProvider } from './views/home/index.js';
import { ProviderTreeProvider } from './views/providers.js';
import { RegistryTreeProvider } from './views/registries.js';
import { TemplateTreeProvider } from './views/templates.js';

export function activate(context: vscode.ExtensionContext): void {
    const output = vscode.window.createOutputChannel(extensionManifest.displayName);
    const failures = createFailureReporter(output);
    const enabled = createEnabledState();
    const status = createStatusBar(() => enabled.get());

    // Capture the extension's own path/version so the bundled `dbx.cjs` (and the
    // pinned `npx` fallback) resolve regardless of the extension id.
    setExtensionInfo(context.extension);

    const viewContainerId = extensionManifest.ctx.constants.EXTENSION_VIEW_CONTAINER_ID;

    const viewMap = {
        project: extensionManifest.getView(viewContainerId, 'projects'),
        files: extensionManifest.getView(viewContainerId, 'files'),
        providers: extensionManifest.getView(viewContainerId, 'providers'),
        templates: extensionManifest.getView(viewContainerId, 'templates'),
        registries: extensionManifest.getView(viewContainerId, 'registries'),
        actions: extensionManifest.getView(viewContainerId, 'actions'),
        home: extensionManifest.getView(viewContainerId, 'home'),
    };

    const tree = new ProjectTreeProvider();
    const treeView = vscode.window.createTreeView(viewMap.project.id, {
        treeDataProvider: tree,
        canSelectMany: true,
        showCollapseAll: true,
    });

    const files = new TrackedFilesTreeProvider();
    const filesView = vscode.window.createTreeView(viewMap.files.id, {
        treeDataProvider: files,
        showCollapseAll: true,
    });

    const decorations = new ManagedFileDecorationProvider({
        enabled: () => config().get<boolean>('decorateManagedFiles', true),
    });

    const providers = new ProviderTreeProvider(() => projectRoot());
    const providersView = vscode.window.createTreeView(viewMap.providers.id, {
        treeDataProvider: providers,
        showCollapseAll: true,
    });

    const actions = new ActionsTreeProvider();
    const actionsView = vscode.window.createTreeView(viewMap.actions.id, {
        treeDataProvider: actions,
        showCollapseAll: true,
    });

    const templates = new TemplateTreeProvider(() => projectRoot());
    const templatesView = vscode.window.createTreeView(viewMap.templates.id, {
        treeDataProvider: templates,
        showCollapseAll: true,
    });

    const registries = new RegistryTreeProvider(() => projectRoot());
    const registriesView = vscode.window.createTreeView(viewMap.registries.id, {
        treeDataProvider: registries,
        showCollapseAll: true,
    });

    const contextKeys = createContextKeys({ providers: () => providers.list() });
    const reveal = createProjectReveal({ tree, treeView });
    // The Home view is created after the commands it dispatches; this holder lets
    // the refresh hooks and listeners reference it without a forward declaration.
    const homeRef: { current?: HomeViewProvider } = {};
    const companion = createCompanionState({
        context,
        state: enabled,
        onChanged: () => {
            status.set('idle');
            homeRef.current?.refresh();
        },
        log: line => output.appendLine(line),
    });

    const runner = createCliRunner({
        output,
        failures,
        onManifestsChanged: () => decorations.refresh(),
        onProjectInit: () => void actions.refresh(),
    });

    const actionRunner = createActionRunner({
        cli: runner,
        isEnabled: () => config().get<boolean>('showActionNotifications', true),
    });
    const showActionPaletteWithNotice = (): Promise<void> => showActionPalette(actionRunner);
    const runActionByIdWithNotice = (id: string): Promise<void> => runActionById(id, actionRunner);

    const syncRef: { current?: SyncService } = {};
    const rebuildWatchers = async (): Promise<void> => {
        await syncRef.current?.rebuild();
    };

    const refresher = createRefresher({
        output,
        tree,
        files,
        decorations,
        home: { refresh: () => homeRef.current?.refresh() },
        providers,
        templates,
        registries,
        updateContextKeys: () => contextKeys.update(),
        rebuildWatchers,
        runRoots: args => runner.runRoots(args, { terminal: false }),
    });

    const sync = createSyncService({
        output,
        isEnabled: () => enabled.get(),
        onStateChange: state => status.set(state),
        runCli: (cwd, args) => runner.runCli(cwd, args, { terminal: false }),
        afterSync: refresher.afterSync,
        onResolvedInputs: () => tree.refresh(),
    });
    syncRef.current = sync;

    const globals = createGlobalSettings({ globalStorageUri: context.globalStorageUri });

    const commandDeps = {
        output,
        runCli: runner.runCli,
        captureCli,
        workspaceRoots,
        projectRoot,
        refreshGraph: refresher.refreshGraph,
        refreshViews: refresher.refreshViews,
        afterSync: refresher.afterSync,
        runRoots: runner.runRoots,
        runProjects: runner.runProjects,
        selectedProjects: (): Project[] =>
            treeView.selection.filter((node): node is Project => node.kind === 'project'),
        section: extensionManifest.ctx.constants.EXTENSION_CONFIGURATION_SECTION,
    };

    const syncCommands = createSyncCommands(commandDeps);
    const generateCommands = createGenerateCommands(commandDeps);
    const migrateTooling = createMigrateCommand(commandDeps);
    const resetToolchain = createResetCommand(commandDeps);
    const manageTsconfig = createTsconfigCommand(commandDeps);
    const { runWorkflow } = createWorkflowCommands(commandDeps);
    const { createViteProject, createFromTemplate, scaffold, addTemplate, removeTemplate } =
        createScaffoldCommands(commandDeps);
    const {
        addProvider,
        removeProvider,
        newRegistry,
        removeRegistry,
        removeRegistryEntry,
        addRegistryEntry,
        runProviderCommand,
        openProviderHomepage,
        copyProviderId,
        openRegistryItem,
    } = createProviderRegistryCommands({
        ...commandDeps,
        providers,
        templates,
        registries,
        updateContextKeys: () => contextKeys.update(),
        createViteProject,
        addTemplate,
        openTerminalCommand,
    });

    const { showTemplateInfo } = createTemplateCommands({ output, projectRoot });
    const mcp = createMcpCommands({ runCli: runner.runCli });
    const { runVite } = createViteRunner({ createViteProject });

    const enabledToggle = createEnabledToggle({
        state: enabled,
        runCli: runner.runCli,
        rebuildWatchers,
        onChanged: () => {
            status.set('idle');
            homeRef.current?.refresh();
        },
        log: line => output.appendLine(line),
    });

    const toggleToolchain = async (): Promise<void> => {
        const current = enabled.current();
        if (current.source === 'config') {
            void vscode.window.showErrorMessage(
                'Only one of the stable and dev deltabox toolchain extensions can be enabled at once. This project config sets `toolchain.enabled`, which has the highest precedence; change it there.'
            );
            return;
        }
        const scope = vscode.workspace.workspaceFolders?.length ? 'workspace' : 'global';
        await enabledToggle.setForScope(scope, !current.enabled);
        await companion.reconcile('self');
    };

    const setHorizontal = async (value: boolean | 'auto'): Promise<void> => {
        const target = vscode.workspace.workspaceFolders?.length
            ? vscode.ConfigurationTarget.Workspace
            : vscode.ConfigurationTarget.Global;
        await config().update('style.horizontal', value, target);
        homeRef.current?.refresh();
    };

    const homeVersions = (): { extension?: string; dbx?: string } => {
        const root = projectRoot() ?? process.cwd();
        const dbx =
            getDbxSource() === 'extension'
                ? bundledToolchainVersion()
                : (projectToolchainVersion(root) ?? bundledToolchainVersion());
        return {
            ...(extensionVersion() ? { extension: extensionVersion() } : {}),
            ...(dbx ? { dbx } : {}),
        };
    };

    const home = new HomeViewProvider(
        context.extensionUri,
        () => buildHomeModel({ providers, enabled, companion, versions: homeVersions() }),
        createHomeActionHandler({
            extensionId: context.extension.id,
            enabled,
            enabledToggle,
            toggleToolchain,
            setHorizontal,
            files,
            decorations,
            providers,
            templates,
            syncCommands,
            generateCommands,
            migrateTooling,
            resetToolchain,
            runWorkflow,
            installMcp: mcp.installMcp,
            installSkills: mcp.installSkills,
            runVite,
            showActionPalette: showActionPaletteWithNotice,
            addProvider,
            newRegistry,
            removeRegistry,
            selectVersion,
            addTemplate,
            removeTemplate,
            createViteProject,
            runProjects: runner.runProjects,
            afterSync: refresher.afterSync,
            refreshGraph: refresher.refreshGraph,
            goToProject,
        })
    );
    homeRef.current = home;

    const webview = vscode.window.registerWebviewViewProvider(viewMap.home.id, home, {
        webviewOptions: { retainContextWhenHidden: true },
    });

    context.subscriptions.push(
        output,
        status.item,
        webview,
        treeView,
        filesView,
        providersView,
        actionsView,
        templatesView,
        registriesView,
        decorations,
        vscode.window.registerFileDecorationProvider(decorations),
        tree.onDidChangeTreeData(() => reveal.reset()),
        treeView.onDidChangeVisibility(() => {
            if (!treeView.visible) return;
            reveal.reset();
            void reveal.reveal(vscode.window.activeTextEditor);
        }),
        vscode.window.onDidChangeActiveTextEditor(editor => {
            rememberActiveFile(
                editor?.document.uri.scheme === 'file' ? editor.document.uri.fsPath : undefined
            );
            void reveal.reveal(editor);
            homeRef.current?.refresh();
        }),
        vscode.extensions.onDidChange(() => {
            void companion.reconcile();
            homeRef.current?.refresh();
        }),
        ...registerCommands({
            context,
            output,
            projectRoot,
            syncCommands,
            generateCommands,
            manageTsconfig,
            migrateTooling,
            resetToolchain,
            runWorkflow,
            scaffold,
            createFromTemplate,
            createViteProject,
            addTemplate,
            removeTemplate,
            addProvider,
            removeProvider,
            runProviderCommand,
            openProviderHomepage,
            copyProviderId,
            newRegistry,
            removeRegistry,
            removeRegistryEntry,
            addRegistryEntry,
            openRegistryItem,
            providers,
            templates,
            registries,
            files,
            decorations,
            showTemplateInfo,
            showActionPalette: showActionPaletteWithNotice,
            runActionById: runActionByIdWithNotice,
            runVite,
            installMcp: mcp.installMcp,
            installSkills: mcp.installSkills,
            initProject: runner.initProject,
            runRoots: runner.runRoots,
            runRootCli: runner.runRootCli,
            refreshGraph: refresher.refreshGraph,
            goToProject,
            toggleWorkspace: () =>
                enabledToggle.setForScope('workspace', !enabled.current().workspaceEnabled),
        }),
        ...registerListeners({
            refreshViews: refresher.refreshViews,
            rebuildWatchers,
            reconcileCompanion: companion.reconcile,
            companionScope: companion.counterpartScope,
            syncTemplatePaths: globals.syncTemplatePaths,
            syncProviderPaths: globals.syncProviderPaths,
            templates,
            providers,
            registries,
            decorations,
            home,
            enabled,
            setStatus: state => status.set(state),
            updateContextKeys: () => contextKeys.update(),
        }),
        new vscode.Disposable(() => {
            runner.dispose();
            sync.dispose();
        })
    );

    // Resolve `toolchain.enabled` from the project config (it wins over settings)
    // before deciding the dbx source: a disabled extension must not prompt about
    // a version mismatch.
    void enabled.refresh().then(async () => {
        await companion.ensureDefaults();
        await companion.reconcile();
        await initDbxSource(context, { isEnabled: () => enabled.get() });
        void rebuildWatchers();
        status.set('idle');
        homeRef.current?.refresh();
    });

    void rebuildWatchers();
    status.set('idle');
    contextKeys.update();
    void reveal.reveal(vscode.window.activeTextEditor);
    // Providers/templates are loaded eagerly because Home and the action catalog
    // need them, but each tree still waits for its first-view delay before
    // rendering so VS Code shows the loading state instead of a pop-in.
    void providers.refresh();
    void globals.syncTemplatePaths(true).then(() => templates.refresh());
    void globals.syncProviderPaths(true).then(() => providers.refresh());
    output.appendLine('dbx: extension activated.');
}

export function deactivate(): void {
    // Cleanup is handled through `context.subscriptions`.
}
