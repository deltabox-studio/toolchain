import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { logger } from '@deltabox/toolchain/shared/node';

import type { BumpType } from '../types/index.js';
import {
    countCommitEntries,
    detailsEnabled,
    renderDetails,
    resolveDetails,
    type DetailsToggle,
} from './details.js';
import { discoverWorkspaceDirs, isCommitReleased, releasedHashesIn, repoRoot } from './repo.js';

/** `June 2026` for a date. */
export function monthYear(date: Date): string {
    return `${date.toLocaleString('en-US', { month: 'long' })} ${date.getFullYear()}`;
}

/** A full semver (optionally with a prerelease/build suffix). */
export const SEMVER_PATTERN = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;

/**
 * A version heading: `## 1.2.3`, `## [1.2.3]`, `## v1.2.3`,
 * `## [1.2.3](url)`, prereleases and `(Month Year)`/date suffixes. Shared with
 * the release-body reader so linked and `v`-prefixed headings are recognized.
 */
export const VERSION_HEADING =
    /^##\s+\[?v?(\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?)(?:\]\([^)]*\)|\])?\s*(?:\(([^)]*)\))?\s*(?:-\s+.*)?\s*$/;

/** A details-body version summary: `<summary><h2>1.2.3 (January 2026)</h2></summary>`. */
export const VERSION_SUMMARY =
    /^<summary><h2>\[?v?(\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?)(?:\]\([^)]*\)|\])?\s*(?:\(([^)]*)\))?\s*(?:-\s+.*)?<\/h2><\/summary>$/;

/** The configured prerelease identifier (eg. `beta`, `rc`), without a counter. */
const PRERELEASE_TAG = /^[0-9A-Za-z-]+$/;

/** Whether a semver carries a prerelease suffix (eg. `3.0.0-beta.2`). */
export function isPrereleaseVersion(version: string): boolean {
    return /^\d+\.\d+\.\d+-[0-9A-Za-z.-]+(?:\+[0-9A-Za-z.-]+)?$/.test(version.trim());
}

/** The stable core of a version (`3.0.0-beta.2` -> `3.0.0`). */
export function stableVersionOf(version: string): string {
    const match = /^(\d+\.\d+\.\d+)/.exec(version.trim());
    if (!match) throw new Error(`Cannot parse version "${version}"`);
    return match[1]!;
}

export interface BumpVersionOptions {
    /**
     * Whether the stable core of a prerelease `current` is already released.
     * `false` rolls the bump over to that core (`3.0.0-beta.315` -> `3.0.0`)
     * instead of bumping past it; omitted keeps the plain numeric bump.
     */
    stableExists?: boolean;
}

/**
 * Apply a semver bump. With a `prerelease` tag the result becomes a prerelease:
 * a stable version bumps its core and starts at `<tag>.0`; an existing
 * prerelease keeps its core and continues the counter for the same tag (switching
 * tags starts that tag at `.0`). The suffix is never appended twice.
 *
 * Without a prerelease tag, `stableExists: false` finishes an in-progress
 * prerelease cycle at its stable core (eg. `3.0.0-beta.315` -> `3.0.0`) rather
 * than bumping to the next patch/minor/major.
 */
export function bumpVersion(
    current: string,
    type: BumpType,
    prerelease?: string,
    options: BumpVersionOptions = {}
): string {
    const match = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?/.exec(current.trim());
    if (!match) throw new Error(`Cannot parse version "${current}"`);
    const major = Number(match[1]);
    const minor = Number(match[2]);
    const patch = Number(match[3]);
    const existing = match[4];
    const tag = prerelease?.trim();
    if (tag !== undefined && tag !== '' && !PRERELEASE_TAG.test(tag)) {
        throw new Error(
            `Invalid prerelease tag "${prerelease}" (use a single identifier like beta or rc).`
        );
    }

    if (tag) {
        if (existing !== undefined) {
            // Stay on the same core while a prerelease cycle is in progress.
            const sameTag = new RegExp(`^${tag}(?:\\.(\\d+))?$`).exec(existing);
            if (sameTag) {
                const counter = sameTag[1] ? Number(sameTag[1]) + 1 : 0;
                return `${major}.${minor}.${patch}-${tag}.${counter}`;
            }
            return `${major}.${minor}.${patch}-${tag}.0`;
        }
        const next = bumpedCore(major, minor, patch, type);
        return `${next}-${tag}.0`;
    }

    // The prerelease cycle already targets this core, so finish it instead of
    // skipping past it when that stable version has not been released yet.
    if (options.stableExists === false && existing !== undefined) {
        return `${major}.${minor}.${patch}`;
    }

    return bumpedCore(major, minor, patch, type);
}

