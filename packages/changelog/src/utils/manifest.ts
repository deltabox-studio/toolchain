import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';

import { logger, readJson, toJson } from '@deltabox/toolchain/shared/node';

import { discoverWorkspaceDirs, repoRoot } from './repo.js';

/** The manifest that records the toolchain versions a project expects. */
const MANIFEST_FILE = '.dbx/toolchain/manifest.json';

/** The package whose version is recorded as `dbx`. */
const DBX_PACKAGE = '@deltabox/toolchain';

/** The stable VS Code extension package whose version is recorded as `vscode`. */
const VSCODE_PACKAGE = 'toolchain-vscode';

interface PackageIdentity {
    name?: unknown;
    version?: unknown;
}

type ManifestVersions = Record<string, unknown>;

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Keep every committed `.dbx/toolchain/manifest.json` `versions` field in step
 * with the toolchain's own package versions after a changelog bump.
 *
 * `dbx sync` writes the same pair from the running CLI. A changelog run bumps
 * the root package (`@deltabox/toolchain`) and the stable VS Code extension
 * (`toolchain-vscode`) without running sync, so the version commit must update
 * the manifests as well. Consumer repositories do not own either package, so
 * the function is a no-op there.
 */
export function syncManifestVersions(root = repoRoot()): void {
    const versions: Record<string, string> = {};
    const dirs = discoverWorkspaceDirs(root);
    for (const dir of dirs) {
        const pkg = readJson<PackageIdentity>(resolve(dir, 'package.json'));
        if (!pkg || typeof pkg.name !== 'string' || typeof pkg.version !== 'string') continue;
        if (pkg.name === DBX_PACKAGE) versions.dbx = pkg.version;
        else if (pkg.name === VSCODE_PACKAGE) versions.vscode = pkg.version;
    }
    if (Object.keys(versions).length === 0) return;

    for (const dir of dirs) {
        const file = resolve(dir, MANIFEST_FILE);
        if (!existsSync(file)) continue;
        let manifest: Record<string, unknown>;
        try {
            const parsed = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, '')) as unknown;
            if (!isRecord(parsed)) continue;
            manifest = parsed;
        } catch {
            continue;
        }

        const previous = isRecord(manifest.versions) ? (manifest.versions as ManifestVersions) : {};
        const next: ManifestVersions = { ...previous, ...versions };
        if (!Object.entries(versions).some(([key, version]) => previous[key] !== version)) {
            continue;
        }
        manifest.versions = next;
        writeFileSync(file, toJson(manifest), 'utf8');
        const label = relative(root, file).replace(/\\/g, '/');
        for (const [key, version] of Object.entries(versions)) {
            if (previous[key] === version) continue;
            logger.info(`  ${label}: ${key} ${String(previous[key] ?? '(none)')} -> ${version}`);
        }
    }
}
