import fs from 'node:fs';
import path from 'node:path';

import { globalToolchainDir, globalToolchainRoot } from '@deltabox/toolchain/shared/node';

import { findConfigFile } from './loader.js';
import { MANIFEST_DIR, readManifest } from './manifest.js';
import { resolveManagedPath } from './paths.js';
import { type SelectProjectsOptions, selectProjects } from './select.js';

/** What parts of the tooling to remove for a project. */
export interface ResetSelectors {
    /** Remove the generated/managed files listed in the manifest. */
    generated?: boolean;
    /** Remove the `.dbx/toolchain` directory (manifest + graph). */
    manifest?: boolean;
    /** Remove the `dbx.config.*` file(s). */
    config?: boolean;
}

/**
 * Undo the state a sync applied to user-owned files before the manifest that
 * records it is removed (eg. `tsconfig.overrides`). Returns the repo-relative
 * files it restored (or would restore on a dry run).
 */
export type ResetRestore = (cwd: string, options: { dryRun: boolean }) => string[];

export interface ResetCliOptions extends ResetSelectors {
    /** The project directory to reset. */
    cwd: string;
    /** Report what would be removed without deleting anything. */
    dryRun?: boolean;
    /** Run before the manifest is removed, while its recorded state still exists. */
    restore?: ResetRestore;
}

export interface ResetToolchainResult {
    /** Repo-relative paths removed (or that would be removed). */
    removed: string[];
    /** User-owned files restored before the manifest was removed. */
    restored: string[];
    /** Manifest paths ignored because they resolve outside the project root. */
    skipped: string[];
    /** Whether this was a dry run. */
    dryRun: boolean;
}

/** Normalize a path to forward slashes. */
function norm(value: string): string {
    return value.replace(/\\/g, '/');
}

/** Resolve the selectors, defaulting to generated files + the manifest. */
function resolveSelectors(options: ResetSelectors): Required<ResetSelectors> {
    const explicit =
        options.generated !== undefined ||
        options.manifest !== undefined ||
        options.config !== undefined;
    return {
        generated: options.generated ?? !explicit,
        manifest: options.manifest ?? !explicit,
        config: options.config ?? false,
    };
}

/**
 * Remove the tooling artifacts from a single project: the generated files
 * recorded in `.dbx/toolchain/manifest.json`, the `.dbx/toolchain` directory and/or
 * the `dbx.config.*` file. With no selectors the generated files + the
 * manifest directory are removed (the config is kept).
 */
export function resetToolchain(options: ResetCliOptions): ResetToolchainResult {
    const { cwd } = options;
    const dryRun = options.dryRun ?? false;
    const selectors = resolveSelectors(options);
    const removed: string[] = [];
    const skipped: string[] = [];

    const removeFile = (abs: string, rel: string): void => {
        if (!fs.existsSync(abs)) return;
        // A stale manifest entry may now name a directory: never remove it (or
        // make the whole reset fail).
        if (!fs.statSync(abs).isFile()) {
            skipped.push(rel);
            return;
        }
        if (!dryRun) fs.rmSync(abs, { force: true });
        removed.push(rel);
    };

    if (selectors.generated) {
        const manifest = readManifest(cwd);
        for (const rel of manifest.files) {
            // Adopted files existed before dbx first managed them. A sync never
            // deletes them when their section goes away, so reset must not either.
            // A legacy manifest without `origins` cannot distinguish created from
            // adopted files, so leave them alone too: only an explicit `created`
            // origin is deletable.
            if (manifest.origins?.[rel] !== 'created') continue;
            let abs: string;
            try {
                abs = resolveManagedPath(cwd, rel);
            } catch {
                // Never follow a tampered/invalid manifest entry outside the root.
                skipped.push(rel);
                continue;
            }
            removeFile(abs, rel);
        }
    }

    if (selectors.config) {
        const config = findConfigFile(cwd);
        if (config) removeFile(config, norm(path.relative(cwd, config)));
    }

    const restored: string[] = [];
    if (selectors.manifest && options.restore) {
        restored.push(...options.restore(cwd, { dryRun }));
    }

    if (selectors.manifest) {
        const dir = path.resolve(cwd, MANIFEST_DIR);
        if (fs.existsSync(dir)) {
            // `.dbx/toolchain` also holds user configuration (project registries,
            // local templates, provider files). Only remove the generated state;
            // keep the directory when any user data remains.
            const generated = new Set(['manifest.json', 'timestamps.json', 'projects.json']);
            const entries = fs.readdirSync(dir);
            const generatedEntries = entries.filter(entry => generated.has(entry)).sort();
            const remaining = entries.filter(entry => !generated.has(entry));
            if (!dryRun) {
                for (const entry of generatedEntries) {
                    fs.rmSync(path.join(dir, entry), { force: true });
                }
                if (remaining.length === 0) fs.rmSync(dir, { recursive: true, force: true });
            }
            if (remaining.length === 0) {
                removed.push(`${MANIFEST_DIR}/`);
            } else {
                removed.push(...generatedEntries.map(entry => `${MANIFEST_DIR}/${entry}`));
            }
        }
    }

    return { removed, restored, skipped, dryRun };
}

