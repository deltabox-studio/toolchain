import fs from 'node:fs';
import path from 'node:path';

import * as vscode from 'vscode';

import { extensionManifest } from '../manifest/index.js';
import type {
    Project,
    ProjectGroup,
    ProjectTreeNode,
    TrackedFileNode,
    TsconfigFileNames,
} from '../types/index.js';
import { yieldToEventLoop } from '../utils/async.js';
import { readJson } from '../utils/fs.js';
import { deepestProjectDir } from './managed-files.js';
import { readManifest } from './manifest.js';
import { DEFAULT_TSCONFIG_FILES } from './watch-inputs.js';

export { readManifest } from './manifest.js';

const CONFIG_PREFIX = 'dbx.config.';
const PROJECT_GROUPS = ['packages', 'apps', 'sdk'];

interface GraphNode {
    name?: string;
    dir: string;
    hasConfig: boolean;
    config?: string;
    dependencies?: string[];
}

interface ProjectGraphFile {
    projects?: GraphNode[];
    dbxProjects?: GraphNode[];
    order?: string[];
    packageManager?: string;
}

/** Read the generated project graph for a root, if present. */
export function readProjectGraph(root: string): ProjectGraphFile | undefined {
    try {
        return readJson<ProjectGraphFile, true>(
            path.join(root, '.dbx', 'toolchain', 'projects.json')
        );
    } catch {
        return undefined;
    }
}

/**
 * Detect the package manager from the root manifest/lockfiles. Used as a
 * fallback when the generated project graph is missing or predates its
 * `packageManager` field.
 */
export function detectPackageManager(root: string): string | undefined {
    try {
        const pkg = readJson<{ packageManager?: unknown }, true>(path.join(root, 'package.json'), {
            parse: true,
        });
        const declared = typeof pkg?.packageManager === 'string' ? pkg.packageManager : '';
        const name = declared.split('@')[0]?.trim();
        if (name) return name;
    } catch {
        // missing/invalid package.json: fall back to the lockfiles
    }
    const has = (file: string): boolean => {
        try {
            return fs.existsSync(path.join(root, file));
        } catch {
            return false;
        }
    };
    if (has('yarn.lock') || has('.yarnrc.yml')) return 'yarn';
    if (has('pnpm-lock.yaml') || has('pnpm-workspace.yaml')) return 'pnpm';
    if (has('bun.lock') || has('bun.lockb')) return 'bun';
    if (has('package-lock.json') || has('npm-shrinkwrap.json')) return 'npm';
    return undefined;
}

function hasToolchainConfig(dir: string): boolean {
    try {
        return fs.readdirSync(dir).some(name => name.startsWith(CONFIG_PREFIX));
    } catch {
        return false;
    }
}

