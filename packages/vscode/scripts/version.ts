/**
 * Version helpers for the VS Code extension packages.
 *
 * The Marketplace mapping lives in `src/versions.ts` so the extension can use
 * it at runtime when comparing the installed extension version.
 */
import { marketplaceVersion } from '../src/versions.js';

export { marketplaceVersion };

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