export interface ResetProjectsOptions extends ResetSelectors, Omit<SelectProjectsOptions, 'kind'> {
    /** Apply to every discovered project under `root` (not just `root`). */
    recursive?: boolean;
    dryRun?: boolean;
    /** Run per project before its manifest is removed (see {@link ResetRestore}). */
    restore?: ResetRestore;
    /** Also remove the global toolchain state for {@link vscodeScope}. */
    global?: boolean;
    /** The VS Code setting scope whose global state to remove. */
    vscodeScope?: string;
}

export interface ResetProjectsResult {
    results: {
        dir: string;
        rel: string;
        removed: string[];
        restored: string[];
        skipped: string[];
    }[];
    dryRun: boolean;
    /** The global state removed alongside the projects (when requested). */
    global?: ResetGlobalResult;
}

/** Options for {@link resetGlobalToolchain}. */
export interface ResetGlobalOptions {
    /** The VS Code setting scope whose global state to remove. */
    scope?: string;
    /** Report what would be removed without deleting anything. */
    dryRun?: boolean;
}

export interface ResetGlobalResult {
    /** The global directory targeted by the reset. */
    dir: string;
    /** Absolute paths removed (or that would be removed). */
    removed: string[];
    dryRun: boolean;
}

/**
 * Remove the user-level toolchain state for a VS Code setting scope.
 *
 * The stable scope owns the historical `~/.dbx/toolchain` directory, so a
 * stable reset removes its entries but keeps `scopes/` (the isolated dev
 * extension state). A scoped reset removes only that scope's directory.
 */
export function resetGlobalToolchain(options: ResetGlobalOptions = {}): ResetGlobalResult {
    const dir = globalToolchainDir(options.scope);
    const dryRun = options.dryRun ?? false;
    const removed: string[] = [];

    const remove = (target: string): void => {
        if (!fs.existsSync(target)) return;
        if (!dryRun) fs.rmSync(target, { recursive: true, force: true });
        removed.push(target);
    };

    if (dir !== globalToolchainRoot()) {
        remove(dir);
        return { dir, removed, dryRun };
    }

    if (fs.existsSync(dir)) {
        for (const entry of fs.readdirSync(dir).sort()) {
            // `scopes/` holds the isolated development extension state; a
            // stable-scope reset must not delete it.
            if (entry === 'scopes') continue;
            remove(path.join(dir, entry));
        }
    }
    return { dir, removed, dryRun };
}

/**
 * Reset one or many projects. When `recursive` is set every discovered project
 * (optionally filtered by `include`/`exclude`) is reset; otherwise only `root`.
 */
export function resetProjects(options: ResetProjectsOptions): ResetProjectsResult {
    const dryRun = options.dryRun ?? false;
    const targets = options.recursive
        ? selectProjects({
              root: options.root,
              ...(options.include ? { include: options.include } : {}),
              ...(options.exclude ? { exclude: options.exclude } : {}),
              ...(options.maxDepth !== undefined ? { maxDepth: options.maxDepth } : {}),
          })
        : [{ dir: options.root, rel: '.', hasConfig: Boolean(findConfigFile(options.root)) }];

    const results = targets.map(target => {
        const { removed, restored, skipped } = resetToolchain({
            cwd: target.dir,
            ...(options.generated !== undefined ? { generated: options.generated } : {}),
            ...(options.manifest !== undefined ? { manifest: options.manifest } : {}),
            ...(options.config !== undefined ? { config: options.config } : {}),
            ...(options.restore ? { restore: options.restore } : {}),
            dryRun,
        });
        return { dir: target.dir, rel: target.rel, removed, restored, skipped };
    });

    const global = options.global
        ? resetGlobalToolchain({
              ...(options.vscodeScope !== undefined ? { scope: options.vscodeScope } : {}),
              dryRun,
          })
        : undefined;

    return { results, dryRun, ...(global ? { global } : {}) };
}
