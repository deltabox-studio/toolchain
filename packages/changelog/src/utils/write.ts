import { existsSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { type ChangelogBreakingSetting } from '@deltabox/toolchain/shared/changelog';
import { logger } from '@deltabox/toolchain/shared/node';
import type { ChangelogConfig } from '@deltabox/toolchain/shared/types';

import type {
    ChangelogGroupsSetting,
    ChangelogProviderSetting,
    CommitFormatOptions,
    CommitRecord,
} from '../types/index.js';
import { applyDetailsToEntry, resolveDetails } from './details.js';
import type { CommitFilters } from './filters.js';
import { formatChangelogFile } from './format.js';
import { readCommits, repoSlug } from './git.js';
import { relatedWorkspacePaths } from './graph.js';
import { packageChangesForCurrent } from './packages.js';
import { assertKnownProvider } from './provider.js';
import { formatExistingChangelogs, parseExistingChangelog } from './reformat.js';
import {
    changelogFiles,
    discoverWorkspaceDirs,
    isCommitReleased,
    readReleasedHashes,
    repoRoot,
} from './repo.js';
import { buildSummary } from './summary.js';
import { prependChangelogEntry, renderChangelogEntry } from './version.js';

/** Per-target option resolvers for workspace changelog entries. */
export interface ChangelogTargetResolvers {
    intro?: (dir: string) => string | undefined;
    outro?: (dir: string) => string | undefined;
    commit?: (dir: string) => CommitFormatOptions | undefined;
    provider?: (dir: string) => ChangelogProviderSetting | undefined;
    /** Release body wrapping (Release Notes details). */
    release?: boolean;
}

function applyProvider(
    provider: ChangelogProviderSetting | undefined,
    cwd: string,
    changelog: ChangelogConfig | undefined,
    records: CommitRecord[],
    summary: string
): string {
    assertKnownProvider(provider);
    if (!provider || provider === 'default' || provider === 'changesets') return summary;
    if (typeof provider === 'object' && typeof provider.run === 'function') {
        const custom = provider.run({ cwd, changelog, records });
        return typeof custom === 'string' ? custom : summary;
    }
    if (typeof provider === 'function') {
        const custom = provider({ cwd, changelog, records });
        return typeof custom === 'string' ? custom : summary;
    }
    return summary;
}

/**
 * Keep an invisible commit list in the entry when the visible bullet has no
 * hash (`commitSha: false` or a custom formatter). Idempotency then does not
 * depend on how the entry was rendered.
 */
function ensureCommitMarker(entry: string, records: CommitRecord[]): string {
    const hashes = [...new Set(records.map(record => record.hash).filter(Boolean))];
    if (hashes.length === 0 || /<!--\s*dbx-commits:/i.test(entry)) return entry;
    const missing = hashes.filter(hash => !entry.includes(hash.slice(0, 7)));
    if (missing.length === 0) return entry;
    const marker = `<!-- dbx-commits: ${missing.join(' ')} -->`;
    const lineEnd = entry.indexOf('\n');
    if (lineEnd === -1) return `${entry}\n\n${marker}`;
    return `${entry.slice(0, lineEnd)}\n\n${marker}${entry.slice(lineEnd)}`;
}

interface ChangelogSnapshot {
    path: string;
    /** A directory is an obstruction, never restored/deleted by a rollback. */
    directory: boolean;
    existed: boolean;
    content?: string;
}

/** Snapshot the changelog files a run may write so a failure can be rolled back. */
function snapshotChangelogs(files: Iterable<string>): ChangelogSnapshot[] {
    const snapshots: ChangelogSnapshot[] = [];
    for (const file of new Set(files)) {
        if (!existsSync(file)) {
            snapshots.push({ path: file, directory: false, existed: false });
            continue;
        }
        if (!statSync(file).isFile()) {
            snapshots.push({ path: file, directory: true, existed: true });
            continue;
        }
        snapshots.push({
            path: file,
            directory: false,
            existed: true,
            content: readFileSync(file, 'utf8'),
        });
    }
    return snapshots;
}

/** Restore the pre-run changelogs after a failed write. */
function restoreChangelogs(snapshots: ChangelogSnapshot[]): void {
    for (const snapshot of snapshots) {
        if (snapshot.directory) continue;
        if (snapshot.existed) {
            writeFileSync(snapshot.path, snapshot.content ?? '', 'utf8');
            continue;
        }
        if (existsSync(snapshot.path) && statSync(snapshot.path).isFile()) {
            unlinkSync(snapshot.path);
        }
    }
}

/** Prepend the new entry to the root + workspace changelogs and normalize links. */
export function writeChangelogs(
    version: string,
    range: string,
    records: CommitRecord[],
    summary: string,
    reformatAll: boolean,
    packageChanges = false,
    workspaceEntries?: Map<string, string>,
    commitlint = true,
    groups?: ChangelogGroupsSetting,
    breaking?: ChangelogBreakingSetting,
    resolvers: ChangelogTargetResolvers = {},
    changelog?: ChangelogConfig
): void {
    const root = repoRoot();
    const repo = repoSlug();
    const rootChangelog = resolve(root, 'CHANGELOG.md');

    // The package-changes footer compares the working tree against the newest
    // released version already in the changelog (skipped when unchanged).
    let footer = '';
    if (packageChanges && existsSync(rootChangelog)) {
        const previous = parseExistingChangelog(readFileSync(rootChangelog, 'utf8'))[0];
        if (previous) footer = packageChangesForCurrent(previous.version);
    }

    // Each versioned workspace gets its own changelog, listing only its related
    // commits: those touching the workspace dir **or any workspace it depends
    // on** (resolved from the project graph). The file is created when missing.
    const entries =
        workspaceEntries ??
        new Map<string, string>(
            discoverWorkspaceDirs()
                .filter(dir => resolve(dir) !== resolve(root))
                .map(dir => [dir, version] as [string, string])
        );
    // A failed write (eg. a workspace changelog path blocked by a directory)
    // must not leave the root/earlier entries behind: the retry filters those
    // commits as released and would never repair the missing workspace. Snapshot
    // every file a run can touch and restore it on failure.
    const snapshots = snapshotChangelogs([
        rootChangelog,
        ...[...entries.keys()].map(dir => resolve(dir, 'CHANGELOG.md')),
        ...discoverWorkspaceDirs().map(dir => resolve(dir, 'CHANGELOG.md')),
        ...changelogFiles(),
    ]);
    try {
        if (reformatAll) {
            // Rewrite every changelog cohesively (root + workspaces), then prepend
            // the new entries below.
            formatExistingChangelogs(
                false,
                packageChanges,
                groups,
                breaking,
                resolvers.commit?.(root)?.details,
                resolvers.release === true
            );
        }

        // The root changelog lists every pushed commit.
        const rootDetails = resolveDetails(
            resolvers.commit?.(root)?.details,
            resolvers.release === true
        );
        const entry = renderChangelogEntry(
            version,
            summary,
            new Date(),
            true,
            footer,
            resolvers.intro?.(root) ?? '',
            resolvers.outro?.(root) ?? '',
            resolvers.commit?.(root)?.details,
            resolvers.release === true
        );
        const rendered =
            rootDetails.lifecycle === 'after' ? applyDetailsToEntry(entry, rootDetails) : entry;
        prependChangelogEntry(rootChangelog, ensureCommitMarker(rendered, records));
        logger.info(`  updated ${rootChangelog}`);

        for (const [dir, workspaceVersion] of entries) {
            const file = resolve(dir, 'CHANGELOG.md');
            const released = readReleasedHashes(file);
            const filtered = readCommits(range, relatedWorkspacePaths(dir, root), root).filter(
                record => !isCommitReleased(record.hash, released)
            );
            if (filtered.length === 0) {
                logger.info(`  skipped ${file} (no related commits)`);
                continue;
            }
            const created = !existsSync(file);
            const filters = (changelog as { filters?: CommitFilters } | undefined)?.filters;
            const wsSummary = buildSummary(filtered, {
                commitlint,
                range,
                ...(groups ? { groups } : {}),
                ...(filters ? { filters } : {}),
                ...(breaking !== undefined ? { breaking } : {}),
                ...(resolvers.commit?.(dir) ? { commit: resolvers.commit?.(dir) } : {}),
                release: resolvers.release === true,
            });
            const wsBody = applyProvider(
                resolvers.provider?.(dir),
                root,
                changelog,
                filtered,
                wsSummary
            );
            const wsDetails = resolveDetails(
                resolvers.commit?.(dir)?.details,
                resolvers.release === true
            );
            const wsEntry = renderChangelogEntry(
                workspaceVersion,
                wsBody,
                new Date(),
                true,
                '',
                resolvers.intro?.(dir) ?? '',
                resolvers.outro?.(dir) ?? '',
                resolvers.commit?.(dir)?.details,
                resolvers.release === true
            );
            const wsRendered =
                wsDetails.lifecycle === 'after' ? applyDetailsToEntry(wsEntry, wsDetails) : wsEntry;
            prependChangelogEntry(file, ensureCommitMarker(wsRendered, filtered));
            logger.info(`  ${created ? 'created' : 'updated'} ${file}`);
        }
        // Normalize every changelog (all versions, including old entries).
        const dirs = new Set<string>([...discoverWorkspaceDirs(), ...entries.keys()]);
        for (const dir of dirs) {
            const file = resolve(dir, 'CHANGELOG.md');
            if (existsSync(file)) formatChangelogFile(file, repo);
        }
    } catch (error) {
        restoreChangelogs(snapshots);
        throw error;
    }
}
