import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import {
    type ChangelogBreakingSetting,
    type ChangelogBumpRuleContext,
    type ChangelogSkipContext,
} from '@deltabox/toolchain/shared/changelog';
import { logger, readJsonFile } from '@deltabox/toolchain/shared/node';
import { type ChangelogConfig } from '@deltabox/toolchain/shared/types';

import type { BumpType, CommitRecord } from '../types/index.js';
import { isBreakingCommit } from './breaking.js';
import { parseCcSubject } from './format.js';
import { deriveBump, hasReleaseTag, publishedReleaseTags, readCommits } from './git.js';
import { relatedWorkspacePaths } from './graph.js';
import { parseExistingChangelog } from './reformat.js';
import { splitReleaseTag } from './release-notes.js';
import {
    globWorkspaces,
    isCommitReleased,
    readReleasedHashes,
    readTextWithBom,
    repoRoot,
    writeTextWithBom,
} from './repo.js';
import { resolveScopedOption } from './target.js';
import {
    bumpPrerelease,
    bumpVersion,
    bumpVersionIndex,
    isPrereleaseVersion,
    stableVersionOf,
} from './version.js';

/** The configured custom bump rules (major/minor/patch only, possibly targeted). */
type BumpRules = Record<string, unknown>;

/** How/where a changelog run applies its version bump. */
export type VersioningTarget = 'uniform' | 'root-only' | 'individual';

/** The normalized `ci.changelog.versioning` config. */
export interface ResolvedVersioning {
    /** Whether versions are written to `package.json` at all. */
    enabled: boolean;
    /** Where the bump is applied. */
    target: VersioningTarget;
    /** Explicit workspace globs (when configured). */
    workspaces?: string[];
    /** Opt into a prerelease cycle (eg. `beta`, `rc`), globally or per target. */
    prerelease?: unknown;
    /** Custom bump rules keyed by version index (globally or per target). */
    bump?: BumpRules;
    /** Apply a bump per matching change instead of once (globally or per target). */
    allowOverBump?: unknown;
    /** Candidate versions to skip (globally or per target). */
    skip?: unknown;
    /** Changelog provider id, callback, or custom provider object. */
    provider?: unknown;
    /** Commit formatting options. */
    commit?: unknown;
}

/**
 * Normalize the `ci.changelog.versioning` union (`boolean | { target, workspaces }`)
 * into a concrete plan input. `true`/absent means uniform with defaults; `false`
 * disables writing versions while still generating changelog entries.
 */
export function resolveVersioning(changelog?: ChangelogConfig): ResolvedVersioning {
    const versioning = changelog?.versioning;
    if (versioning === false) return { enabled: false, target: 'uniform' };
    if (versioning === undefined || versioning === true) {
        return { enabled: true, target: 'uniform' };
    }
    return {
        enabled: true,
        target: versioning.target ?? 'uniform',
        ...(versioning.workspaces ? { workspaces: versioning.workspaces } : {}),
        ...(versioning.prerelease ? { prerelease: versioning.prerelease } : {}),
        ...(versioning.bump ? { bump: versioning.bump } : {}),
        ...(versioning.allowOverBump !== undefined
            ? { allowOverBump: versioning.allowOverBump }
            : {}),
        ...(versioning.skip !== undefined ? { skip: versioning.skip } : {}),
        ...(versioning.provider !== undefined ? { provider: versioning.provider } : {}),
        ...(versioning.commit ? { commit: versioning.commit } : {}),
    };
}

/** The packages a changelog run versions. */
export interface VersionPackages {
    /** The repository root. */
    root: string;
    /** Whether the root has a `package.json`. */
    rootHasPackage: boolean;
    /** Workspace directories (root excluded) that have a `package.json`. */
    workspaces: string[];
}

