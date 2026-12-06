/**
 * Version helpers for the VS Code extension packages.
 *
 * VS Code Marketplace versions must be `major.minor.patch`: semver pre-release
 * tags are rejected and a deleted version can never be recreated. The mapping
 * keeps pre-releases monotonic while leaving room for the stable line:
 *
 *   X.Y.Z-beta.N  ->  X.Y.(Z * 1000 + N + 1)
 *   X.Y.Z         ->  X.(Y + 1).Z
 */
export function marketplaceVersion(version: string): string {
    const match = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(version);
    if (!match) {
        throw new Error(
            `Unsupported extension version "${version}" (expected major.minor.patch[-tag]).`
        );
    }
    const [, major, minor, patch, prerelease] = match;
    if (!prerelease) return `${major}.${Number(minor) + 1}.${patch}`;
    const counter = Number.parseInt(/(\d+)$/.exec(prerelease)?.[1] ?? '0', 10);
    return `${major}.${minor}.${Number(patch) * 1000 + counter + 1}`;
}

/** Strip a semver pre-release tag (`3.0.0-beta.11` -> `3.0.0`). */
export function stripPrerelease(version: string): string {
    const match = /^(\d+\.\d+\.\d+)(?:-[0-9A-Za-z.-]+)?$/.exec(version);
    if (!match) {
        throw new Error(
            `Unsupported extension version "${version}" (expected major.minor.patch[-tag]).`
        );
    }
    return match[1]!;
}

/** Resolve the temporary package version for a build/package/publish run. */
export function resolveExtensionVersion(
    version: string,
    options: { marketplace?: boolean; stripPrerelease?: boolean; version?: string } = {}
): string {
    if (options.version) return options.version;
    if (options.marketplace) return marketplaceVersion(version);
    if (options.stripPrerelease) return stripPrerelease(version);
    return version;
}
