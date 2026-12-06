import os from 'node:os';
import path from 'node:path';

import { DEFAULT_VSCODE_SCOPE, resolveVscodeScope } from '../config/vscode.js';

/**
 * User-level toolchain state paths.
 *
 * The stable CLI/extension owns `~/.dbx/toolchain`. A development extension
 * (or any other VS Code setting scope) gets its own isolated subtree under
 * `~/.dbx/toolchain/scopes/<scope>`, so the two never share the CLI config,
 * registries or templates.
 */

/** The root user-level toolchain state directory (`~/.dbx/toolchain`). */
export function globalToolchainRoot(): string {
    return path.join(os.homedir(), '.dbx', 'toolchain');
}

/** Normalize a scope into a safe single path segment. */
export function globalScopeSegment(scope: string): string {
    const segment = scope
        .toLowerCase()
        .replace(/[^a-z0-9._-]+/g, '-')
        .replace(/\.{2,}/g, '-')
        .replace(/-{2,}/g, '-')
        .replace(/^[.-]+/, '')
        .replace(/[.-]+$/, '');
    return segment || 'scope';
}

/** Whether a scope uses the shared stable directory. */
export function isDefaultGlobalScope(scope?: string): boolean {
    return resolveVscodeScope(scope) === DEFAULT_VSCODE_SCOPE;
}

/**
 * The user-level state directory for a setting scope.
 *
 * The stable scope keeps the historical `~/.dbx/toolchain` path; every other
 * scope (eg. the dev extension's `deltabox.dev`) gets an isolated directory.
 */
export function globalToolchainDir(scope?: string): string {
    const root = globalToolchainRoot();
    const resolved = resolveVscodeScope(scope);
    if (resolved === DEFAULT_VSCODE_SCOPE) return root;
    return path.join(root, 'scopes', globalScopeSegment(resolved));
}

/** `<globalToolchainDir>/cli/config.json`. */
export function globalCliConfigFilePath(scope?: string): string {
    return path.join(globalToolchainDir(scope), 'cli', 'config.json');
}

/** `<globalToolchainDir>/.registry`. */
export function globalRegistryDir(scope?: string): string {
    return path.join(globalToolchainDir(scope), '.registry');
}
