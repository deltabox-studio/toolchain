import fs from 'node:fs';
import path from 'node:path';

import type { ProjectManifest } from '../types/index.js';
import { readJson } from '../utils/fs.js';

export const MANIFEST = path.join('.dbx', 'toolchain', 'manifest.json');
const TIMESTAMPS = path.join('.dbx', 'toolchain', 'timestamps.json');

/** Read the tracked/generated file manifest for a project dir, if present. */
export function readManifest(dir: string): ProjectManifest {
    const manifestPath = path.join(dir, MANIFEST);
    const projectPath = path.join(dir, TIMESTAMPS);

    const doc = fs.existsSync(manifestPath)
        ? readJson<Record<string, unknown>, true>(manifestPath, { parse: true })
        : undefined;

    // The last-sync time lives in its own (gitignored) file; fall back to a
    // legacy inline `syncedAt` until the next sync migrates it.
    const timestamps = fs.existsSync(projectPath)
        ? readJson<{ syncedAt?: unknown }, true>(projectPath, { parse: true })
        : undefined;

    const syncedAt =
        typeof timestamps?.syncedAt === 'string'
            ? timestamps.syncedAt
            : typeof doc?.syncedAt === 'string'
              ? doc.syncedAt
              : undefined;

    const workflowConflicts =
        doc?.workflowConflicts &&
        typeof doc.workflowConflicts === 'object' &&
        !Array.isArray(doc.workflowConflicts)
            ? (doc.workflowConflicts as Record<string, string>)
            : undefined;

    const rawVersions =
        doc?.versions && typeof doc.versions === 'object' && !Array.isArray(doc.versions)
            ? (doc.versions as Record<string, unknown>)
            : undefined;
    const versions =
        rawVersions &&
        (typeof rawVersions.dbx === 'string' || typeof rawVersions.vscode === 'string')
            ? {
                  ...(typeof rawVersions.dbx === 'string' ? { dbx: rawVersions.dbx } : {}),
                  ...(typeof rawVersions.vscode === 'string' ? { vscode: rawVersions.vscode } : {}),
              }
            : undefined;

    return {
        // A hand-edited or older manifest may hold a non-array; never leak it
        // into the index (which iterates every entry as a path).
        files: Array.isArray(doc?.files)
            ? doc.files.filter((file): file is string => typeof file === 'string')
            : [],
        ...(syncedAt ? { syncedAt } : {}),
        ...(versions ? { versions } : {}),
        ...(workflowConflicts ? { workflowConflicts } : {}),
    };
}