const VITE_CONFIG_PREFIX = 'vite.config.';
const DBX_PLUGIN_SOURCE = /@deltabox\/toolchain(?:\/vite)?['"]|\bdbx\s*\(/;

/** Whether a hand-written `vite.config.*` in `dir` uses the `dbx()` plugin. */
function hasVitePluginConfig(dir: string): boolean {
    try {
        const file = fs
            .readdirSync(dir)
            .find(name => name.startsWith(VITE_CONFIG_PREFIX) && !name.endsWith('.d.ts'));
        if (!file) return false;
        const source = fs.readFileSync(path.join(dir, file), 'utf-8');
        // A generated `resolveVite` shim reads `dbx.config.*`; it is not plugin mode.
        return DBX_PLUGIN_SOURCE.test(source) && !/resolveVite\s*[<(]/.test(source);
    } catch {
        return false;
    }
}

function packageName(dir: string): string | undefined {
    // Workspace scans probe ordinary folders (eg. `apps/`) that have no
    // package.json; a missing/broken manifest must not abort discovery.
    try {
        return readJson<{ name?: string }, true>(path.join(dir, 'package.json'), { parse: true })
            ?.name;
    } catch {
        return undefined;
    }
}

function childDirs(dir: string): string[] {
    try {
        return fs
            .readdirSync(dir, { withFileTypes: true })
            .filter(
                entry =>
                    entry.isDirectory() &&
                    !entry.name.startsWith('.') &&
                    entry.name !== 'node_modules'
            )
            .map(entry => path.join(dir, entry.name));
    } catch {
        return [];
    }
}

/** The tsconfig file names resolved from each root's config (see `dbx watch --list`). */
const tsconfigNames = new Map<string, TsconfigFileNames>();

/** Record the tsconfig file names a workspace root's config resolves to. */
export function setTsconfigFileNames(root: string, names: TsconfigFileNames): void {
    tsconfigNames.set(path.resolve(root), names);
}

/** The workspace default tsconfig name for a root (custom `defaultFile` honoured). */
export function defaultTsconfigFile(root: string): string {
    return tsconfigNames.get(path.resolve(root))?.defaultFile ?? DEFAULT_TSCONFIG_FILES.defaultFile;
}

function inferType(dir: string, root: string): Project['type'] {
    if (dir === root) return 'monorepo-root';
    return fs.existsSync(path.join(dir, defaultTsconfigFile(root)))
        ? 'monorepo-workspace'
        : 'project';
}

function toProject(
    root: string,
    dir: string,
    hasConfig: boolean,
    dependencies: string[],
    plugin: boolean = false
): Project {
    const name = packageName(dir);
    const manifest = readManifest(dir);
    // The workspace folder itself resolves to an absolute path; fall back to its
    // basename so the root card shows `proxified`, not `g:\...\proxified`.
    const relative = vscode.workspace.asRelativePath(dir, false);
    const relativePath = !relative || path.isAbsolute(relative) ? path.basename(dir) : relative;
    return {
        kind: 'project',
        dir,
        label: name ?? path.basename(dir),
        relativePath,
        ...(name ? { packageName: name } : {}),
        type: inferType(dir, root),
        hasConfig,
        plugin,
        dependencies,
        ...(manifest.syncedAt ? { syncedAt: manifest.syncedAt } : {}),
        trackedFiles: manifest.files.length,
    };
}

function fromGraph(root: string, nodes: GraphNode[]): Project[] {
    return nodes
        .map(node => {
            const dir = path.resolve(root, node.dir);
            return toProject(
                root,
                dir,
                node.hasConfig,
                node.dependencies ?? [],
                hasVitePluginConfig(dir)
            );
        })
        .sort((a, b) => a.label.localeCompare(b.label));
}

function scanRoot(root: string): Project[] {
    const dirs = new Set<string>([root]);
    for (const child of childDirs(root)) {
        if (packageName(child)) dirs.add(child);
    }
    for (const group of PROJECT_GROUPS) {
        for (const child of childDirs(path.join(root, group))) {
            if (packageName(child)) dirs.add(child);
        }
    }
    return [...dirs]
        .sort((a, b) => (packageName(a) ?? a).localeCompare(packageName(b) ?? b))
        .map(dir => toProject(root, dir, hasToolchainConfig(dir), [], hasVitePluginConfig(dir)));
}

/**
 * Discover the projects for the open workspace folders. Prefers the generated
 * dependency graph (which lists every workspace package), then falls back to a
 * scan of the root and common workspace directories.
 */
export function discoverProjectGroups(): ProjectGroup[] {
    const folders = vscode.workspace.workspaceFolders ?? [];
    return folders.map(folder => {
        const root = folder.uri.fsPath;
        const graph = readProjectGraph(root);
        const discovered = graph?.projects?.length
            ? fromGraph(root, graph.projects)
            : scanRoot(root);
        // Invert the list so the hierarchy reads root-first (top -> bottom).
        const projects = [...discovered].reverse();
        return {
            kind: 'group' as const,
            dir: root,
            label: packageName(root) ?? path.basename(root),
            ...(graph?.packageManager ? { packageManager: graph.packageManager } : {}),
            projects,
        };
    });
}

/** Flatten all discovered projects. */
export function discoverProjects(): Project[] {
    return discoverProjectGroups().flatMap(group => group.projects);
}

/**
 * The tree data provider backing the Projects view.
 */
export class ProjectTreeProvider implements vscode.TreeDataProvider<ProjectTreeNode> {
    private readonly emitter = new vscode.EventEmitter<ProjectTreeNode | undefined>();
    readonly onDidChangeTreeData = this.emitter.event;
    private groups: ProjectGroup[] = [];
    private loading?: Promise<ProjectGroup[]>;
    private loaded = false;
    private revision = 0;

    refresh(): void {
        this.groups = [];
        this.loading = undefined;
        this.loaded = false;
        this.revision += 1;
        this.emitter.fire(undefined);
    }

    /** Load (and cache) the discovered groups once per refresh. */
    private ensureGroups(): ProjectGroup[] {
        if (!this.loaded) {
            this.groups = discoverProjectGroups();
            this.loaded = true;
        }
        return this.groups;
    }

    /** The async variant used by the tree, so VS Code shows its loading state. */
    private ensureGroupsAsync(): Promise<ProjectGroup[]> {
        if (this.loaded) return Promise.resolve(this.groups);
        if (!this.loading) {
            const revision = this.revision;
            this.loading = yieldToEventLoop().then(() => {
                const groups = discoverProjectGroups();
                if (this.revision === revision) {
                    this.groups = groups;
                    this.loaded = true;
                    this.loading = undefined;
                    this.emitter.fire(undefined);
                }
                return groups;
            });
        }
        return this.loading;
    }

    /** The stable project node for a directory (used by `treeView.reveal`). */
    findProject(dir: string): Project | undefined {
        const target = path.resolve(dir);
        for (const group of this.ensureGroups()) {
            const project = group.projects.find(
                candidate => path.resolve(candidate.dir) === target
            );
            if (project) return project;
        }
        return undefined;
    }

    /** Every discovered project (cached until the next refresh). */
    projects(): Project[] {
        return this.ensureGroups().flatMap(group => group.projects);
    }

    getChildren(element?: ProjectTreeNode): ProjectTreeNode[] {
        if (!element) {
            if (!this.loaded) {
                void this.ensureGroupsAsync();
                return [];
            }
            return this.groups;
        }
        return element.kind === 'group' ? element.projects : [];
    }

    /**
     * The parent group a project belongs to. `TreeView.reveal` uses this to
     * expand the ancestors of a node that is not currently loaded.
     */
    getParent(element: ProjectTreeNode): ProjectTreeNode | undefined {
        if (element.kind === 'group') return undefined;
        const target = path.resolve(element.dir);
        return this.ensureGroups().find(group =>
            group.projects.some(project => path.resolve(project.dir) === target)
        );
    }

    getTreeItem(node: ProjectTreeNode): vscode.TreeItem {
        if (node.kind === 'group') {
            const item = new vscode.TreeItem(node.label, vscode.TreeItemCollapsibleState.Expanded);
            item.description = node.packageManager;
            item.tooltip = node.dir;
            item.resourceUri = vscode.Uri.file(node.dir);
            item.iconPath = new vscode.ThemeIcon('repo');
            item.contextValue =
                extensionManifest.ctx.constants.EXTENSION_CONTEXT_VALUE.projectGroup;
            return item;
        }

        const item = new vscode.TreeItem(node.label, vscode.TreeItemCollapsibleState.None);
        item.description = node.plugin
            ? `${node.type} · plugin`
            : node.hasConfig
              ? node.type
              : `${node.type} · no config`;
        item.tooltip = [
            node.packageName ?? node.dir,
            node.dir,
            node.dependencies.length ? `Depends on: ${node.dependencies.join(', ')}` : '',
        ]
            .filter(Boolean)
            .join('\n');
        item.resourceUri = vscode.Uri.file(node.dir);
        item.iconPath = new vscode.ThemeIcon(
            node.hasConfig || node.plugin
                ? 'check'
                : node.type === 'monorepo-root'
                  ? 'repo'
                  : 'circle-outline'
        );
        item.contextValue =
            node.hasConfig || node.plugin
                ? extensionManifest.ctx.constants.EXTENSION_CONTEXT_VALUE.projectConfigured
                : extensionManifest.ctx.constants.EXTENSION_CONTEXT_VALUE.project;
        return item;
    }
}

/** Convert an absolute path to a workspace-relative, POSIX display path. */
function workspaceRelative(root: string, absolute: string): string {
    return path.relative(path.resolve(root), path.resolve(absolute)).split(path.sep).join('/');
}

/**
 * Build the Managed Files tree from every discovered project manifest, not just
 * the workspace root's manifest. A project records its files relative to its own
 * directory, so each entry is resolved to an absolute path, deduplicated (a root
 * manifest may repeat a workspace file), grouped under the deepest owning
 * project and displayed workspace-relative. Workflow conflicts from every
 * manifest are merged into one list per workspace.
 */
export function trackedFileNodes(workspaces: Iterable<ProjectGroup>): TrackedFileNode[] {
    const nodes: TrackedFileNode[] = [];
    for (const workspace of workspaces) {
        const projects = [...workspace.projects];
        const sources = new Set<string>([path.resolve(workspace.dir)]);
        for (const project of projects) sources.add(path.resolve(project.dir));

        const buckets = new Map<string, TrackedFileNode>();
        const seenFiles = new Set<string>();
        const files: { absolute: string; label: string }[] = [];
        const conflicts = new Map<string, string>();

        for (const source of sources) {
            const manifest = readManifest(source);
            for (const file of manifest.files) {
                const absolute = path.resolve(source, file);
                const key = process.platform === 'win32' ? absolute.toLowerCase() : absolute;
                if (seenFiles.has(key)) continue;
                seenFiles.add(key);
                files.push({
                    absolute,
                    label: workspaceRelative(workspace.dir, absolute),
                });
            }

            for (const [file, conflict] of Object.entries(manifest.workflowConflicts ?? {})) {
                const label = workspaceRelative(workspace.dir, path.resolve(source, file));
                // A root manifest and a project manifest can both record the
                // same hand-written workflow; keep a single node.
                if (!conflicts.has(label)) conflicts.set(label, conflict);
            }
        }

        files.sort((a, b) => a.label.localeCompare(b.label));
        for (const { absolute, label } of files) {
            const ownerDir = path.resolve(deepestProjectDir(absolute, projects) ?? workspace.dir);
            const owner = projects.find(project => path.resolve(project.dir) === ownerDir);
            let group = buckets.get(ownerDir);
            if (!group) {
                group = {
                    kind: 'fileGroup',
                    label: owner?.label ?? path.basename(ownerDir),
                    root: workspace.dir,
                    children: [],
                };
                buckets.set(ownerDir, group);
            }
            group.children?.push({ kind: 'file', label, root: workspace.dir, file: label });
        }

        nodes.push(...buckets.values());
        const merged = [...conflicts.entries()].sort(([a], [b]) => a.localeCompare(b));
        if (merged.length > 0) {
            nodes.push({
                kind: 'fileGroup',
                label: 'Workflow conflicts',
                root: workspace.dir,
                conflictGroup: true,
                children: merged.map(([file, conflict]) => ({
                    kind: 'file',
                    label: file,
                    root: workspace.dir,
                    file,
                    conflict,
                })),
            });
        }
    }
    return nodes;
}

/** The tree data provider backing the Tracked Files view. */
export class TrackedFilesTreeProvider implements vscode.TreeDataProvider<TrackedFileNode> {
    private readonly emitter = new vscode.EventEmitter<TrackedFileNode | undefined>();
    readonly onDidChangeTreeData = this.emitter.event;
    private roots: TrackedFileNode[] = [];
    private loading?: Promise<TrackedFileNode[]>;
    private loaded = false;
    private revision = 0;

    refresh(): void {
        this.roots = [];
        this.loading = undefined;
        this.loaded = false;
        this.revision += 1;
        this.emitter.fire(undefined);
    }

    private build(): TrackedFileNode[] {
        return trackedFileNodes(discoverProjectGroups());
    }

    private ensureRootsAsync(): Promise<TrackedFileNode[]> {
        if (this.loaded) return Promise.resolve(this.roots);
        if (!this.loading) {
            const revision = this.revision;
            this.loading = yieldToEventLoop().then(() => {
                const roots = this.build();
                if (this.revision === revision) {
                    this.roots = roots;
                    this.loaded = true;
                    this.loading = undefined;
                    this.emitter.fire(undefined);
                }
                return roots;
            });
        }
        return this.loading;
    }

    getChildren(element?: TrackedFileNode): TrackedFileNode[] {
        if (element) return element.children ?? [];
        if (!this.loaded) {
            void this.ensureRootsAsync();
            return [];
        }
        return this.roots;
    }

    getTreeItem(node: TrackedFileNode): vscode.TreeItem {
        if (node.kind === 'fileGroup') {
            const item = new vscode.TreeItem(
                node.label,
                node.children?.length
                    ? vscode.TreeItemCollapsibleState.Expanded
                    : vscode.TreeItemCollapsibleState.None
            );
            item.description = `${node.children?.length ?? 0}`;
            item.tooltip = node.conflictGroup
                ? 'Hand-written workflows dbx left untouched. Set the listed config key to `{ enabled: false }` to make the opt-out explicit.'
                : node.root;
            item.iconPath = new vscode.ThemeIcon(node.conflictGroup ? 'warning' : 'file-directory');
            item.contextValue = node.conflictGroup
                ? extensionManifest.ctx.constants.EXTENSION_CONTEXT_VALUE.fileConflictGroup
                : extensionManifest.ctx.constants.EXTENSION_CONTEXT_VALUE.fileGroup;
            return item;
        }

        const absolute = path.resolve(node.root, node.file ?? '');
        const item = new vscode.TreeItem(
            path.basename(node.file ?? node.label),
            vscode.TreeItemCollapsibleState.None
        );
        item.description = node.conflict
            ? `conflict: ${node.conflict}`
            : path.dirname(node.file ?? '');
        item.resourceUri = vscode.Uri.file(absolute);
        item.tooltip = node.conflict
            ? `${node.file}\nConflicts with ${node.conflict}; dbx left it untouched.`
            : node.file;
        item.contextValue = node.conflict
            ? extensionManifest.ctx.constants.EXTENSION_CONTEXT_VALUE.fileConflict
            : extensionManifest.ctx.constants.EXTENSION_CONTEXT_VALUE.file;
        if (node.conflict) item.iconPath = new vscode.ThemeIcon('warning');
        item.command = {
            command: 'vscode.open',
            title: 'Open',
            arguments: [vscode.Uri.file(absolute)],
        };
        return item;
    }
}