/** Read the `version` field of a directory's `package.json` (if any). */
export function readPackageVersion(dir: string): string | undefined {
    const pkg = readJsonFile<{ version?: unknown }>(resolve(dir, 'package.json'));
    return typeof pkg?.version === 'string' ? pkg.version : undefined;
}

/** Write `version` into a directory's `package.json` in place (minimal diff). */
export function writePackageVersion(dir: string, version: string): void {
    const file = resolve(dir, 'package.json');
    // Preserve the file's encoding/BOM: the read path accepts UTF-16, so the
    // write path must not silently rewrite it as UTF-8 (which would leave the
    // changelog saying 1.1.0 while package.json still parses as 1.0.0).
    const { text, bom } = readTextWithBom(file);
    const next = text.replace(/("version"\s*:\s*)"[^"]*"/, `$1"${version}"`);
    if (next !== text) {
        writeTextWithBom(file, next, bom);
        logger.info(`  bumped ${file}`);
    }
}

/**
 * Resolve the packages to version: the explicit `workspaces` globs, else the
 * root `package.json` `workspaces` field, else the root `package.json` alone.
 * Warns (never throws) when neither a root `package.json` nor a matching
 * workspace is found, so a broken checkout can't wedge a release.
 */
export function discoverVersionPackages(workspaces?: string[], root = repoRoot()): VersionPackages {
    const rootHasPackage = existsSync(resolve(root, 'package.json'));
    let patterns = workspaces;
    if (patterns === undefined && rootHasPackage) {
        const pkg = readJsonFile<{ workspaces?: unknown }>(resolve(root, 'package.json'));
        const value = pkg?.workspaces;
        // Yarn/npm use an array; Bun uses `{ packages, catalog }`.
        patterns = Array.isArray(value)
            ? value.filter((entry): entry is string => typeof entry === 'string')
            : value &&
                typeof value === 'object' &&
                Array.isArray((value as { packages?: unknown }).packages)
              ? ((value as { packages: unknown[] }).packages.filter(
                    (entry): entry is string => typeof entry === 'string'
                ) as string[])
              : undefined;
    }

    const dirs = new Set<string>();
    for (const dir of globWorkspaces(patterns ?? [], root)) {
        if (existsSync(resolve(dir, 'package.json'))) dirs.add(dir);
    }
    dirs.delete(root);

    if (!rootHasPackage && dirs.size === 0) {
        logger.warn(
            '[changelog] versioning: no root package.json and no matching workspaces — nothing to version.'
        );
    }
    return { root, rootHasPackage, workspaces: [...dirs] };
}

/** Context handed to custom bump callbacks. */
export type BumpRuleContext = ChangelogBumpRuleContext;

/** Whether a bump rule matches a commit at the given bump level. */
function bumpRuleMatches(
    rule: unknown,
    record: CommitRecord,
    context: BumpRuleContext,
    level: BumpType
): boolean {
    if (rule === true) return true;
    if (rule === false || rule === undefined || rule === null) return false;
    if (typeof rule === 'string') {
        if (rule.startsWith('/') && rule.lastIndexOf('/') > 0) {
            const last = rule.lastIndexOf('/');
            try {
                return new RegExp(rule.slice(1, last), rule.slice(last + 1)).test(
                    `${record.subject}\n${record.body}`
                );
            } catch {
                return false;
            }
        }
        return `${record.subject}\n${record.body}`.includes(rule);
    }
    // A TS/JS config may pass a real RegExp even though the serializable form is
    // a `/pattern/flags` string. Never let it fall into the object branch below,
    // where an empty matcher would match every commit.
    if (rule instanceof RegExp) {
        return rule.test(`${record.subject}\n${record.body}`);
    }
    if (Array.isArray(rule)) {
        return rule.some(item => bumpRuleMatches(item, record, context, level));
    }
    if (typeof rule === 'function') {
        // Callbacks receive the level being evaluated (also when nested in an
        // array) and may return `true` or that same level.
        const value = (
            rule as (
                ctx: BumpRuleContext & { commit: CommitRecord; level: BumpType }
            ) => boolean | BumpType
        )({ ...context, commit: record, level });
        return typeof value === 'string' ? value === level : Boolean(value);
    }
    if (typeof rule === 'object') {
        const source = rule as Record<string, unknown>;
        const parsed = parseCcSubject(record.subject);
        if (
            source.breaking !== undefined &&
            isBreakingCommit(record, context.breaking) !== source.breaking
        ) {
            return false;
        }
        if (typeof source.type === 'string' && parsed.type !== source.type) return false;
        if (Array.isArray(source.types) && !source.types.includes(parsed.type)) return false;
        if (typeof source.scope === 'string' && parsed.scope !== source.scope) return false;
        if (Array.isArray(source.scopes) && !source.scopes.includes(parsed.scope)) return false;
        if (
            typeof source.pattern === 'string' &&
            !new RegExp(source.pattern).test(`${record.subject}\n${record.body}`)
        )
            return false;
        if (
            typeof source.match === 'string' &&
            !`${record.subject}\n${record.body}`.includes(source.match)
        )
            return false;
        return true;
    }
    return false;
}

