#!/usr/bin/env node
/**
 * Compute the VS Code Marketplace version for the extension.
 *
 * The Marketplace only supports `major.minor.patch` versions: semver
 * pre-release tags (`3.0.0-beta.11`) are rejected, and deleted versions can
 * never be recreated. A pre-release therefore maps to a unique patch while a
 * stable release moves to the next minor, so releases stay above pre-releases:
 *
 *   X.Y.Z-beta.N  ->  X.Y.(Z * 1000 + N + 1)
 *   X.Y.Z         ->  X.(Y + 1).Z
 *
 * So `3.0.0-beta.11` publishes as `3.0.12`, the next beta as `3.0.13`, etc.,
 * and the deleted `3.0.0` is never reused. The base patch keeps later cycles
 * (eg. `3.0.1-beta.0` -> `3.0.1001`) from colliding with an earlier one.
 *
 * Usage:
 *   node scripts/vscode-marketplace-version.mjs           # print
 *   node scripts/vscode-marketplace-version.mjs --write   # update package.json
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** The Marketplace version for a package version (`3.0.0-beta.11` -> `3.0.12`). */
export function marketplaceVersion(version) {
    const match = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(version);
    if (!match) {
        throw new Error(
            `unsupported extension version "${version}" (expected major.minor.patch[-tag]).`
        );
    }
    const [, major, minor, patch, prerelease] = match;
    if (!prerelease) return `${major}.${Number(minor) + 1}.${patch}`;
    const counter = Number.parseInt(/(\d+)$/.exec(prerelease)?.[1] ?? '0', 10);
    return `${major}.${minor}.${Number(patch) * 1000 + counter + 1}`;
}

function main() {
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
    const packagePath = path.join(root, 'packages', 'vscode', 'package.json');
    const pkg = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
    const version = String(pkg.version ?? '');
    const marketplace = marketplaceVersion(version);

    if (process.argv.includes('--write') && pkg.version !== marketplace) {
        pkg.version = marketplace;
        fs.writeFileSync(packagePath, `${JSON.stringify(pkg, null, 4)}\n`);
        console.error(`[vscode-version] ${version} -> ${marketplace}`);
    }

    process.stdout.write(`${marketplace}\n`);
}

const currentFile = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === currentFile) main();
