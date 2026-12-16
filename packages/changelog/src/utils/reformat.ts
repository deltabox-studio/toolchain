import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { type ChangelogBreakingSetting } from '@deltabox/toolchain/shared/changelog';
import { logger } from '@deltabox/toolchain/shared/node';

import type { ChangelogGroupsSetting, ExistingEntry, GroupedItem } from '../types/index.js';
import { isBreakingCommit } from './breaking.js';
import { applyDetailsToEntry, resolveDetails } from './details.js';
import {
    capitalize,
    escapeMarkdownHtml,
    formatBody,
    formatLine,
    groupItems,
    isMarkdownTable,
    parseCcSubject,
    renderGroups,
    ruleTitle,
} from './format.js';
import { bulletHash, deriveVersionDate, readCommit, repoSlug } from './git.js';
import {
    packageChangesForCurrent,
    packageChangesForVersion,
    resolveVersionRef,
} from './packages.js';
import { changelogFiles, repoRoot } from './repo.js';
import { renderChangelogEntry, VERSION_HEADING, VERSION_SUMMARY } from './version.js';

/** Whether the changelog has a `## ` section that is not a version heading. */
function hasUnsupportedHeading(content: string): boolean {
    for (const line of content.split('\n')) {
        if (/^##\s+/.test(line) && !VERSION_HEADING.test(line)) return true;
    }
    return false;
}

/** Decode the HTML entities used by the generated summaries. */
function decodeHtml(value: string): string {
    return value
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&amp;/g, '&');
}

/**
 * Convert the inline HTML produced by `summaryHtml` back to Markdown. Only the
 * tags that renderer emits are handled; anything else is stripped.
 */
function htmlSummaryToMarkdown(html: string): string {
    let text = html;
    text = text.replace(
        /<img\b[^>]*\bsrc="([^"]*)"[^>]*\balt="([^"]*)"[^>]*>/gi,
        (_match, src: string, alt: string) => `![${decodeHtml(alt)}](${decodeHtml(src)})`
    );
    text = text.replace(
        /<a\b[^>]*\bhref="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi,
        (_match, href: string, label: string) =>
            `[${htmlSummaryToMarkdown(label)}](${decodeHtml(href)})`
    );
    // Protect code spans from the emphasis passes.
    const code: string[] = [];
    text = text.replace(/<code>([\s\S]*?)<\/code>/gi, (_match, value: string) => {
        const token = `\u0000${code.length}\u0000`;
        code.push(`\`${decodeHtml(value)}\``);
        return token;
    });
    text = text.replace(/<(?:strong|b)>([\s\S]*?)<\/(?:strong|b)>/gi, '**$1**');
    text = text.replace(/<(?:em|i)>([\s\S]*?)<\/(?:em|i)>/gi, '*$1*');
    text = text.replace(/<del>([\s\S]*?)<\/del>/gi, '~~$1~~');
    text = text.replace(/<[^>]+>/g, '');
    text = text.replace(/\u0000(\d+)\u0000/g, (_match, index: string) => code[Number(index)]!);
    return decodeHtml(text);
}

/**
 * Convert the HTML commit collapsibles back into the markdown bullet + nested
 * description lines the parser understands. Section/body/release `<details>`
 * blocks are deliberately left alone.
 */
function normalizeHtmlCommitItems(content: string): string {
    const lines = content.split('\n');
    const out: string[] = [];
    for (let index = 0; index < lines.length; index += 1) {
        const line = lines[index]!;
        if (!/^<ul(?:\s[^>]*)?>$/.test(line.trim())) {
            out.push(line);
            continue;
        }
        let cursor = index + 1;
        const skipBlank = (): void => {
            while (cursor < lines.length && !lines[cursor]!.trim()) cursor += 1;
        };
        skipBlank();
        if (!/^<li\b/i.test(lines[cursor]?.trim() ?? '')) {
            out.push(line);
            continue;
        }
        cursor += 1;
        skipBlank();
        if (!/^<details\b/i.test(lines[cursor]?.trim() ?? '')) {
            out.push(line);
            continue;
        }
        cursor += 1;
        skipBlank();
        const summary = /^<summary>([\s\S]*)<\/summary>$/i.exec(lines[cursor]?.trim() ?? '');
        if (!summary) {
            out.push(line);
            continue;
        }
        cursor += 1;
        const bodyStart = cursor;
        while (cursor < lines.length && !/^<\/details>/i.test(lines[cursor]!.trim())) cursor += 1;
        if (cursor >= lines.length) {
            out.push(line);
            continue;
        }
        const title = htmlSummaryToMarkdown(summary[1]!);
        out.push(`- ${title}`);
        for (const bodyLine of lines.slice(bodyStart, cursor)) {
            if (!bodyLine.trim()) continue;
            out.push(`  ${bodyLine.replace(/^\s+/, '')}`);
        }
        while (cursor < lines.length && !/^<\/ul>/i.test(lines[cursor]!.trim())) cursor += 1;
        index = cursor;
    }
    return out.join('\n');
}