const BUMP_ORDER: BumpType[] = ['patch', 'minor', 'major'];

/** Resolve a bump from custom rules, falling back to Conventional Commits. */
export function deriveCustomBump(
    records: CommitRecord[],
    rules?: BumpRules,
    allowOverBump = false,
    context: BumpRuleContext = { env: process.env, logger }
): BumpType {
    if (!rules || Object.keys(rules).length === 0) return deriveBump(records, context.breaking);
    let result: BumpType = 'patch';
    // Count distinct commits, not level/commit pairs: one commit matching both
    // `minor` and `patch` is one change and must not over-bump twice.
    const matched = new Set<string>();
    for (const level of BUMP_ORDER) {
        const rule = rules[level];
        for (const record of records) {
            if (!bumpRuleMatches(rule, record, context, level)) continue;
            matched.add(record.hash || `${record.subject}\n${record.body}\n${record.authorEmail}`);
            if (BUMP_ORDER.indexOf(level) > BUMP_ORDER.indexOf(result)) result = level;
        }
    }
    const matches = matched.size;
    if (allowOverBump && matches > 1) {
        // Repeated over-bumping is intentionally opt-in.
        for (let i = 1; i < matches; i += 1) {
            if (result === 'major') break;
            result = result === 'patch' ? 'minor' : 'major';
        }
    }
    return result;
}
/** The version bump plan for a changelog run. */
export interface VersionPlan {
    /** The version heading for the root changelog. */
    rootVersion: string;
    /** `package.json` writes to apply (empty when versioning is disabled). */
    writes: Map<string, string>;
    /** Workspace dirs to give a changelog entry, and the version to head it with. */
    entries: Map<string, string>;
}

/** Whether a stable version was already released for `dir`. */
export type StableExists = (dir: string, version: string) => boolean;

/** The versions already headed in a directory's changelog (cached). */
function changelogVersions(dir: string, cache: Map<string, Set<string>>): Set<string> {
    const cached = cache.get(dir);
    if (cached) return cached;
    const versions = new Set<string>();
    const file = resolve(dir, 'CHANGELOG.md');
    if (existsSync(file)) {
        try {
            for (const entry of parseExistingChangelog(readFileSync(file, 'utf8'))) {
                versions.add(entry.version);
            }
        } catch {
            // An unreadable changelog cannot vouch for a release.
        }
    }
    cache.set(dir, versions);
    return versions;
}

/** The `package.json` name that scoped release tags refer to. */
function packageNameOf(dir: string, cache: Map<string, string | undefined>): string | undefined {
    if (cache.has(dir)) return cache.get(dir);
    const pkg = readJsonFile<{ name?: unknown }>(resolve(dir, 'package.json'));
    const name = typeof pkg?.name === 'string' && pkg.name.trim() ? pkg.name.trim() : undefined;
    cache.set(dir, name);
    return name;
}

