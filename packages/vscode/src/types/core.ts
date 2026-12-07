/** A discovered project (a `package.json` and/or a dbx config directory). */
export interface Project {
    kind: 'project';
    /** Absolute project directory. */
    dir: string;
    /** Package name (falling back to the directory name). */
    label: string;
    /** Workspace-relative path. */
    relativePath: string;
    /** Package name when available. */
    packageName?: string;
    /** Project kind inferred from graph location/files. */
    type: 'monorepo-root' | 'monorepo-workspace' | 'project';
    /** Whether the directory has a `dbx.config.*` (syncable). */
    hasConfig: boolean;
    /** Whether a `vite.config.*` carries the `dbx()` plugin (plugin mode). */
    plugin: boolean;
    /** Internal package dependencies (package names). */
    dependencies: string[];
    /** ISO timestamp of the last sync recorded in the project manifest. */
    syncedAt?: string;
    /** Number of files recorded in the project manifest. */
    trackedFiles: number;
}

export interface ProjectGroup {
    kind: 'group';
    /** Absolute workspace-folder directory. */
    dir: string;
    label: string;
    packageManager?: string;
    projects: Project[];
}

export type ProjectTreeNode = ProjectGroup | Project;

/** A tracked/generated file node (grouped per workspace root). */
export interface TrackedFileNode {
    kind: 'fileGroup' | 'file';
    label: string;
    /** Workspace root the file belongs to. */
    root: string;
    /** Repo-relative path (files only). */
    file?: string;
    /** The config key owning a workflow conflict (conflict files only). */
    conflict?: string;
    /** Whether this group lists workflow conflicts instead of managed files. */
    conflictGroup?: boolean;
    children?: TrackedFileNode[];
}

/** The tracked/generated file manifest for a project. */
export interface ProjectManifest {
    files: string[];
    syncedAt?: string;
    /** The dbx and VS Code extension versions that last synced this project. */
    versions?: { dbx?: string; vscode?: string };
    /** Workflow paths dbx left untouched, mapped to the config key that owns them. */
    workflowConflicts?: Record<string, string>;
}

/** A directory that owns a `.dbx/toolchain/manifest.json`. */
export interface ManagedFileSource {
    dir: string;
}

/* -------------------------------------------------------------------------- */
/* Workflows                                                                  */
/* -------------------------------------------------------------------------- */

/** The CI vendor a workflow targets. */
export type WorkflowProvider = 'github' | 'gitlab' | 'azure';

/** One enabled workflow as the CLI reports it. */
export interface WorkflowTarget {
    /** The built-in id (`ci`, `release`, ...) or the custom workflow key. */
    id: string;
    /** The repo-relative workflow file path. */
    path: string;
    /** The CI vendor the workflow targets. */
    provider: WorkflowProvider;
    /** Whether the workflow comes from `ci.custom`. */
    custom?: boolean;
    /** The workflow file's basename. */
    file?: string;
}

/** A quick-pick item for a workflow target. */
export interface WorkflowQuickPickItem {
    label: string;
    description: string;
    detail: string;
    target: WorkflowTarget;
}

/* -------------------------------------------------------------------------- */
/* Watch inputs                                                               */
/* -------------------------------------------------------------------------- */

/** The tsconfig file names a project's config resolves to. */
export interface TsconfigFileNames {
    baseFile: string;
    rootFile: string;
    defaultFile: string;
    buildFile: string;
}

/** What `dbx watch --list --json` reports for a project root. */
export interface WatchInputs {
    /** Repo-relative input globs (the config file + every active task's inputs). */
    globs: string[];
    /** The resolved tsconfig file names. */
    tsconfig: TsconfigFileNames;
}

/** One file-system watcher to create. */
export interface WatchTarget {
    /** The glob pattern, relative to {@link base} (or the workspace folders). */
    glob: string;
    /**
     * The folder the glob is relative to; absent for a user-configured glob,
     * which VS Code matches across every workspace folder.
     */
    base?: string;
    /** The workspace root that owns this input (for a per-root sync). */
    root?: string;
}
