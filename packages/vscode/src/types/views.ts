import type { GenerateCommands, SyncCommands } from './commands.js';
import type { EnabledState, EnabledToggle, HomeBreakpoints } from './config.js';
import type { Project } from './core.js';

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
}

export interface HomeModel {
    enabled: boolean;
    /** Where the effective enabled value came from. */
    enabledSource: 'config' | 'setting' | 'default';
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
    /** Directory of the deepest project owning the active editor file. */
    activeProjectDir?: string;
    /** The stable/dev counterpart extension. */
    companion: { label: string; available: boolean };
    /** Home layout settings. */
    style: { horizontal: boolean | 'auto'; breakpoints: HomeBreakpoints };
}

export type HomeAction =
    | { type: 'ready' }
    | { type: 'syncAll' }
    | { type: 'syncActive' }
    | { type: 'syncSelected' }
    | { type: 'syncCheck' }
    | { type: 'syncTsconfig' }
    | { type: 'fmt' }
    | { type: 'lint' }
    | { type: 'scaffold' }
    | { type: 'migrate' }
    | { type: 'installMcp' }
    | { type: 'installSkills' }
    | { type: 'refresh' }
    | { type: 'generateConfigs' }
    | { type: 'runWorkflow' }
    | { type: 'migrate' }
    | { type: 'resetToolchain' }
    | { type: 'actions' }
    | { type: 'toggle' }
    | { type: 'toggleGlobal' }
    | { type: 'toggleWorkspace' }
    | { type: 'toggleToolchain' }
    | { type: 'setHorizontal'; value: boolean | 'auto' }
    | { type: 'runVite' }
    | { type: 'runProviderCommand' }
    | { type: 'createVite' }
    | { type: 'chooseDbxSource' }
    | { type: 'refreshFiles' }
    | { type: 'addProvider' }
    | { type: 'refreshProviders' }
    | { type: 'refreshTemplates' }
    | { type: 'registryNew' }
    | { type: 'registryRemove' }
    | { type: 'selectVersion' }
    | { type: 'templateAdd' }
    | { type: 'templateRemove' }
    | { type: 'openDocs' }
    | { type: 'openSettings' }
    | { type: 'syncProject'; dir: string }
    | { type: 'checkProject'; dir: string }
    | { type: 'generateProjectConfig'; dir: string }
    | { type: 'resetProject'; dir: string }
    | { type: 'runProjectWorkflow'; dir: string }
    | { type: 'runProjectVite'; dir: string }
    | { type: 'goToProject'; dir: string };

export interface HomeModelDeps {
    providers: { list(): Provider[] };
    enabled: EnabledState;
    companion: { counterpartLabel: string; available(): boolean };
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
    command?: string;
    /** Or a direct runner (used when the action needs its own prompts). */
    run?: (values: Record<string, unknown>, host: PromptHost) => Promise<void>;
}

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
