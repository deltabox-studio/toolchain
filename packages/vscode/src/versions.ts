import rootPkg from '../../../package.json' with { type: 'json' };
import pkg from '../package.json' with { type: 'json' };

/**
 * The installed VS Code extension version.
 *
 * The extension is versioned separately from the CLI: this repo can be on
 * `3.0.0-beta.22` while the extension manifest is `3.0.0-beta.11`.
 */
export const EXTENSION_VERSION = String(pkg.version);

/**
 * The version of the `dbx` CLI bundled into the VSIX. The bundle is built from
 * the repository root, so it carries the root package version (which is not
 * necessarily the extension package version).
 */
export const BUNDLED_DBX_VERSION = String(rootPkg.version);

/**
 * The Marketplace version for an extension package version.
 *
 * Stable releases use the package version directly. Pre-releases are mapped to
 * a numeric patch because the Marketplace rejects semver pre-release tags:
 *
 *   X.Y.Z-beta.N  ->  X.Y.(Z * 1000 + N + 1)
 *   X.Y.Z         ->  X.Y.Z
 */
const LEGACY_STABLE_MARKETPLACE: Record<string, string> = {
    // `3.0.0` was published as `3.0.20` before the manifests were aligned with
    // the Marketplace version. Keep recognising it for already-installed
    // extensions; it does not affect publishing.
    '3.0.0': '3.0.20',
};

export function marketplaceVersion(version: string): string {
    const match = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(version);
    if (!match) {
        throw new Error(
            `Unsupported extension version "${version}" (expected major.minor.patch[-tag]).`
        );
    }
    const [, major, minor, patch, prerelease] = match;
    if (!prerelease) return version;
    const counter = Number.parseInt(/(\d+)$/.exec(prerelease)?.[1] ?? '0', 10);
    return `${major}.${minor}.${Number(patch) * 1000 + counter + 1}`;
}

/**
 * Whether an installed extension version matches the version a workspace's
 * `dbx` expects, allowing for the Marketplace's version mapping. A bundled CLI
 * built from a mapped package already reports the mapped version, so direct
 * equality is checked first.
 */
export function extensionVersionMatches(expected: string, installed: string): boolean {
    if (expected === installed) return true;
    if (LEGACY_STABLE_MARKETPLACE[expected] === installed) return true;
    try {
        return marketplaceVersion(expected) === installed;
    } catch {
        return false;
    }
}

/** The active extension/bundled-CLI versions, exposed for the Home footer. */
export interface ExtensionToolchainVersions {
    extension: string;
    dbx: string;
}

/** The extension's own version and the CLI it ships. */
export function extensionToolchainVersions(): ExtensionToolchainVersions {
    return { extension: EXTENSION_VERSION, dbx: BUNDLED_DBX_VERSION };
}
