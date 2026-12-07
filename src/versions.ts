import rootPkg from '../package.json' with { type: 'json' };
import vscodePkg from '../packages/vscode/package.json' with { type: 'json' };

/** The CLI and VS Code extension versions shipped from this repository. */
export interface ToolchainVersions {
    /** The `@deltabox/toolchain` / `dbx` version. */
    dbx: string;
    /** The matching deltabox toolchain VS Code extension version. */
    vscode: string;
}

/**
 * The versions a project should record in `.dbx/toolchain/manifest.json`.
 *
 * `dbx` and its VS Code extension are versioned independently (the extension
 * can lag the CLI, as during a beta cycle), and a workspace may pin a different
 * CLI version. Persisting both lets the extension check the pair it actually
 * talks to instead of assuming the versions are equal.
 */
export function toolchainVersions(): ToolchainVersions {
    return { dbx: String(rootPkg.version), vscode: String(vscodePkg.version) };
}