/**
 * Split a changelog into `## <version>` sections with their commit bullets and
 * nested description lines. The bodies are kept so a re-format can preserve a
 * hand-corrected description when the original commit body is unusable (eg. it
 * contains shell-escape artifacts).
 */
export function parseExistingChangelog(content: string): ExistingEntry[] {
    const entries: ExistingEntry[] = [];
    let current: ExistingEntry | undefined;
    // Dependency bullets under `### Package changes` are not commits; the footer
    // is regenerated from the package manifests, not re-parsed as changelog items.
    let inPackageChanges = false;
    let collectingBody = false;
    let phase: 'intro' | 'body' | 'outro' = 'intro';
    const intro: string[] = [];
    const outro: string[] = [];
    let currentGroup: string | undefined;
    let currentScope: string | undefined;
    for (const line of normalizeHtmlCommitItems(content).split('\n')) {
        const heading = VERSION_SUMMARY.exec(line) ?? VERSION_HEADING.exec(line);
        if (heading) {
            if (current) {
                if (intro.some(entry => entry.trim())) current.intro = intro.join('\n').trim();
                if (outro.some(entry => entry.trim())) current.outro = outro.join('\n').trim();
            }
            current = {
                version: heading[1]!,
                bullets: [],
                bodies: [],
                groups: [],
                scopes: [],
                ...(heading[2]?.trim() ? { date: heading[2].trim() } : {}),
            };
            entries.push(current);
            inPackageChanges = false;
            collectingBody = false;
            phase = 'intro';
            intro.length = 0;
            outro.length = 0;
            currentGroup = undefined;
            currentScope = undefined;
            continue;
        }
        if (/^##\s+/.test(line)) {
            // An unsupported section (`## Unreleased`, ...): do not fold its
            // bullets into the previous version entry.
            current = undefined;
            inPackageChanges = false;
            collectingBody = false;
            continue;
        }
        if (!current) continue;
        const summary = /^<summary>([\s\S]*)<\/summary>$/i.exec(line.trim());
        if (summary) {
            const title = htmlSummaryToMarkdown(summary[1]!).replace(/\*\*/g, '').trim();
            // Body/text wrappers are not commit groups; keep them out of the
            // group context used when an original commit cannot be resolved.
            if (title && !/^(?:release notes|intro|outro|footer)$/i.test(title)) {
                currentGroup = title;
                currentScope = undefined;
            }
            continue;
        }
        // Generated `<details>`/`<summary>` scaffolding (section, body or
        // description wrappers) is re-rendered from its contents on every
        // `--format-only` run; treating it as intro/outro prose would nest a
        // new wrapper around it each time.
        if (/^<\/?(?:details|summary)\b/i.test(line.trim())) continue;
        // Hidden idempotency metadata is maintained by the writer, not prose.
        if (/^<!--\s*dbx-commits:/i.test(line.trim())) continue;
        if (line.includes('<!-- release:start -->')) {
            phase = 'body';
            continue;
        }
        if (line.includes('<!-- release:end -->')) {
            phase = 'outro';
            continue;
        }
        if (line.includes('<!-- release:')) continue;
        // A bullet or section starts the body of an old marker-less entry; the
        // intro only spans the text between the heading and the first content.
        if (/^[-*+]\s+/.test(line) || /^#{3,4}\s+/.test(line)) {
            if (phase === 'intro') phase = 'body';
        }
        if (phase === 'intro') {
            intro.push(line);
            continue;
        }
        if (phase === 'outro') {
            outro.push(line);
            continue;
        }
        if (/^###\s+Package changes\s*$/.test(line)) {
            inPackageChanges = true;
            collectingBody = false;
            continue;
        }
        if (/^###\s+/.test(line)) {
            inPackageChanges = false;
            collectingBody = false;
            continue;
        }
        // Scope headings (`#### Core`) are regenerated from the commits, but
        // keep them as fallback context for bullets whose commit is missing.
        if (/^####\s+/.test(line)) {
            const title = line.replace(/^####\s+/, '').trim();
            currentScope = title ? title.charAt(0).toLowerCase() + title.slice(1) : undefined;
            continue;
        }
        if (inPackageChanges) continue;
        // Standalone prose in the body (eg. the `--outro` paragraph) is not a
        // commit bullet; keep it instead of dropping it on the next reformat.
        if (!line.startsWith('  ') && !/^[-*+]\s+/.test(line)) {
            outro.push(line);
            continue;
        }
        if (/^[-*+]\s+/.test(line)) {
            current.bullets.push(line);
            current.bodies!.push([]);
            current.groups!.push(currentGroup);
            current.scopes!.push(currentScope);
            collectingBody = true;
            continue;
        }
        if (!line.trim()) {
            // A blank line may separate description paragraphs; keep collecting.
            continue;
        }
        if (collectingBody && line.startsWith('  ')) {
            current.bodies![current.bodies!.length - 1]!.push(line);
        }
    }
    if (current) {
        if (intro.some(entry => entry.trim())) current.intro = intro.join('\n').trim();
        if (outro.some(entry => entry.trim())) current.outro = outro.join('\n').trim();
    }
    return entries;
}

/** The `([#hash](...) by <author>)(fixes ...)` credit suffix of a bullet. */
function creditSuffix(text: string): string {
    const match =
        /\((?:\[#[0-9a-fA-F]{6,40}\]\([^)]*\)|#[0-9a-fA-F]{7,40}) by [^)]*\)(?:\(fixes [^)]*\))?\s*$/.exec(
            text
        );
    return match?.[0].trimEnd() ?? '';
}

/** A Markdown table that an older renderer flattened into one paragraph. */
function isFlattenedTable(text: string): boolean {
    return /^\|.*\|\s*\|\s*:?-{2,}/.test(text);
}

/** Convert an entry's nested description lines into unwrapped paragraphs. */
function parseExistingBody(lines: string[]): string[][] {
    const paragraphs: string[][] = [];
    let current: string[] = [];
    let table: string[] | undefined;
    const flush = (): void => {
        if (current.length > 0) paragraphs.push([current.join(' ')]);
        current = [];
    };
    const flushTable = (): void => {
        if (table && table.length > 0) paragraphs.push(table);
        table = undefined;
    };
    for (const raw of lines) {
        // A generated `<details>` block is re-rendered from its contents; keeping
        // the markup would nest a second wrapper on every `--format-only` run.
        const line = raw
            .replace(/<\/?details[^>]*>/gi, '')
            .replace(/<\/?summary[^>]*>/gi, '')
            .trimEnd();
        if (/^<\/?(?:details|summary)\b/i.test(raw.trim())) continue;
        const trimmed = line.trim();
        if (!trimmed) continue;
        // Keep a table's rows as separate lines so it survives reformatting.
        if (trimmed.startsWith('|')) {
            flush();
            (table ??= []).push(trimmed);
            continue;
        }
        flushTable();
        const bullet = /^\s*[-*+]\s+(.*)$/.exec(line);
        if (bullet) {
            flush();
            current = [bullet[1]!];
        } else if (line.startsWith('    ')) {
            current.push(line.slice(4).trim());
        } else if (line.startsWith('  ')) {
            // Legacy two-space continuation lines.
            current.push(line.slice(2).trim());
        }
    }
    flush();
    flushTable();
    return paragraphs;
}

const DEFAULT_GROUP_TYPES = new Map(
    [
        'breaking',
        'feat',
        'fix',
        'perf',
        'refactor',
        'docs',
        'style',
        'test',
        'build',
        'ci',
        'chore',
        'revert',
    ].map(type => [ruleTitle(type).toLowerCase(), type] as const)
);

/** Map existing group titles back to CC types when commits are unavailable. */
function groupTitleTypes(groups?: ChangelogGroupsSetting): Map<string, string> {
    const map = new Map(DEFAULT_GROUP_TYPES);
    if (!groups || typeof groups === 'function') return map;
    const add = (type: string, title: unknown): void => {
        if (typeof title !== 'string' || !title.trim()) return;
        map.set(title.trim().toLowerCase(), type.toLowerCase());
    };
    if (Array.isArray(groups)) {
        for (const entry of groups) {
            if (typeof entry === 'string') add(entry, ruleTitle(entry));
            else if (entry && typeof entry === 'object' && entry.type) add(entry.type, entry.title);
        }
        return map;
    }
    for (const [type, value] of Object.entries(groups)) {
        if (value === false) continue;
        if (value === true || value === undefined || value === null) {
            add(type, ruleTitle(type));
        } else if (typeof value === 'string') {
            add(type, value);
        } else if (value && typeof value === 'object' && 'title' in value) {
            add(type, value.title);
        }
    }
    return map;
}

/** Regroup an existing (flat) entry's bullets into the grouped format. */
function reformatEntry(
    entry: ExistingEntry,
    repo: string | undefined,
    withMarkers = false,
    packageChanges = '',
    groups?: ChangelogGroupsSetting,
    breakingSetting?: ChangelogBreakingSetting,
    detailsValue?: unknown,
    release = false
): string {
    const resolved = resolveDetails(detailsValue, release);
    const details = resolved.lifecycle === 'before' ? resolved : undefined;
    const groupTypes = groupTitleTypes(groups);
    const items: GroupedItem[] = [];
    for (const [index, line] of entry.bullets.entries()) {
        const stripped = line.replace(/^[-*+]\s+/, '');
        const hash = bulletHash(line);
        // Parse the ORIGINAL commit message when available: the changelog line
        // has bold/markdown applied that would otherwise corrupt CC parsing.
        const original = hash ? readCommit(hash) : undefined;
        const suffix = creditSuffix(stripped);
        const withoutSuffix = suffix
            ? stripped.slice(0, stripped.length - suffix.length)
            : stripped;
        // The existing bullet is the source of truth for the displayed subject:
        // a hand-corrected description must survive `--format-only`. The
        // original commit is only used for grouping/breaking detection (and as
        // a fallback when the bullet has no subject of its own).
        const existing = parseCcSubject(withoutSuffix.replace(/\*\*/g, ''));
        let parsed = original ? parseCcSubject(original.subject) : existing;
        if (!original) {
            // Old commits may no longer be reachable by the hash in the
            // changelog. Preserve the existing group/scope context so a
            // reformat does not collapse them into Chores/Other changes.
            const groupType = groupTypes.get((entry.groups?.[index] ?? '').toLowerCase());
            const scope = entry.scopes?.[index];
            parsed = {
                ...parsed,
                ...(groupType ? { type: groupType } : {}),
                ...(scope ? { scope } : {}),
            };
        }
        const subject = formatLine(
            escapeMarkdownHtml(capitalize(existing.rest.trim() || parsed.rest)),
            repo
        );
        const text = `- ${[subject, suffix].filter(Boolean).join(' ')}`;
        // An existing description is never replaced: it may contain hand
        // corrections (eg. backticks the shell ate) that the git body cannot
        // reproduce. Only fill in a description when the entry has none.
        const body = entry.bodies?.[index] ?? [];
        let bodyParagraphs =
            body.length > 0 ? parseExistingBody(body) : original ? formatBody(original.body) : [];
        // Older entries flattened a Markdown table (all rows joined into one
        // bullet). The flattened text cannot be split reliably, so rebuild it
        // from the commit body when the table is still intact there.
        if (original && bodyParagraphs.some(paragraph => isFlattenedTable(paragraph[0] ?? ''))) {
            const regenerated = formatBody(original.body);
            if (regenerated.some(isMarkdownTable)) bodyParagraphs = regenerated;
        }
        const breaking = isBreakingCommit(
            { subject: original?.subject ?? withoutSuffix, body: original?.body ?? '' },
            breakingSetting
        );
        items.push({ parsed, breaking, text, bodyParagraphs });
    }
    const date = deriveVersionDate(entry.version, entry.bullets);
    let rendered = renderChangelogEntry(
        entry.version,
        renderGroups(groupItems(items, groups), details),
        date,
        withMarkers,
        packageChanges,
        entry.intro ?? '',
        entry.outro ?? ''
    );
    // Version dates are derived from git tags/commits; when that fails (eg. an
    // empty range or a shallow clone), keep the date that was already in the
    // file instead of dropping it on reformat.
    if (!date && entry.date) {
        rendered = rendered.replace(/^(##\s+\S+)/, `$1 (${entry.date})`);
    }
    return resolved.lifecycle === 'after' ? applyDetailsToEntry(rendered, resolved) : rendered;
}

/** Backward-reformat an entire changelog file's content (all versions). */
export function reformatChangelogContent(
    content: string,
    repo: string | undefined,
    markersOnNewest = false,
    includePackageChanges = false,
    groups?: ChangelogGroupsSetting,
    breaking?: ChangelogBreakingSetting,
    details?: unknown,
    release = false
): string {
    // An unsupported `##` section (eg. `## Unreleased`) cannot be rendered by the
    // version-based reformatter; leave the file untouched instead of merging its
    // bullets into the previous release or dropping the section.
    if (hasUnsupportedHeading(content)) {
        logger.warn(
            'changelog: skipping reformat because the file has a non-version `##` heading.'
        );
        return content;
    }
    const entries = parseExistingChangelog(content);
    if (entries.length === 0) return content;
    const firstLine = content.split('\n')[0] ?? '# Changelog';
    const header = firstLine.startsWith('# ') ? firstLine : '# Changelog';
    const rendered = entries
        .map((entry, index) => {
            const previous = entries[index + 1];
            let changes = '';
            if (includePackageChanges && previous) {
                changes = packageChangesForVersion(entry.version, previous.version);
                // The newest entry is usually unreleased (no tag/version commit
                // yet), so its footer is the working tree against the previous
                // release, matching how `dbx changelog` generated it.
                if (index === 0 && !resolveVersionRef(entry.version)) {
                    changes = packageChangesForCurrent(previous.version);
                }
            }
            return reformatEntry(
                entry,
                repo,
                markersOnNewest && index === 0,
                changes,
                groups,
                breaking,
                details,
                release
            );
        })
        .filter(Boolean)
        .join('\n\n\n');
    return `${header}\n\n${rendered}\n`;
}

/** Backward-reformat the entire root changelog (all versions). */
export function reformatRootChangelog(
    includePackageChanges = false,
    groups?: ChangelogGroupsSetting,
    breaking?: ChangelogBreakingSetting,
    details?: unknown,
    release = false
): string {
    const root = repoRoot();
    const file = resolve(root, 'CHANGELOG.md');
    if (!existsSync(file)) return '';
    return reformatChangelogContent(
        readFileSync(file, 'utf8'),
        repoSlug(),
        false,
        includePackageChanges,
        groups,
        breaking,
        details,
        release
    );
}

/**
 * `--format-only`: regroup every existing changelog into the current format
 * (grouped rules/scopes, `(Month Year)` suffix, nested bullets) without bumping
 * a version or adding a new entry. Honours `--dry-run`.
 */
export function formatExistingChangelogs(
    dryRun: boolean,
    packageChanges = false,
    groups?: ChangelogGroupsSetting,
    breaking?: ChangelogBreakingSetting,
    details?: unknown,
    release = false
): void {
    const rootFile = resolve(repoRoot(), 'CHANGELOG.md');
    for (const file of changelogFiles()) {
        // Keep the release markers on the newest entry so release tooling still
        // works; older entries stay marker-free. The package-changes footer is
        // only added to the root changelog (it is repo-wide).
        const reformatted = reformatChangelogContent(
            readFileSync(file, 'utf8'),
            repoSlug(),
            true,
            packageChanges && file === rootFile,
            groups,
            breaking,
            details,
            release
        );
        if (dryRun) {
            const proposed = file.replace(/CHANGELOG\.md$/, 'CHANGELOG.proposed.md');
            writeFileSync(proposed, reformatted, 'utf8');
            logger.info(`[DRY-RUN] Wrote ${proposed}`);
        } else {
            writeFileSync(file, reformatted, 'utf8');
            logger.info(`  formatted ${file}`);
        }
    }
}
