/** Helpers for writing managed config files without losing user edits. */

import fs from 'node:fs';
import path from 'node:path';

import { insertMissingJsonc, readJsoncFile } from '../fs/utils.js';
import type { SyncContext } from '../types/sync.js';
import { isPlainObject } from '../utils/object-utils.js';

type Json = Record<string, unknown>;
type ConfigContext = Pick<SyncContext, 'cwd' | 'manifest'>;

/** The manifest extra holding the last generated config per managed file. */
const SNAPSHOT_KEY = 'managedConfigSnapshots';

type ConfigDiff =
    | { type: 'set'; value: unknown }
    | { type: 'delete' }
    | { type: 'object'; changes: Record<string, ConfigDiff> };

function diffConfig(base: unknown, current: unknown): ConfigDiff | undefined {
    if (isPlainObject(base) && isPlainObject(current)) {
        const changes: Record<string, ConfigDiff> = {};
        const keys = new Set([...Object.keys(base), ...Object.keys(current)]);
        for (const key of keys) {
            if (!(key in current)) {
                changes[key] = { type: 'delete' };
                continue;
            }
            if (!(key in base)) {
                changes[key] = { type: 'set', value: current[key] };
                continue;
            }
            const child = diffConfig(base[key], current[key]);
            if (child) changes[key] = child;
        }
        return Object.keys(changes).length > 0 ? { type: 'object', changes } : undefined;
    }
    return JSON.stringify(base) === JSON.stringify(current)
        ? undefined
        : { type: 'set', value: current };
}

function applyConfigDiff(base: unknown, diff: ConfigDiff): unknown {
    if (diff.type === 'set') return diff.value;
    if (diff.type === 'delete') return undefined;
    const out: Json = isPlainObject(base) ? { ...base } : {};
    for (const [key, child] of Object.entries(diff.changes)) {
        if (child.type === 'delete') delete out[key];
        else out[key] = applyConfigDiff(out[key], child);
    }
    return out;
}

/**
 * Merge a generated config into an existing managed JSON/JSONC file.
 *
 * The previous generated snapshot is recorded in the manifest, so only the
 * user's actual edits are applied over the new generated config. Existing
 * comments/layout are preserved on the first adoption pass; later edits are
 * reserialized. Invalid/non-object files are left untouched.
 */
export function mergeManagedJsonConfig(
    ctx: ConfigContext,
    relative: string,
    generated: Json,
    indent = 4
): string {
    const file = path.resolve(ctx.cwd, relative);
    const snapshots = (ctx.manifest ? (ctx.manifest[SNAPSHOT_KEY] ??= {}) : {}) as Record<
        string,
        unknown
    >;
    const previous = snapshots[relative];
    const generatedText = `${JSON.stringify(generated, null, indent)}\n`;

    let content = generatedText;
    if (fs.existsSync(file)) {
        const original = fs.readFileSync(file, 'utf-8');
        const current = readJsoncFile<Json>(file);
        if (!current || typeof current !== 'object' || Array.isArray(current)) {
            content = original;
        } else if (isPlainObject(previous)) {
            const userEdits = diffConfig(previous, current);
            const merged = userEdits ? (applyConfigDiff(generated, userEdits) as Json) : generated;
            content = `${JSON.stringify(merged, null, indent)}\n`;
        } else {
            // First adoption: keep the user's values/comments, add generated keys.
            content =
                insertMissingJsonc(original, current, generated, { ignoreExisting: true }) ??
                original;
        }
    }

    snapshots[relative] = generated;
    if (ctx.manifest) ctx.manifest[SNAPSHOT_KEY] = snapshots;
    return content;
}

/** Keep an existing ignore/config text file as-is; create it from defaults otherwise. */
export function keepExistingTextFile(file: string, generated: string): string {
    return fs.existsSync(file) ? fs.readFileSync(file, 'utf-8') : generated;
}
