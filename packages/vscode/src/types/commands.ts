import type * as vscode from 'vscode';

import type { CapturedResult, RunCliOptions } from './cli.js';
import type { Project } from './core.js';
import type { ProviderCommandNode, ProviderNode, RegistryItemNode, Template } from './views.js';

/** Shared dependencies for the extracted extension command handlers. */
export interface CommandDeps {
    output: vscode.OutputChannel;
    runCli: (cwd: string, args: string[], options?: RunCliOptions) => Promise<number>;
    captureCli: (cwd: string, args: string[], timeoutMs?: number) => Promise<CapturedResult>;
    workspaceRoots: () => string[];
    /** The root of the project the user is working in. */
    projectRoot: () => string | undefined;
    refreshGraph: () => Promise<void>;
    refreshViews: () => void;
    /** Shared post-sync hook (rebuild watchers + repaint every view). */
    afterSync: () => Promise<void>;
    runRoots: (args: string[]) => Promise<number[]>;
    runProjects: (projects: Project[], args: string[]) => Promise<number[]>;
    /** The projects currently selected in the Projects view. */
    selectedProjects: () => Project[];
    /** The extension settings section (`deltabox.toolchain`). */
    section: string;
}

export interface GenerateCommands {
    generateConfigs: () => Promise<void>;
    generateProjectConfig: (dir?: string, label?: string) => Promise<void>;
}

export interface SyncCommands {
    syncAll: () => Promise<void>;
    syncActive: () => Promise<void>;
    syncTsconfig: () => Promise<void>;
    syncSelected: () => Promise<void>;
    syncProject: (project: Project) => Promise<void>;
    checkSync: () => Promise<void>;
    checkProject: (dir: string, label: string) => Promise<void>;
}

export interface ScaffoldCommands {
    createViteProject: (cwd?: string) => Promise<void>;
    createFromTemplate: (preselected?: Template, root?: string) => Promise<void>;
    scaffold: () => Promise<void>;
    addTemplate: () => Promise<void>;
    removeTemplate: () => Promise<void>;
}

export interface TemplateCommandDeps {
    output: vscode.OutputChannel;
    projectRoot: () => string | undefined;
}

export interface TemplateCommands {
    /** Show a template's descriptor (`dbx template info --json`) in the output. */
    showTemplateInfo(node?: Template): Promise<void>;
}

export interface WorkflowCommands {
    pickWorkflows: (cwd: string) => Promise<string[] | undefined>;
    runWorkflow: (cwd: string) => Promise<void>;
}

export interface ProviderRegistryDeps extends CommandDeps {
    providers: { refresh: () => Promise<void> | void };
    templates: { refresh: () => Promise<void> | void };
    registries: { refresh: () => Promise<void> | void };
    updateContextKeys: () => void;
    createViteProject: (cwd?: string) => Promise<void>;
    addTemplate: () => Promise<void>;
    openTerminalCommand: (root: string, command: string) => void;
}

export interface ProviderRegistryCommands {
    addProvider: () => Promise<void>;
    removeProvider: (node?: ProviderNode) => Promise<void>;
    newRegistry: () => Promise<void>;
    removeRegistry: () => Promise<void>;
    removeRegistryEntry: (node?: RegistryItemNode) => Promise<void>;
    addRegistryEntry: (node?: RegistryItemNode) => Promise<void>;
    runProviderCommand: (node?: ProviderNode | ProviderCommandNode) => Promise<void>;
    openProviderHomepage: (node?: ProviderNode) => void;
    copyProviderId: (node?: ProviderNode) => void;
    openRegistryItem: (node?: RegistryItemNode) => void;
}

export interface CommandServices {
    context: vscode.ExtensionContext;
    output: vscode.OutputChannel;
    /** The root of the project the user is working in. */
    projectRoot: () => string | undefined;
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
    runRootCli: (args: string[], options?: RunCliOptions) => Promise<number>;
    refreshGraph: () => Promise<void>;
    goToProject: (dir: string) => void;
    toggleWorkspace: () => Promise<void>;
}
