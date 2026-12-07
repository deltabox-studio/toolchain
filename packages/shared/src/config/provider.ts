/**
 * The provider model.
 *
 * A *provider* is an external toolchain that `@deltabox/toolchain` exposes through
 * its three surfaces: the `dbx` CLI, the programmatic API and the VS
 * Code extension. A provider wraps a binary (eg. Vite+'s `vp`) and contributes
 * namespaced CLI commands (`vite dev`, `vite build`, ...) plus the metadata the
 * extension needs to build menus and run everything through the CLI.
 *
 * Providers stay framework-agnostic: they never import a CLI/editor framework,
 * they just describe commands + actions. The root CLI and the extension consume
 * this description (the extension over `dbx providers --json`).
 */

import type { ToolchainProvider, ToolchainProviderAction } from '../types/provider.js';

/**
 * Derive the default actions (one per command) for a provider that does not
 * declare its own. This keeps a provider descriptor minimal while still giving
 * the extension something to render.
 */
export function providerActions(provider: ToolchainProvider): ToolchainProviderAction[] {
    if (provider.actions?.length) return provider.actions;
    return provider.commands.map(command => ({
        id: command.name.replace(/[:]/g, '-'),
        label: command.description,
        command: command.name,
        ...(command.group ? { group: command.group } : {}),
    }));
}
