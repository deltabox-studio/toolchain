import fs from 'node:fs';
import path from 'node:path';

import {
    CONFIG_FILE_NAMES,
    projectToPackageJson,
    regenerateEnabled,
    splitPackageName,
} from '@deltabox/toolchain/shared/config';
import { readJsonAt } from '@deltabox/toolchain/shared/node';
import {
    type ManagedFile,
    type PackageJson,
    type SyncTask,
} from '@deltabox/toolchain/shared/types';

/** The nearest ancestor directory containing a `.git` entry (the repo root). */
function gitRoot(cwd: string): string | undefined {
    let dir = path.resolve(cwd);
    for (;;) {
        if (fs.existsSync(path.join(dir, '.git'))) return dir;
        const parent = path.dirname(dir);
        if (parent === dir) return undefined;
        dir = parent;
    }
}

/**
 * The nearest ancestor directory with a `dbx.config.*` (the monorepo root).
 * Used as the repo-root fallback when a workspace is not inside a git checkout
 * yet, so `repository.directory` is still written.
 */
function configRoot(cwd: string): string | undefined {
    let dir = path.dirname(path.resolve(cwd));
    for (;;) {
        if (CONFIG_FILE_NAMES.some(name => fs.existsSync(path.join(dir, name)))) return dir;
        const parent = path.dirname(dir);
        if (parent === dir) return undefined;
        dir = parent;
    }
}

/** Whether `dir` is a workspace root: `package.json` `workspaces` or `pnpm-workspace.yaml`. */
function isWorkspaceRoot(dir: string): boolean {
    if (fs.existsSync(path.join(dir, 'pnpm-workspace.yaml'))) return true;
    const workspaces = readJsonAt<PackageJson>(dir, 'package.json')?.workspaces as unknown;
    return (
        Array.isArray(workspaces) ||
        (workspaces !== null &&
            typeof workspaces === 'object' &&
            Array.isArray((workspaces as { packages?: unknown }).packages))
    );
}

/**
 * The nearest ancestor workspace root (a `package.json` with `workspaces`, or
 * a `pnpm-workspace.yaml`). Used when the source has neither `.git` nor a
 * root `dbx.config.*`, e.g. a deploy platform's copy of the repository.
 */
function workspaceRoot(cwd: string): string | undefined {
    let dir = path.dirname(path.resolve(cwd));
    for (;;) {
        if (isWorkspaceRoot(dir)) return dir;
        const parent = path.dirname(dir);
        if (parent === dir) return undefined;
        dir = parent;
    }
}

/**
 * The repo root: the git checkout, falling back to the nearest ancestor config,
 * then the nearest ancestor workspace root.
 */
function repoRoot(cwd: string): string | undefined {
    return gitRoot(cwd) ?? configRoot(cwd) ?? workspaceRoot(cwd);
}

/** The `repository.directory` already in a `package.json`, if any. */
function existingDirectory(pkg: PackageJson): string | undefined {
    const repository = pkg.repository as unknown;
    if (repository === null || typeof repository !== 'object') return undefined;
    const directory = (repository as { directory?: unknown }).directory;
    return typeof directory === 'string' && directory !== '' ? directory : undefined;
}

/**
 * The `project` sync task: writes the fields a `dbx.config.project` **defines**
 * into the project's `package.json` (name, description, author, license,
 * homepage, repository, packageManager). It never clears a field the config does
 * not mention, and `repo` resolves to the workspace path through
 * `repository.directory`. Runs only when a `project` section is defined.
 */
export function projectSyncTask(): SyncTask {
    return {
        name: 'project',
        enabled: config => config.project !== undefined,
        regenerate: config => regenerateEnabled(config.project),
        run: ctx => {
            const project = ctx.config.project;
            if (!project) return [];
            const pkg = readJsonAt<PackageJson>(ctx.cwd, 'package.json');
            if (!pkg) return [];

            // Without any root marker (a copy of the source with no `.git`, no
            // root config and no workspaces), keep the committed directory so
            // the regenerated file does not drift from the repository.
            const root = repoRoot(ctx.cwd);
            const directory = root
                ? path.resolve(root) !== path.resolve(ctx.cwd)
                    ? path.relative(root, ctx.cwd).replace(/\\/g, '/')
                    : undefined
                : existingDirectory(pkg);

            // The config wins. When it names the package but omits the scope,
            // fall back to the `package.json` scope so a nested workspace keeps
            // its scoped name (mirrors the token resolution in the config loader).
            const merged: NonNullable<typeof project> = { ...project };
            if (merged.name !== undefined && merged.scope === undefined && pkg.name) {
                const { scope } = splitPackageName(pkg.name);
                if (scope) merged.scope = scope;
            }
            // A monorepo root keeps the scope it already has (the toolchain's
            // own `@scope/name` root) but an unscoped root never gains one: the
            // scope names workspace packages, not `myapp` itself.
            if (merged.type === 'monorepo-root' || ctx.projectType === 'monorepo-root') {
                if (!splitPackageName(pkg.name).scope) delete merged.scope;
            }
            const updates = projectToPackageJson(merged, directory ? { directory } : {}) as Record<
                string,
                unknown
            >;
            if (Object.keys(updates).length === 0) return [];

            const next = { ...pkg, ...updates };
            // `package.json` is user-owned: write the changed fields but never
            // track it as a generated file (so reset never deletes it).
            const files: ManagedFile[] = [
                {
                    path: 'package.json',
                    content: `${JSON.stringify(next, null, 4)}\n`,
                    track: false,
                },
            ];
            return files;
        },
    };
}
