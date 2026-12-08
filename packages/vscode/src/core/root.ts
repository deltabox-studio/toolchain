import fs from 'node:fs';
import path from 'node:path';

const CONFIG_PREFIX = 'dbx.config.';

/**
 * Whether `dir` has toolchain-generated files or a config. This is a stronger
 * signal than a bare git checkout when several unrelated repos are open.
 */
export function hasToolchainMarker(dir: string): boolean {
    try {
        if (fs.existsSync(path.join(dir, '.dbx', 'toolchain', 'projects.json'))) return true;
        if (fs.existsSync(path.join(dir, '.dbx', 'toolchain', 'manifest.json'))) return true;
        return fs.readdirSync(dir).some(name => name.startsWith(CONFIG_PREFIX));
    } catch {
        return false;
    }
}

/**
 * Whether `dir` is the root of a toolchain project (or a git checkout). Used to
 * find the project root when a workspace folder is only a parent of one.
 */
export function isProjectRoot(dir: string): boolean {
    return hasToolchainMarker(dir) || fs.existsSync(path.join(dir, '.git'));
}

function isInside(file: string, dir: string): boolean {
    const relative = path.relative(path.resolve(dir), path.resolve(file));
    return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
}

/** The workspace folder that contains `file` (the deepest one when nested). */
export function workspaceFolderOf(folders: readonly string[], file: string): string | undefined {
    const absolute = path.resolve(file);
    return folders
        .map(dir => path.resolve(dir))
        .filter(dir => isInside(absolute, dir))
        .sort((a, b) => b.length - a.length)[0];
}

/**
 * Put the workspace folder the user is working in first. Callers use
 * `workspaceRoots()[0]` as the primary root; in a multi-root workspace that
 * should follow the active editor instead of the `.code-workspace` order.
 */
export function orderWorkspaceRoots(folders: readonly string[], activeFile?: string): string[] {
    const roots = folders.map(dir => path.resolve(dir));
    if (roots.length <= 1) return roots;
    const active = activeFile ? workspaceFolderOf(roots, activeFile) : undefined;
    const preferred =
        active ?? roots.find(hasToolchainMarker) ?? roots.find(isProjectRoot) ?? roots[0]!;
    return [preferred, ...roots.filter(dir => dir !== preferred)];
}

/**
 * The root of the project the active file belongs to. A workspace folder can
 * be a parent of several checkouts, so descend to the outermost project root on
 * the active file's path.
 */
export function resolveProjectRoot(
    folders: readonly string[],
    activeFile?: string
): string | undefined {
    const roots = folders.map(dir => path.resolve(dir));
    if (roots.length === 0) return undefined;
    const file = activeFile ? path.resolve(activeFile) : undefined;
    const folder = file ? workspaceFolderOf(roots, file) : undefined;
    if (!folder) {
        return roots.find(hasToolchainMarker) ?? roots.find(isProjectRoot) ?? roots[0];
    }
    if (isProjectRoot(folder)) return folder;
    // Walk the active file's path from the workspace folder down. The first
    // marker is the outermost project root (eg. a checkout inside a folder that
    // contains several projects).
    const relative = path.relative(folder, file!);
    let dir = folder;
    for (const segment of relative.split(path.sep).slice(0, -1)) {
        dir = path.join(dir, segment);
        if (isProjectRoot(dir)) return dir;
    }
    return folder;
}
