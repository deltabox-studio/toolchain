import type { GenerateCommands, SyncCommands } from './commands.js';
import type { EnabledState, EnabledToggle, HomeBreakpoints } from './config.js';
import type { Project } from './core.js';
import type { ExtensionCommandId, ExtensionCommandIdShort } from './manifest/commands.js';
import type { CommandId } from './manifest/commands.namespace.js';

/* -------------------------------------------------------------------------- */
/* Home                                                                       */
/* -------------------------------------------------------------------------- */

export interface HomeProject {
    label: string;
    dir: string;
    relativePath: string;
    type: string;
    hasConfig: boolean;
    /** Whether the project is configured through the `dbx()` Vite plugin. */
    plugin?: boolean;
    dependencies: string[];
    /** ISO timestamp of the last sync recorded in the project manifest. */
    syncedAt?: string;
    /** Number of files recorded in the project manifest. */
    trackedFiles: number;
    /** Whether this is the deepest project owning the active editor file. */
    active?: boolean;
}

/** One configurable Home quick action (command shorthand resolved by the model). */
export interface HomeQuickAction {
    title: string;
    /** Full command id resolved from the setting's shorthand. */
    command: ExtensionCommandId;
    variant: 'primary' | 'secondary';
    /** The Home action type, when the command has special post-run behaviour. */
    action?: HomeAction['type'];
}

export interface HomeModel {
    enabled: boolean;
    /** Where the effective enabled value came from. */
    enabledSource: 'config' | 'setting' | 'global' | 'default';
    /** The global-scoped auto-sync value (VS Code global setting). */
    globalEnabled: boolean;
    /** The workspace-scoped auto-sync value (VS Code workspace setting). */
    workspaceEnabled: boolean;
    /** Whether any project has a `dbx.config.*` (sync is meaningful). */
    canSync: boolean;
    /** Whether any provider is available. */
    hasProviders: boolean;
    /** Whether the Vite+ provider is available (its commands are runnable). */
    hasVite: boolean;
    projects: HomeProject[];
    packageManager?: string;
    /** ISO timestamp of the most recent sync across every project. */
    lastSync?: string;
    /** The stable/dev counterpart extension. */
    companion: { label: string; available: boolean };
    /** Home layout settings. */
    style: { horizontal: boolean | 'auto'; breakpoints: HomeBreakpoints };
    /** The running extension and active dbx versions, shown in the footer. */
    versions: { extension?: string; dbx?: string };
    /** The configured Home quick actions, already resolved to full command ids. */
    quickActions: HomeQuickAction[];
}

/**
 * Home actions that dispatch to a contributed command, keyed by the webview
 * action type and mapped to the manifest command short id.
 *
 * `Command extends ExtensionCommandIdShort` makes a removed/renamed manifest
 * command collapse the action to `never`, so the Home action list and handler
 * stop compiling until the command is added back to the manifest.
 */
type HomeCommandActionIds = {
    syncAll: 'syncAll';
    syncActive: 'sync';
    syncSelected: 'syncSelected';
    syncCheck: 'syncCheck';
    syncTsconfig: 'syncTsconfig';
    fmt: 'fmt';
    lint: 'lint';
    scaffold: 'scaffold';
    migrate: 'migrate';
    installMcp: 'installMcp';
    installSkills: 'installSkills';
    refresh: 'refresh';
    generateConfigs: 'generateConfigs';
    runWorkflow: 'runWorkflow';
    resetToolchain: 'resetToolchain';
    actions: 'actions';
    toggle: 'toggle';
    runVite: 'runVite';
    runProviderCommand: 'providers.runCommand';
    createVite: 'createVite';
    chooseDbxSource: 'chooseDbxSource';
    refreshFiles: 'refreshFiles';
    addProvider: 'providers.add';
    refreshProviders: 'providers.refresh';
    refreshTemplates: 'templates.refresh';
    registryNew: 'registry.new';
    registryRemove: 'registry.remove';
    selectVersion: 'selectVersion';
    templateAdd: 'templateAdd';
    templateRemove: 'templateRemove';
};

/** Home actions that dispatch to a contributed command with a project dir. */
type HomeDirCommandActionIds = {
    syncProject: 'syncProject';
    checkProject: 'checkProject';
    generateProjectConfig: 'generateConfig';
    resetProject: 'resetToolchain';
    runProjectWorkflow: 'runWorkflow';
    runProjectVite: 'runProjectVite';
    goToProject: 'goToProject';
};

type HomeCommandActionEntry<
    Action extends string,
    Command,
> = Command extends ExtensionCommandIdShort ? { type: Action } : never;

type HomeCommandAction = {
    [Action in keyof HomeCommandActionIds]: HomeCommandActionEntry<
        Action,
        HomeCommandActionIds[Action]
    >;
}[keyof HomeCommandActionIds];

type HomeDirCommandAction = {
    [
        Action in keyof HomeDirCommandActionIds
    ]: HomeDirCommandActionIds[Action] extends ExtensionCommandIdShort
        ? { type: Action; dir: string }
        : never;
}[keyof HomeDirCommandActionIds];

/** Home-only actions that do not dispatch to a contributed command. */
export type HomeLocalAction =
    | { type: 'ready' }
    | { type: 'toggleGlobal' }
    | { type: 'toggleWorkspace' }
    | { type: 'toggleToolchain' }
    | { type: 'setHorizontal'; value: boolean | 'auto' }
    | { type: 'openDocs' }
    | { type: 'openSettings' }
    | { type: 'manageQuickActions' }
    | { type: 'runCommand'; command: ExtensionCommandId };