/**
 * The default release-existence check. When GitHub is available, only
 * **published releases** count as stable: a failed release run can leave both
 * a `v<version>` tag and a changelog heading behind, but those must not make
 * the next run skip the same stable core. Without GitHub, fall back to the
 * changelog heading or a known local/remote tag. Results are cached for the run.
 *
 * Scoped monorepo tags (`@acme/a@1.0.0`) are matched to their own package, so
 * `b`'s release cannot mark `a`'s stable core as already shipped. Unscoped
 * `v<version>` tags keep working as before (root/shared releases).
 */
export function createStableExists(
    root: string,
    publishedTags: string[] | undefined = publishedReleaseTags()
): StableExists {
    const published =
        publishedTags === undefined
            ? undefined
            : publishedTags.flatMap(tag => {
                  const entry = splitReleaseTag(tag);
                  return entry ? [entry] : [];
              });
    const changelogCache = new Map<string, Set<string>>();
    const tagCache = new Map<string, boolean>();
    const nameCache = new Map<string, string | undefined>();
    return (dir, version) => {
        const packageName = packageNameOf(dir, nameCache);
        if (published) {
            return published.some(
                entry =>
                    entry.version === version &&
                    (entry.packageName === undefined || entry.packageName === packageName)
            );
        }
        if (changelogVersions(dir, changelogCache).has(version)) return true;
        const key = `${dir}::${version}`;
        let tagged = tagCache.get(key);
        if (tagged === undefined) {
            tagged = hasReleaseTag(version, root, packageName);
            tagCache.set(key, tagged);
        }
        return tagged;
    };
}

export interface PlanVersionsOptions {
    versioning: ResolvedVersioning;
    /** The starting root version (`--base-version` when provided). */
    rootVersion: string;
    /** The bump derived from all scanned commits. */
    bump: BumpType;
    /** Custom bump rules (used for per-workspace derivation). */
    bumpRules?: BumpRules;
    /** Allow over-bumping. @default `false` */
    allowOverBump?: boolean;
    /** How breaking changes are detected (default: Conventional Commits). */
    breaking?: ChangelogBreakingSetting;
    /** The git revision range the commits were read from. */
    range: string;
    /** The repository root (default: resolved from cwd). */
    root?: string;
    /** Read the commits touching a workspace dir (injected for tests). */
    commitsFor?: (dir: string) => CommitRecord[];
    /** Whether a stable version already exists (injected for tests). */
    stableExists?: StableExists;
}

/**
 * Compute which packages get which version, and which changelogs get an entry.
 *
 * - `uniform`: the root (when present) and every workspace share one version.
 * - `root-only`: only the root is versioned; workspaces get no entry.
 * - `individual`: the root tracks the overall bump; each workspace that has
 *   commits in the range is bumped on its own.
 *
 * A disabled `versioning` writes no `package.json` but still heads the
 * changelogs as `uniform` would, so the entries stay complete.
 */
/** Resolve the prerelease tag for a directory. */
export function prereleaseFor(
    versioning: ResolvedVersioning,
    dir: string,
    root: string
): string | undefined {
    const value = resolveScopedOption<string>(
        versioning.prerelease as string | undefined,
        dir,
        root
    );
    return typeof value === 'string' ? value : undefined;
}

/** Resolve `allowOverBump` for a directory. */
export function overBumpFor(versioning: ResolvedVersioning, dir: string, root: string): boolean {
    return (
        resolveScopedOption<boolean>(versioning.allowOverBump as boolean | undefined, dir, root) ===
        true
    );
}

/** The context handed to a `versioning.skip` callback. */
export type SkipVersionContext = ChangelogSkipContext;

