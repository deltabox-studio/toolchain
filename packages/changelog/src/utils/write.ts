import { existsSync, readFileSync } from 'node:fs';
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
import { formatChangelogFile } from './format.js';
import { readCommits, repoSlug } from './git.js';
import { relatedWorkspacePaths } from './graph.js';
import { packageChangesForCurrent } from './packages.js';
import { assertKnownProvider } from './provider.js';
import { formatExistingChangelogs, parseExistingChangelog } from './reformat.js';
import { discoverWorkspaceDirs, isCommitReleased, readReleasedHashes, repoRoot } from './repo.js';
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
    prependChangelogEntry(
        rootChangelog,
        rootDetails.lifecycle === 'after' ? applyDetailsToEntry(entry, rootDetails) : entry
    );
    logger.info(`  updated ${rootChangelog}`);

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
    for (const [dir, workspaceVersion] of entries) {
        const file = resolve(dir, 'CHANGELOG.md');
        const released = readReleasedHashes(file);
        const filtered = readCommits(range, relatedWorkspacePaths(dir, root)).filter(
            record => !isCommitReleased(record.hash, released)
        );
        if (filtered.length === 0) {
            logger.info(`  skipped ${file} (no related commits)`);
            continue;
        }
        const created = !existsSync(file);
        const wsSummary = buildSummary(filtered, {
            commitlint,
            range,
            ...(groups ? { groups } : {}),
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
        prependChangelogEntry(
            file,
            wsDetails.lifecycle === 'after' ? applyDetailsToEntry(wsEntry, wsDetails) : wsEntry
        );
        logger.info(`  ${created ? 'created' : 'updated'} ${file}`);
    }
    // Normalize every changelog (all versions, including old entries).
    const dirs = new Set<string>([...discoverWorkspaceDirs(), ...entries.keys()]);
    for (const dir of dirs) {
        const file = resolve(dir, 'CHANGELOG.md');
        if (existsSync(file)) formatChangelogFile(file, repo);
    }
}
