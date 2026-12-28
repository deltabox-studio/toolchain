/**
 * Env/CLI opt-in and `public`/`secret` visibility.
 *
 * A field is read from an env var only when its meta sets one of the env keys
 * (`envName`, `envAliases`, `envPath`), and it gets a CLI flag only when its
 * meta sets one of the CLI keys (`cli`, `cliFlag`, `cliFlagShort`). The object
 * form of `public`/`secret` then decides whether each target (`env`, `cli`,
 * `file`) shows up in the generated outputs.
 */

import type { ConfigVisibility, ConfigVisibilityTarget } from './types/meta.js';

/** The generated-output targets a field is hidden from. */
export type ConfigHidden = Partial<Record<ConfigVisibilityTarget, true>>;

const TARGETS: readonly ConfigVisibilityTarget[] = ['env', 'cli', 'file'];

interface VisibilityMeta {
    public?: unknown;
    secret?: unknown;
}

interface ExposureMeta {
    envName?: unknown;
    env?: unknown;
    envAliases?: unknown;
    envPath?: unknown;
    path?: unknown;
    cli?: unknown;
    cliFlag?: unknown;
    cliFlagShort?: unknown;
    envExpose?: unknown;
    cliExpose?: unknown;
}

function targetsOf(value: unknown): Partial<Record<ConfigVisibilityTarget, boolean>> | undefined {
    return value !== null && typeof value === 'object' && !Array.isArray(value)
        ? (value as Partial<Record<ConfigVisibilityTarget, boolean>>)
        : undefined;
}

/**
 * Whether one target is hidden by a node's own `public`/`secret` object:
 * `true` hides, `false` shows, `undefined` defers to the ancestors. A hiding
 * setting wins over a showing one on the same node.
 */
function ownHidden(
    meta: VisibilityMeta | undefined,
    target: ConfigVisibilityTarget
): boolean | undefined {
    const secret = targetsOf(meta?.secret)?.[target];
    const visible = targetsOf(meta?.public)?.[target];
    if (secret === true || visible === false) return true;
    if (secret === false || visible === true) return false;
    return undefined;
}

/**
 * Resolve the targets a node is hidden from: its own `public`/`secret` object
 * for each target, else the nearest ancestor's (`inherited`).
 */
export function hiddenOf(
    meta: VisibilityMeta | undefined,
    inherited: ConfigHidden = {}
): ConfigHidden {
    const hidden: ConfigHidden = {};
    for (const target of TARGETS) {
        if (ownHidden(meta, target) ?? inherited[target] === true) hidden[target] = true;
    }
    return hidden;
}

/** Whether a resolved {@link ConfigHidden} hides anything. */
export function hidesAny(hidden: ConfigHidden | undefined): hidden is ConfigHidden {
    return hidden !== undefined && TARGETS.some(target => hidden[target] === true);
}

/** Whether a node's own meta hides the config field (`file`) from generated outputs. */
export function isFileHidden(meta: VisibilityMeta | undefined): boolean {
    return ownHidden(meta, 'file') === true;
}

/** Whether `secret: true` (the boolean form) marks the value as redacted. */
export function isSecretValue(meta: VisibilityMeta | undefined): boolean {
    return meta?.secret === true;
}

/** Whether an env var is browser-safe: `public: true` or `public: { env: true }`. */
export function isPublicEnv(meta: VisibilityMeta | undefined): boolean {
    return meta?.public === true || targetsOf(meta?.public)?.env === true;
}

/**
 * Whether a field opts into env vars: its meta sets `envName`, `envAliases`
 * or `envPath` (or the deprecated `envExpose: true`), and not the deprecated
 * `envExpose: false`.
 */
export function hasEnvMeta(meta: ExposureMeta | undefined): boolean {
    if (meta?.envExpose === false) return false;
    return (
        meta?.envExpose === true ||
        Boolean(meta?.envName ?? meta?.env) ||
        (Array.isArray(meta?.envAliases) && meta.envAliases.length > 0) ||
        meta?.envPath !== undefined ||
        meta?.path !== undefined
    );
}

/**
 * Whether a node is pruned from the CLI with its subtree: `cli: false` (or
 * the deprecated `cliExpose: false`).
 */
export function isCliDisabled(meta: ExposureMeta | undefined): boolean {
    return meta?.cli === false || meta?.cliExpose === false;
}

/**
 * Whether a field opts into a CLI flag: its meta sets `cli` option metadata,
 * `cliFlag` or `cliFlagShort` (or the deprecated `cliExpose: true`), and it is
 * not {@link isCliDisabled}.
 */
export function hasCliMeta(meta: ExposureMeta | undefined): boolean {
    if (isCliDisabled(meta)) return false;
    return (
        meta?.cliExpose === true ||
        (typeof meta?.cli === 'object' && meta.cli !== null) ||
        Boolean(meta?.cliFlag) ||
        Boolean(meta?.cliFlagShort)
    );
}

/** Normalize a `public`/`secret` value for stored metadata (keeps the object form). */
export function visibilityValue(value: unknown): ConfigVisibility | undefined {
    if (typeof value === 'boolean') return value;
    const targets = targetsOf(value);
    if (!targets) return undefined;
    const out: Partial<Record<ConfigVisibilityTarget, boolean>> = {};
    for (const target of TARGETS) {
        if (typeof targets[target] === 'boolean') out[target] = targets[target];
    }
    return out;
}

type JsonNode = Record<string, unknown>;

function isJsonNode(value: unknown): value is JsonNode {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Drop every property hidden from generated outputs (`secret: { file: true }`
 * or `public: { file: false }`) from a JSON Schema document, in place. A
 * hidden object takes its whole subtree with it. `$ref` properties are
 * checked against the document's `$defs`.
 */
export function pruneFileHidden<T>(document: T): T {
    if (!isJsonNode(document)) return document;
    const defs = isJsonNode(document.$defs)
        ? document.$defs
        : isJsonNode(document.definitions)
          ? document.definitions
          : {};
    const hiddenNode = (node: unknown): boolean => {
        if (!isJsonNode(node)) return false;
        if (isFileHidden(node)) return true;
        const match =
            typeof node.$ref === 'string'
                ? /^#\/(?:\$defs|definitions)\/(.+)$/.exec(node.$ref)
                : null;
        const target = match ? defs[match[1]!] : undefined;
        return isFileHidden(isJsonNode(target) ? target : undefined);
    };
    const seen = new Set<unknown>();
    const visit = (node: unknown): void => {
        if (Array.isArray(node)) {
            for (const item of node) visit(item);
            return;
        }
        if (!isJsonNode(node) || seen.has(node)) return;
        seen.add(node);
        if (isJsonNode(node.properties)) {
            const properties = node.properties;
            const removed = Object.keys(properties).filter(key => hiddenNode(properties[key]));
            for (const key of removed) delete properties[key];
            if (removed.length > 0 && Array.isArray(node.required)) {
                node.required = node.required.filter(key => !removed.includes(key as string));
            }
        }
        for (const value of Object.values(node)) visit(value);
    };
    visit(document);
    return document;
}