/** Resolve `versioning.skip` for a directory. */
export function skipFor(
    versioning: ResolvedVersioning,
    dir: string,
    root: string
): unknown | undefined {
    return resolveScopedOption<unknown>(versioning.skip as never, dir, root);
}

/** Whether a skip rule matches the candidate version. */
export function skipVersionMatches(rule: unknown, context: SkipVersionContext): boolean {
    // A bare `true` is intentionally not accepted by the schema: it would skip
    // every version. `false` means "no skipping", never "skip everything".
    if (rule === false || rule === undefined || rule === null || rule === true) return false;
    if (typeof rule === 'string') {
        return context.version === rule.trim().replace(/^v/, '');
    }
    if (rule instanceof RegExp) return rule.test(context.version);
    if (Array.isArray(rule)) return rule.some(entry => skipVersionMatches(entry, context));
    if (typeof rule === 'function') {
        return Boolean((rule as (ctx: SkipVersionContext) => boolean)(context));
    }
    if (typeof rule === 'object') {
        const source = rule as Record<string, unknown>;
        if (typeof source.pattern === 'string') {
            try {
                return new RegExp(source.pattern).test(context.version);
            } catch {
                return false;
            }
        }
        if (typeof source.match === 'string') return context.version.includes(source.match);
    }
    return false;
}

/** The indices a skip can advance, lowest first. */
const SKIP_INDEXES = ['prerelease', 'patch', 'minor', 'major'] as const;
type SkipIndex = (typeof SKIP_INDEXES)[number];
/** Cap an in-place index walk so a rule covering a range still moves on. */
const MAX_SKIP_STEPS_PER_INDEX = 100;

/** Advance one skip dimension, keeping the prerelease dimension separate. */
function advanceSkipIndex(version: string, index: SkipIndex, prerelease?: string): string {
    if (index === 'prerelease') {
        return isPrereleaseVersion(version) ? bumpPrerelease(version) : version;
    }
    return bumpVersionIndex(version, index, prerelease);
}

/**
 * Advance a skipped candidate to the next version no skip rule matches.
 *
 * The rule is constrained per semver index: the configured bump is walked first
 * and kept when it clears the rule; otherwise the lowest index whose advance
 * clears it wins. That keeps constraints local - skipping uneven majors turns
 * `3.0.0` into `4.0.0` instead of walking `3.0.x` - while an exact-version skip
 * keeps the release level (`3.0.0` skipped by a major bump yields `4.0.0`).
 */
function advancePastSkip(
    candidate: string,
    prerelease: string | undefined,
    matches: (version: string) => boolean,
    advance: (from: string, first: boolean) => string
): string {
    if (!matches(candidate)) return candidate;
    // Keep the configured bump going while it clears the rule on its own. This
    // preserves the release level for exact-version skips and continues a
    // prerelease counter before touching a numeric index.
    let preferred = candidate;
    for (let step = 0; step < MAX_SKIP_STEPS_PER_INDEX; step += 1) {
        preferred = advance(preferred, false);
        if (!matches(preferred)) return preferred;
    }
    // The configured level cannot clear the rule (eg. odd majors with a patch
    // bump): advance the lowest index whose next value clears it. The cap is per
    // index so a rule covering a whole range still moves on to the next index.
    for (const index of SKIP_INDEXES) {
        let attempt = candidate;
        for (let step = 0; step < MAX_SKIP_STEPS_PER_INDEX; step += 1) {
            const advanced = advanceSkipIndex(attempt, index, prerelease);
            if (advanced === attempt) break;
            attempt = advanced;
            if (!matches(attempt)) return attempt;
        }
    }
    throw new Error(
        `changelog: versioning.skip matches every candidate from "${candidate}"; ` +
            'narrow the rule so it eventually stops matching.'
    );
}

