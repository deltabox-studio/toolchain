import fs from 'node:fs';
import path from 'node:path';

import {
    regenerateEnabled,
    sectionConfig,
    sectionEnabled,
} from '@deltabox/toolchain/shared/config';
import { readJsonFile } from '@deltabox/toolchain/shared/node';
import { type ManagedFile, type SyncTask } from '@deltabox/toolchain/shared/types';
import { toYaml, type YamlValue } from '@deltabox/toolchain/shared/utils';

/**
 * The catalogs feature: a package catalog (`package -> version range`) written
 * into whichever file the package manager reads it from — `.yarnrc.yml` (Yarn),
 * `pnpm-workspace.yaml` (pnpm), or the root `package.json` `workspaces.catalog`
 * (Bun). npm has no catalog support.
 */

/**
 * A marker line placed at the top of a catalog file so the sync task knows the
 * toolchain owns it (and refuses to overwrite a hand-written one).
 */
export const CATALOG_MARKER = '# Managed by @deltabox/toolchain (catalogs).';

/** Package managers that support catalogs. */
export const CATALOG_PACKAGE_MANAGERS = ['yarn', 'pnpm', 'bun'] as const;

/** Whether a package manager supports catalogs (defaults to Yarn). */
export function supportsCatalogs(packageManager: string | undefined): boolean {
    const pm = packageManager ?? 'yarn';
    return (CATALOG_PACKAGE_MANAGERS as readonly string[]).includes(pm);
}

