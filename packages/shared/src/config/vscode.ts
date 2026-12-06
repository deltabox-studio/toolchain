/**
 * VS Code extension setting scopes.
 *
 * The stable extension contributes `deltabox.*` settings; a development build
 * uses the same manifest with a different scope (`deltabox.dev.*`). CLI
 * commands invoked by the extension receive the scope via
 * {@link VSCODE_SCOPE_ENV}, so they can read/write the same settings the
 * running extension contributes. Standalone CLI runs fall back to the stable
 * scope.
 */

/** The environment variable carrying the running extension's setting scope. */
export const VSCODE_SCOPE_ENV = 'DBX_VSCODE_SCOPE';

/** The stable extension's setting scope. */
export const DEFAULT_VSCODE_SCOPE = 'deltabox';

/** Resolve an explicit scope, then the extension env, then the stable scope. */
export function resolveVscodeScope(scope?: string): string {
    return scope ?? process.env[VSCODE_SCOPE_ENV] ?? DEFAULT_VSCODE_SCOPE;
}

/** A toolchain setting key (`<scope>.toolchain.<key>`). */
export function vscodeToolchainSetting(scope: string | undefined, key: string): string {
    return `${resolveVscodeScope(scope)}.toolchain.${key}`;
}

/** An extension-level setting key (`<scope>.<key>`). */
export function vscodeExtensionSetting(scope: string | undefined, key: string): string {
    return `${resolveVscodeScope(scope)}.${key}`;
}
