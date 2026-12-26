/**
 * The `dbx()` Vite/Vite+ plugin contract.
 *
 * The plugin can carry the whole toolchain config inline (`dbx({ toolchain })`),
 * so a Vite project does not need a `dbx.config.*` at all. The plugin marks
 * itself with a shared symbol and the config loader reads that marker back by
 * importing the `vite.config.*` module — no Vite APIs are required, and
 * functions/hooks in the config survive because the real module is evaluated.
 */

import type { DbxPluginDescriptor } from '../types/plugin.js';

/** The Vite plugin name `dbx()` registers. */
export const DBX_PLUGIN_NAME = 'deltabox-toolchain';

/**
 * The marker property on a `dbx()` plugin. `Symbol.for` keeps the identity even
 * when the plugin and the loader are loaded from different module graphs.
 */
export const DBX_PLUGIN_SYMBOL = Symbol.for('@deltabox/toolchain/vite-plugin');

/** A structural view of a plugin that may be a `dbx()` instance. */
interface DbxPluginLike {
    name?: string;
    [DBX_PLUGIN_SYMBOL]?: DbxPluginDescriptor;
}

/** Whether `value` is a `dbx()` plugin instance. */
export function isDbxPlugin(value: unknown): value is DbxPluginLike {
    return (
        Boolean(value) &&
        typeof value === 'object' &&
        DBX_PLUGIN_SYMBOL in (value as Record<symbol, unknown>)
    );
}

/** The descriptor a `dbx()` plugin carries, if any. */
export function dbxPluginDescriptor(value: unknown): DbxPluginDescriptor | undefined {
    return isDbxPlugin(value) ? value[DBX_PLUGIN_SYMBOL] : undefined;
}

/**
 * Every `dbx()` descriptor in a resolved Vite config (nested plugin arrays are
 * flattened, promises are ignored because the loader resolves the config first).
 */
export function collectDbxPluginDescriptors(config: unknown): DbxPluginDescriptor[] {
    const plugins =
        config && typeof config === 'object'
            ? (config as { plugins?: unknown }).plugins
            : undefined;
    const out: DbxPluginDescriptor[] = [];
    const visit = (value: unknown): void => {
        if (Array.isArray(value)) {
            for (const item of value) visit(item);
            return;
        }
        const descriptor = dbxPluginDescriptor(value);
        if (descriptor) out.push(descriptor);
    };
    visit(plugins);
    return out;
}

/**
 * The marker on a top-level `fmt` / `lint` value built by `viteFmt()` /
 * `viteLint()`. It carries the dbx section the value was resolved from, so the
 * config loader can read the section back into the toolchain config. The
 * property is non-enumerable, so Vite+ and JSON never see it.
 */
export const DBX_TOOLING_SYMBOL = Symbol.for('@deltabox/toolchain/vite-tooling');

/** Which top-level Vite+ field a marked value belongs to. */
export type DbxToolingKind = 'fmt' | 'lint';

/** The dbx section a `viteFmt()` / `viteLint()` value was resolved from. */
export interface DbxToolingMarker {
    kind: DbxToolingKind;
    section: unknown;
}

/** Mark `value` as resolved by `viteFmt()` / `viteLint()` from `section`. */
export function markDbxTooling<T extends object>(
    value: T,
    kind: DbxToolingKind,
    section: unknown
): T {
    Object.defineProperty(value, DBX_TOOLING_SYMBOL, {
        value: { kind, section } satisfies DbxToolingMarker,
        enumerable: false,
    });
    return value;
}

/** The marker on a `viteFmt()` / `viteLint()` value, if any. */
export function dbxToolingSection(value: unknown): DbxToolingMarker | undefined {
    if (!value || typeof value !== 'object') return undefined;
    const marker = (value as Record<symbol, unknown>)[DBX_TOOLING_SYMBOL];
    return marker && typeof marker === 'object' ? (marker as DbxToolingMarker) : undefined;
}

/**
 * The dbx `fmt` / `lint` sections declared at the top level of a Vite config
 * through `viteFmt()` / `viteLint()`.
 */
export function collectDbxToolingSections(config: unknown): {
    fmt?: unknown;
    lint?: unknown;
} {
    if (!config || typeof config !== 'object') return {};
    const out: { fmt?: unknown; lint?: unknown } = {};
    for (const key of ['fmt', 'lint'] as const) {
        const marker = dbxToolingSection((config as Record<string, unknown>)[key]);
        if (marker?.kind === key) out[key] = marker.section;
    }
    return out;
}