/** Resolve the major/minor/patch bump rules for a directory. */
export function bumpRulesFor(
    rules: BumpRules | undefined,
    dir: string,
    root: string
): BumpRules | undefined {
    if (!rules) return undefined;
    const out: BumpRules = {};
    for (const level of ['major', 'minor', 'patch'] as const) {
        const value = rules[level];
        if (value === undefined) continue;
        // No fallback: a targeted matcher that does not apply to `dir` must stay
        // unset. Falling back to the original `{ target, options }` array would
        // turn it into a matcher object that matches every commit.
        const resolved = resolveScopedOption<unknown>(value as never, dir, root);
        if (resolved !== undefined) out[level] = resolved;
    }
    return Object.keys(out).length > 0 ? out : undefined;
}

export function planVersions(options: PlanVersionsOptions): VersionPlan {
    const { versioning, bump, range } = options;
    const root = options.root ?? repoRoot();
    const { rootHasPackage, workspaces } = discoverVersionPackages(versioning.workspaces, root);
    // A workspace's "related" commits include those touching its own files and
    // those of every workspace it depends on (see `relatedWorkspacePaths`).
    const commitsFor =
        options.commitsFor ??
        ((dir: string) => readCommits(range, relatedWorkspacePaths(dir, root), root));

    const stableExists = options.stableExists ?? createStableExists(root);
    // A prerelease cycle that is being left behind finishes at its stable core
    // once, as long as that stable version has not shipped yet.
    const nextVersion = (dir: string, current: string, type: BumpType): string => {
        const prerelease = prereleaseFor(versioning, dir, root);
        const advance = (from: string, first: boolean): string => {
            if (prerelease !== undefined && prerelease.trim() !== '') {
                return bumpVersion(from, type, prerelease);
            }
            if (first && isPrereleaseVersion(from) && !stableExists(dir, stableVersionOf(from))) {
                return bumpVersion(from, type, undefined, { stableExists: false });
            }
            return bumpVersion(from, type, undefined, first ? {} : { stableExists: true });
        };
        const version = advance(current, true);
        const skip = skipFor(versioning, dir, root);
        if (skip === undefined) return version;
        return advancePastSkip(
            version,
            prerelease,
            candidate => skipVersionMatches(skip, { version: candidate, current, level: type }),
            advance
        );
    };

    const rootVersion = nextVersion(root, options.rootVersion, bump);
    const writes = new Map<string, string>();
    const entries = new Map<string, string>();
    // A disabled pipeline behaves like `uniform` for the changelog headings.
    const target = versioning.enabled ? versioning.target : 'uniform';

    if (rootHasPackage && versioning.enabled) writes.set(root, rootVersion);

    if (target === 'individual') {
        for (const dir of workspaces) {
            // A second run re-reads the whole range; drop commits this
            // workspace's own changelog already lists so an old `feat` cannot
            // re-bump it and an untouched workspace is skipped entirely.
            const released = readReleasedHashes(resolve(dir, 'CHANGELOG.md'));
            const commits = commitsFor(dir).filter(
                record => !isCommitReleased(record.hash, released)
            );
            if (commits.length === 0) continue;
            const next = nextVersion(
                dir,
                readPackageVersion(dir) ?? '0.0.0',
                deriveCustomBump(
                    commits,
                    bumpRulesFor(versioning.bump ?? options.bumpRules, dir, root),
                    versioning.allowOverBump !== undefined
                        ? overBumpFor(versioning, dir, root)
                        : options.allowOverBump === true,
                    {
                        env: process.env,
                        logger,
                        ...(options.breaking !== undefined ? { breaking: options.breaking } : {}),
                    }
                )
            );
            entries.set(dir, next);
            if (versioning.enabled) writes.set(dir, next);
        }
    } else if (target === 'uniform') {
        for (const dir of workspaces) {
            entries.set(dir, rootVersion);
            if (versioning.enabled) writes.set(dir, rootVersion);
        }
    }
    // `root-only`: workspaces get neither a version nor a changelog entry.

    return { rootVersion, writes, entries };
}
