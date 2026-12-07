import type { ToolchainConfigSections } from './config.js';

/** The config the plugin carries (the `vite` section is deliberately omitted). */
export type DbxPluginToolchain = Omit<ToolchainConfigSections, 'vite'>;

/** The data a `dbx()` plugin hands back to the CLI/loader. */
export interface DbxPluginDescriptor {
    /** The inline toolchain config (never contains a `vite` section). */
    toolchain: DbxPluginToolchain;
    /** The project root the plugin was configured for. */
    cwd?: string;
    /** Run `dbx sync` before dev/build. */
    sync?: boolean;
    /** Run `dbx sync --check` and fail when generated files are stale. */
    check?: boolean;
    /** Re-sync on watched changes. */
    watch?: boolean;
    /** Debounce (ms) for watch-triggered syncs. */
    debounce?: number;
}