/** Apply the numeric part of a semver bump. */
function bumpedCore(major: number, minor: number, patch: number, type: BumpType): string {
    if (type === 'major') return `${major + 1}.0.0`;
    if (type === 'minor') return `${major}.${minor + 1}.0`;
    return `${major}.${minor}.${patch + 1}`;
}

/** A numeric semver index. */
export type SemverIndex = 'major' | 'minor' | 'patch';

/**
 * Advance one numeric semver index and reset the lower ones. With a
 * `prerelease` tag the result starts that tag at `.0`.
 *
 * This is the index-constrained counterpart of {@link bumpVersion}: skipping a
 * major must not walk the patch, and skipping a minor must not walk the patch
 * either.
 */
export function bumpVersionIndex(current: string, index: SemverIndex, prerelease?: string): string {
    const match = /^(\d+)\.(\d+)\.(\d+)/.exec(current.trim());
    if (!match) throw new Error(`Cannot parse version "${current}"`);
    const major = Number(match[1]);
    const minor = Number(match[2]);
    const patch = Number(match[3]);
    const tag = prerelease?.trim();
    if (tag !== undefined && tag !== '' && !PRERELEASE_TAG.test(tag)) {
        throw new Error(
            `Invalid prerelease tag "${prerelease}" (use a single identifier like beta or rc).`
        );
    }
    const core =
        index === 'major'
            ? `${major + 1}.0.0`
            : index === 'minor'
              ? `${major}.${minor + 1}.0`
              : `${major}.${minor}.${patch + 1}`;
    return tag ? `${core}-${tag}.0` : core;
}

/**
 * Continue a prerelease cycle (`1.2.3-beta.4` -> `1.2.3-beta.5`), starting the
 * counter at `.0` when the prerelease has no numeric suffix.
 */
export function bumpPrerelease(current: string): string {
    const match = /^(\d+\.\d+\.\d+)-([0-9A-Za-z.-]+)/.exec(current.trim());
    if (!match) throw new Error(`Cannot parse prerelease version "${current}"`);
    const parts = match[2]!.split('.');
    const last = parts[parts.length - 1]!;
    if (/^\d+$/.test(last)) {
        parts[parts.length - 1] = String(Number(last) + 1);
    } else {
        parts.push('0');
    }
    return `${match[1]}-${parts.join('.')}`;
}

/** Render a `## <version> (Month Year)` heading + summary, optionally marked. */
export function renderChangelogEntry(
    version: string,
    summary: string,
    date?: Date,
    withMarkers = true,
    packageChanges = '',
    intro = '',
    outro = '',
    details?: unknown,
    release = false
): string {
    const suffix = date ? ` (${monthYear(date)})` : '';
    const d = resolveDetails(details, release);
    const entryCount = countCommitEntries(summary);
    const wrap = (
        value: string,
        toggle: DetailsToggle,
        fallback: string,
        count = entryCount
    ): string => {
        if (!value.trim()) return '';
        return detailsEnabled(toggle, count)
            ? renderDetails(toggle.title ?? fallback, value, toggle.expanded === true)
            : value.trim();
    };
    const introBlock = wrap(intro, d.intro, 'Intro');
    const body = [
        summary.trim(),
        wrap(packageChanges, d.footer, 'Footer', countCommitEntries(packageChanges)),
        wrap(outro, d.outro, 'Outro'),
    ]
        .filter(Boolean)
        .join('\n\n');
    // `lifecycle: 'before'` renders sections before the body (via `buildSummary`)
    // but still needs the body/release-body wrapper here.
    const bodyToggle = d.releaseNotes.enabled ? d.releaseNotes : d.body;
    const bodyBlock =
        d.lifecycle === 'before' && detailsEnabled(bodyToggle, entryCount)
            ? renderDetails(
                  bodyToggle.title ?? '**Release notes**',
                  body,
                  bodyToggle.expanded === true
              )
            : body;
    const introSection = introBlock ? `${introBlock}\n\n` : '';
    if (!withMarkers) {
        return `## ${version}${suffix}\n\n${introSection}${bodyBlock}`;
    }
    return `## ${version}${suffix}

${introSection}<!-- release:start -->

${bodyBlock}

<!-- release:end -->`;
}

