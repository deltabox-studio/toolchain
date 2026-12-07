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

/** The active extension/bundled-CLI versions, exposed for the Home footer. */
export interface ExtensionToolchainVersions {
    extension: string;
    dbx: string;
}

/** The extension's own version and the CLI it ships. */
export function extensionToolchainVersions(): ExtensionToolchainVersions {
    return { extension: EXTENSION_VERSION, dbx: BUNDLED_DBX_VERSION };
}
