/** A CLI command a provider contributes (namespaced, eg. `vite dev`). */
export interface ToolchainProviderCommand {
    /** The namespaced `dbx` command name, eg. `vite dev`. */
    name: string;
    /** The wrapped subcommand on the provider binary, eg. `dev`. */
    subcommand: string;
    /** Human-readable description. */
    description: string;
    /** UI group (eg. `develop`, `build`, `deps`). */
    group?: string;
    /** Alternate names the binary accepts, eg. `i` for `install`. */
    aliases?: string[];
}

/** A curated action the VS Code extension can surface for a provider. */
export interface ToolchainProviderAction {
    /** Stable id, unique within the provider. */
    id: string;
    /** Menu label. */
    label: string;
    /** Longer description / tooltip. */
    description?: string;
    /** The `dbx` command to run (no args). */
    command: string;
    /** UI group. */
    group?: string;
}

/** A provider descriptor consumed by the CLI + the VS Code extension. */
export interface ToolchainProvider {
    /** Stable id, eg. `vite-plus`. */
    id: string;
    /** Display name, eg. `Vite+`. */
    name: string;
    /** One-line description. */
    description?: string;
    /** Project homepage. */
    homepage?: string;
    /** The external binary the provider wraps, eg. `vp`. */
    binary?: string;
    /**
     * Whether the provider is available for the current project (eg. Vite+ is
     * only available when `vite-plus` is installed/detected). Editors grey out
     * provider-dependent commands when `false`.
     */
    available?: boolean;
    /** The commands the provider contributes to the CLI. */
    commands: ToolchainProviderCommand[];
    /** Curated actions for the extension (defaults to one per command). */
    actions?: ToolchainProviderAction[];
}
