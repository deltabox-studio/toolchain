/**
 * Commit display filters (`changelog.filters`).
 *
 * Filters only shape the rendered changelog summary; the version bump is still
 * derived from every commit in the range.
 */

import { execFileSync } from 'node:child_process';

import type { CommitRecord } from '../types/index.js';
import { parseCcSubject } from './format.js';
import { repoRoot } from './repo.js';

/** One commit filter; every provided field must match. */
export interface CommitFilter {
    /** Conventional-Commits type(s). */
    type?: string | string[];
    /** Conventional-Commits scope(s). */
    scope?: string | string[];
    /** Substring or `/regex/flags` pattern matched against subject + body. */
    pattern?: string;
    /** Glob(s) matched against the files touched by the commit. */
    path?: string | string[];
}

/** Commit display filters: ignore-list and optional include-list. */
export interface CommitFilters {
    include?: CommitFilter[];
    ignore?: CommitFilter[];
}

function asList(value: string | string[] | undefined): string[] {
    if (value === undefined) return [];
    return Array.isArray(value) ? value : [value];
}

function escapeRegExp(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Convert a glob (`*`, `**`, `?`) into an anchored regular expression. */
function globToRegExp(glob: string): RegExp {
    const normalized = glob.replace(/\\/g, '/').replace(/^\.\//, '');
    let source = '';
    for (let index = 0; index < normalized.length; index += 1) {
        const char = normalized[index]!;
        if (char === '*') {
            if (normalized[index + 1] === '*') {
                index += 1;
                if (normalized[index + 1] === '/') {
                    index += 1;
                    source += '(?:.*/)?';
                } else {
                    source += '.*';
                }
            } else {
                source += '[^/]*';
            }
        } else if (char === '?') {
            source += '[^/]';
        } else {
            source += escapeRegExp(char);
        }
    }
    return new RegExp(`^${source}$`);
}

function matchesPath(files: string[], pattern: string): boolean {
    const normalized = pattern.replace(/\\/g, '/').replace(/^\.\//, '');
    if (/[*?]/.test(normalized)) {
        const regex = globToRegExp(normalized);
        return files.some(file => regex.test(file));
    }
    const prefix = normalized.endsWith('/') ? normalized : `${normalized}/`;
    return files.some(
        file => file === normalized || file === prefix.slice(0, -1) || file.startsWith(prefix)
    );
}

function matchesText(text: string, pattern: string): boolean {
    const regexMatch = /^\/(.+)\/([a-z]*)$/s.exec(pattern);
    if (regexMatch) {
        return new RegExp(regexMatch[1]!, regexMatch[2]!).test(text);
    }
    return text.toLowerCase().includes(pattern.toLowerCase());
}

function matchesFilter(record: CommitRecord, filter: CommitFilter, files: () => string[]): boolean {
    if (!filter || typeof filter !== 'object') return false;
    const parsed = parseCcSubject(record.subject);
    const types = asList(filter.type).map(value => value.toLowerCase());
    if (types.length > 0 && !types.includes(parsed.type.toLowerCase())) return false;
    const scopes = asList(filter.scope).map(value => value.toLowerCase());
    if (scopes.length > 0) {
        if (!parsed.scope || !scopes.includes(parsed.scope.toLowerCase())) return false;
    }
    if (filter.pattern !== undefined) {
        const message = `${record.subject}\n${record.body ?? ''}`;
        if (!matchesText(message, filter.pattern)) return false;
    }
    const paths = asList(filter.path);
    if (paths.length > 0) {
        const changed = files();
        if (!paths.some(pattern => matchesPath(changed, pattern))) return false;
    }
    return true;
}

/** Filter commit records for changelog display (bumps are derived separately). */
export function filterCommits(
    records: CommitRecord[],
    filters: CommitFilters | undefined,
    cwd: string = repoRoot()
): CommitRecord[] {
    if (!filters) return records;
    const include = filters.include ?? [];
    const ignore = filters.ignore ?? [];
    if (include.length === 0 && ignore.length === 0) return records;

    const cache = new Map<string, string[]>();
    const filesFor = (record: CommitRecord): string[] => {
        const cached = cache.get(record.hash);
        if (cached) return cached;
        let output = '';
        try {
            output = execFileSync('git', ['show', '--name-only', '--format=', record.hash], {
                cwd,
                encoding: 'utf8',
                stdio: ['ignore', 'pipe', 'ignore'],
                maxBuffer: 32 * 1024 * 1024,
            });
        } catch {
            output = '';
        }
        const files = output
            .split(/\r?\n/)
            .map(line => line.trim().replace(/\\/g, '/'))
            .filter(Boolean);
        cache.set(record.hash, files);
        return files;
    };

    return records.filter(record => {
        if (include.length > 0) {
            const included = include.some(filter =>
                matchesFilter(record, filter, () => filesFor(record))
            );
            if (!included) return false;
        }
        if (ignore.length > 0) {
            const ignored = ignore.some(filter =>
                matchesFilter(record, filter, () => filesFor(record))
            );
            if (ignored) return false;
        }
        return true;
    });
}