/** The package names in a YAML file's default `catalog:` block. */
function defaultCatalogKeys(content: string): string[] {
    const keys: string[] = [];
    let inCatalog = false;
    for (const line of content.split(/\r?\n/)) {
        if (/^catalog:\s*(?:#.*)?$/.test(line)) {
            inCatalog = true;
            continue;
        }
        if (!inCatalog) continue;
        // The catalog block ends at the next non-indented key.
        if (/^\S/.test(line)) break;
        const match = line.match(/^\s+"?([^":\s][^":]*)"?:\s*/);
        if (match?.[1]) keys.push(match[1]);
    }
    return keys;
}

/**
 * Whether a directory already declares a default catalog its workspaces can
 * reference with `catalog:`. Bun keeps it in `package.json`; Yarn/pnpm in their
 * catalog file. When `required` is given, every package must be present (so a
 * partial catalog never produces dangling `catalog:` references).
 */
export function hasCatalog(
    root: string,
    packageManager: string | undefined,
    required: string[] = []
): boolean {
    const pm = packageManager ?? 'yarn';
    if (!supportsCatalogs(pm)) return false;
    const covers = (keys: string[]): boolean =>
        required.length === 0 ? keys.length > 0 : required.every(name => keys.includes(name));

    if (pm === 'bun') {
        const pkg = readJsonFile<{ workspaces?: { catalog?: Record<string, string> } }>(
            path.join(root, 'package.json')
        );
        if (!pkg) return false;
        return covers(Object.keys(pkg.workspaces?.catalog ?? {}));
    }

    const file = catalogFileFor(pm);
    if (!file) return false;
    try {
        const content = fs.readFileSync(path.join(root, file), 'utf-8').replace(/^\uFEFF/, '');
        return covers(defaultCatalogKeys(content));
    } catch {
        return false;
    }
}

/** A resolved catalog: a default map and/or named catalogs. */
export interface Catalog {
    /** The default catalog (`package -> version range`). */
    packages?: Record<string, string>;
    /** Named catalogs (Yarn `catalogs:`, pnpm `catalogs:`): name -> packages. */
    named?: Record<string, Record<string, string>>;
}

/** The file a package manager reads its catalog(s) from (undefined: none). */
export function catalogFileFor(packageManager: string | undefined): string | undefined {
    switch (packageManager ?? 'yarn') {
        case 'yarn':
            return '.yarnrc.yml';
        case 'pnpm':
            return 'pnpm-workspace.yaml';
        default:
            return undefined;
    }
}

function withMarker(yaml: string): string {
    return `${CATALOG_MARKER}\n${yaml}`;
}

/** Render a `.yarnrc.yml` (node-modules linker + the catalog(s)). */
export function renderYarnrc(catalog: Catalog): string {
    const doc: Record<string, YamlValue> = { nodeLinker: 'node-modules' };
    if (catalog.packages && Object.keys(catalog.packages).length > 0) {
        doc.catalog = catalog.packages;
    }
    if (catalog.named && Object.keys(catalog.named).length > 0) doc.catalogs = catalog.named;
    return withMarker(toYaml(doc));
}

/** Render a `pnpm-workspace.yaml` (optional `packages` globs + the catalog(s)). */
export function renderPnpmWorkspace(catalog: Catalog, packages?: string[]): string {
    const doc: Record<string, YamlValue> = {};
    if (packages && packages.length > 0) doc.packages = packages;
    if (catalog.packages && Object.keys(catalog.packages).length > 0) {
        doc.catalog = catalog.packages;
    }
    if (catalog.named && Object.keys(catalog.named).length > 0) doc.catalogs = catalog.named;
    return withMarker(toYaml(doc));
}

/**
 * The `catalogs` sync task: writes the catalog(s) into the package manager's
 * file. Yarn and pnpm write a dedicated file (`.yarnrc.yml` /
 * `pnpm-workspace.yaml`); Bun's catalog lives in `package.json` (handled by the
 * `project` task / scaffolding) and npm has no catalog support, so both warn.
 * A catalog file is only written when it is absent or already toolchain-managed
 * (it carries {@link CATALOG_MARKER}); a hand-written file is never clobbered.
 */
export function catalogsSyncTask(): SyncTask {
    return {
        name: 'catalogs',
        // Catalogs are read from the package-manager root, never a workspace.
        projectTypes: ['monorepo-root', 'project'],
        // Never delete a catalog file, even when the task stops producing it
        // (eg. the user replaced the managed file with their own): the catalog
        // files are read by the package manager and may hold hand-written keys.
        keep: ['.yarnrc.yml', 'pnpm-workspace.yaml'],
        enabled: config => sectionEnabled(config.catalogs),
        regenerate: config => regenerateEnabled(config.catalogs),
        run: ctx => {
            const config = sectionConfig(ctx.config.catalogs) ?? {};
            // Use the resolved token so a package.json-only project manager
            // (`packageManager: "pnpm@..."`) is honoured without a `project` section.
            const packageManager = String(ctx.tokens.packageManager ?? 'yarn');
            const catalog: Catalog = {
                ...(config.packages ? { packages: config.packages } : {}),
                ...(config.named ? { named: config.named } : {}),
            };
            if (Object.keys(catalog.packages ?? {}).length === 0 && !catalog.named) {
                return [];
            }
            if (!supportsCatalogs(packageManager)) {
                ctx.warn(`catalogs: ${packageManager} has no catalog support; nothing written.`);
                return [];
            }
            if (packageManager === 'bun') {
                ctx.warn(
                    'catalogs: Bun catalogs live in package.json; declare them there (or use yarn/pnpm).'
                );
                return [];
            }
            const file = catalogFileFor(packageManager);
            if (!file) return [];

            const abs = path.resolve(ctx.cwd, file);
            if (fs.existsSync(abs)) {
                const current = fs.readFileSync(abs, 'utf-8');
                if (!current.includes(CATALOG_MARKER)) {
                    ctx.warn(
                        `catalogs: ${file} exists and is not toolchain-managed; leaving it untouched.`
                    );
                    return [];
                }
            }
            const content =
                packageManager === 'pnpm'
                    ? renderPnpmWorkspace(
                          catalog,
                          ctx.projectType === 'monorepo-root' ? ['packages/*'] : undefined
                      )
                    : renderYarnrc(catalog);
            const files: ManagedFile[] = [{ path: file, content }];
            return files;
        },
    };
}