/**
 * Insert the new entry directly after the `# Changelog` header, stripping the
 * `<!-- release:start/end -->` markers from every older entry first (only the
 * newest entry keeps them, for release tooling).
 */
export function insertNewEntry(existing: string, entry: string): string {
    // Keep a leading UTF-8 BOM out of the header detection and put it back on
    // the result, or a BOM'd file would get the new entry inserted before
    // `# Changelog` (the first line would not look like the header).
    const bom = existing.startsWith('\uFEFF') ? '\uFEFF' : '';
    const content = bom ? existing.slice(1) : existing;
    const stripped = content
        .split('\n')
        .filter(
            line =>
                !line.includes('<!-- release:start -->') && !line.includes('<!-- release:end -->')
        )
        .join('\n')
        .trimEnd();
    const normalized = stripped.replace(/\n{3,}/g, '\n\n');

    const version = /^##\s+(\S+)/m.exec(entry)?.[1];
    if (version) {
        const escaped = version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const heading = new RegExp(`^##\\s+${escaped}(?:\\s|$)`, 'm').exec(normalized);
        if (heading) {
            const newHashes = releasedHashesIn(entry);
            // A heading identical to the previous run means there is nothing to
            // do. If the existing body does not contain the new commits (eg. a
            // hand-written placeholder heading), replace the section instead of
            // silently dropping them while still bumping the version.
            const lineEnd = normalized.indexOf('\n', heading.index);
            const rest = normalized.slice(lineEnd === -1 ? normalized.length : lineEnd + 1);
            const nextHeading = /^##\s+/m.exec(rest);
            const end =
                nextHeading?.index === undefined
                    ? normalized.length
                    : (lineEnd === -1 ? normalized.length : lineEnd + 1) + nextHeading.index;
            const section = normalized.slice(heading.index, end);
            const released = releasedHashesIn(section);
            const containsAll =
                newHashes.size > 0 &&
                [...newHashes].every(hash => isCommitReleased(hash, released));
            if (containsAll || newHashes.size === 0) {
                return existing;
            }
            const before = normalized.slice(0, heading.index).trimEnd();
            const after = normalized.slice(end).replace(/^\n+/, '');
            const merged = [before, entry.trimEnd(), after].filter(Boolean).join('\n\n');
            return `${bom}${merged.trimEnd()}\n`;
        }
    }

    const lines = normalized.split('\n');
    const first = lines[0];
    let body: string;
    if (first !== undefined && first.startsWith('# ')) {
        body = [first, '', entry.trimEnd(), '', ...lines.slice(1)].join('\n');
    } else {
        body = `${entry.trimEnd()}\n\n${normalized}`;
    }
    return `${bom}${body.trimEnd()}\n`;
}

export function prependChangelogEntry(file: string, entry: string): void {
    const existing = existsSync(file) ? readFileSync(file, 'utf8') : '# Changelog\n';
    writeFileSync(file, insertNewEntry(existing, entry), 'utf8');
}

/** Rename the newest `## <current>` heading to `## <next>` in every changelog. */
export function retagChangelogs(current: string, next: string): void {
    const root = repoRoot();
    const files = [
        resolve(root, 'CHANGELOG.md'),
        ...discoverWorkspaceDirs().map(dir => resolve(dir, 'CHANGELOG.md')),
    ];
    for (const file of files) {
        if (!existsSync(file)) continue;
        const content = readFileSync(file, 'utf8');
        const updated = content
            .replace(`## ${current}`, `## ${next}`)
            .replace(`<h2>${current}`, `<h2>${next}`);
        if (updated !== content) {
            writeFileSync(file, updated, 'utf8');
            logger.info(`  retagged ${file}`);
        }
    }
}