export type HomeAction = HomeCommandAction | HomeDirCommandAction | HomeLocalAction;

export interface HomeModelDeps {
    providers: { list(): Provider[] };
    enabled: EnabledState;
    companion: { counterpartLabel: string; available(): boolean };
    versions?: { extension?: string; dbx?: string };
}

export interface HomeActionDeps {
    /** The running extension id (`publisher.name`), used by "Open settings". */
    extensionId: string;
    enabled: EnabledState;
    enabledToggle: EnabledToggle;
    toggleToolchain: () => Promise<void>;
    setHorizontal: (value: boolean | 'auto') => Promise<void>;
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

/* -------------------------------------------------------------------------- */
/* Prompts / actions                                                          */
/* -------------------------------------------------------------------------- */

/** One selectable item in a paged QuickPick. */
export interface PromptItem<T> {
    label: string;
    description?: string;
    detail?: string;
    value: T;
}

/** A navigation item rendered before the real choices. */
export type PromptNavigation = { type: 'back' } | { type: 'next'; page: number; pages: number };

/** The minimal UI surface the prompt factory needs. */
export interface PromptHost {
    pick: <T>(
        items: readonly (PromptItem<T> | { label: string; navigation: PromptNavigation })[],
        options: { title?: string; placeHolder?: string; canPickMany?: boolean }
    ) => Promise<unknown>;
    input: (options: {
        title?: string;
        prompt?: string;
        value?: string;
        placeHolder?: string;
    }) => Promise<string | undefined>;
    confirm: (options: {
        title?: string;
        prompt: string;
        value?: boolean;
    }) => Promise<boolean | undefined>;
}

/** A declarative prompt argument. */
export interface PromptArgument {
    name: string;
    description: string;
    type: 'string' | 'boolean' | 'choice' | 'multiselect';
    required?: boolean;
    default?: string | boolean | string[];
    choices?: { label: string; value: string; description?: string }[];
}

/** A declarative action (CLI-like, rendered as VS Code prompts). */
export interface PromptAction {
    id: string;
    label: string;
    group: string;
    description?: string;
    arguments?: PromptArgument[];
    /** The VS Code command to delegate execution to. */
    command?: CommandId;
    /** Or a direct runner (used when the action needs its own prompts). */
    run?: (values: Record<string, unknown>, host: PromptHost) => Promise<void>;
}

/**
 * Wraps an action's execution (for a running notification, cancellation, ...).
 * `execute` resolves when the action's command/runner completes.
 */
export type PromptActionRunner = (
    action: PromptAction,
    values: Record<string, unknown> | undefined,
    execute: () => Promise<void>
) => Promise<void>;

/* -------------------------------------------------------------------------- */
/* Providers                                                                  */
/* -------------------------------------------------------------------------- */

export interface ProviderCommand {
    /** The namespaced `dbx` command name, eg. `vite dev`. */
    name: string;
    /** The wrapped subcommand, eg. `dev`. */
    subcommand: string;
    description: string;
    group?: string;
    aliases?: string[];
}

export interface Provider {
    id: string;
    name: string;
    description?: string;
    homepage?: string;
    binary?: string;
    /** Whether the provider's binary/tooling is available for this project. */
    available?: boolean;
    commands: ProviderCommand[];
}

/** A provider tree node (a provider, or one of its commands). */
export interface ProviderNode {
    kind: 'provider';
    provider: Provider;
    /** Whether the provider lives in the custom registry (removable). */
    custom: boolean;
    root: string;
}

export interface ProviderCommandNode {
    kind: 'command';
    provider: Provider;
    command: ProviderCommand;
    root: string;
}

export type ProviderTreeNode = ProviderNode | ProviderCommandNode;

/* -------------------------------------------------------------------------- */
/* Registries                                                                 */
/* -------------------------------------------------------------------------- */

/** A detected registry (mirrors `dbx registry --json`). */
export interface RegistryEntry {
    path: string;
    scope: 'project' | 'global';
    remote: boolean;
    kind: 'templates' | 'providers';
}

export interface RegistryRootNode {
    kind: 'root';
    category: 'providers' | 'templates';
    label: string;
    entries: RegistryEntry[];
}

export interface RegistryItemNode {
    kind: 'registry';
    category: 'providers' | 'templates';
    entry: RegistryEntry;
}

export type RegistryTreeNode = RegistryRootNode | RegistryItemNode;

/* -------------------------------------------------------------------------- */
/* Templates                                                                  */
/* -------------------------------------------------------------------------- */

export interface TemplateVariable {
    name: string;
    prompt?: string;
    default?: string;
    options?: string[];
    required?: boolean;
}

export interface TemplateAction {
    id: string;
    prompt?: string;
    default?: boolean;
    builtin?: string;
    module?: string;
    command?: string;
}

export interface Template {
    id: string;
    name: string;
    description?: string;
    kind?: string;
    type?: string;
    online?: boolean;
    tags?: string[];
    variables?: TemplateVariable[];
    actions?: TemplateAction[];
}

/* -------------------------------------------------------------------------- */
/* Decorations                                                                */
/* -------------------------------------------------------------------------- */

export interface ManagedFileDecorationProviderOptions {
    /** The files to decorate (default: every discovered project). */
    sources?: () => Iterable<{ dir: string }>;
    /** Whether decorations are enabled (default: always). */
    enabled?: () => boolean;
}
