import { readFileSync, writeFileSync } from 'node:fs';

import { capitalize, sanitizeText } from '@deltabox/toolchain/shared/utils';

export { capitalize };
import { logger } from '@deltabox/toolchain/shared/node';

import type {
    ChangelogGroupConfig,
    ChangelogGroupContext,
    ChangelogGroupHidden,
    ChangelogGroupOrder,
    ChangelogGroupsContext,
    ChangelogGroupsSetting,
    ChangelogGroupTitle,
    GroupedItem,
    GroupedRule,
    ParsedCommit,
} from '../types/index.js';
import {
    detailsEnabled,
    renderCommitDetails,
    renderDetails,
    type ResolvedDetails,
} from './details.js';
import { hasCompleteGitHistory, readCommit } from './git.js';

const RULE_TITLES: Record<string, string> = {
    feat: 'New features',
    fix: 'Bug fixes',
    refactor: 'Refactors',
    docs: 'Documentation',
    style: 'Styles',
    chore: 'Chores',
    test: 'Tests',
    perf: 'Performance',
    build: 'Build system',
    ci: 'CI',
    revert: 'Reverts',
    breaking: 'Breaking Changes',
};

const RULE_ORDER = [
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
];

export function ruleTitle(type: string): string {
    return RULE_TITLES[type] ?? RULE_TITLES[type.toLowerCase()] ?? 'Other changes';
}

/** Parse a Conventional-Commits subject into its parts. */
export function parseCcSubject(subject: string): ParsedCommit {
    const match = /^([a-zA-Z][a-zA-Z0-9]*)(\(([^)]*)\))?(!)?:\s*(.*)$/.exec(subject);
    if (!match) return { type: 'chore', breaking: false, rest: subject };
    return {
        type: match[1]!.toLowerCase(),
        scope: match[3]?.trim() || undefined,
        breaking: Boolean(match[4]),
        rest: match[5] ?? '',
    };
}

interface GroupSpec {
    type: string;
    title?: ChangelogGroupTitle;
    order?: ChangelogGroupOrder;
    hidden?: ChangelogGroupHidden;
    index: number;
}

function resolveGroupsSetting(
    setting: ChangelogGroupsSetting | undefined,
    context: ChangelogGroupsContext
): Exclude<ChangelogGroupsSetting, (...args: never[]) => unknown> | undefined {
    if (typeof setting === 'function') {
        const next = setting(context);
        return typeof next === 'function' ? undefined : next;
    }
    return setting;
}

function groupSpecs(
    setting: Exclude<ChangelogGroupsSetting, (...args: never[]) => unknown> | undefined
): GroupSpec[] {
    if (!setting) return [];
    if (Array.isArray(setting)) {
        const specs: GroupSpec[] = [];
        for (const [index, entry] of setting.entries()) {
            if (typeof entry === 'string') {
                specs.push({ type: entry.toLowerCase(), index });
                continue;
            }
            if (!entry || typeof entry !== 'object' || !entry.type) continue;
            specs.push({
                type: entry.type.toLowerCase(),
                ...(entry.title !== undefined ? { title: entry.title } : {}),
                ...(entry.order !== undefined ? { order: entry.order } : {}),
                ...(entry.hidden !== undefined ? { hidden: entry.hidden } : {}),
                index,
            });
        }
        return specs;
    }
    if (typeof setting !== 'object') return [];
    const specs: GroupSpec[] = [];
    for (const [index, [type, value]] of Object.entries(setting).entries()) {
        const config: ChangelogGroupConfig =
            value === false
                ? { hidden: true }
                : value === true || value === undefined || value === null
                  ? {}
                  : typeof value === 'string'
                    ? { title: value }
                    : value;
        specs.push({
            type: type.toLowerCase(),
            ...(config.title !== undefined ? { title: config.title } : {}),
            ...(config.order !== undefined ? { order: config.order } : {}),
            ...(config.hidden !== undefined ? { hidden: config.hidden } : {}),
            index,
        });
    }
    return specs;
}

function resolveTitle(
    value: ChangelogGroupTitle | undefined,
    context: ChangelogGroupContext
): string {
    if (typeof value === 'function') {
        const title = value(context);
        return typeof title === 'string' && title.length > 0 ? title : context.defaultTitle;
    }
    return value ?? context.defaultTitle;
}

function resolveOrder(
    value: ChangelogGroupOrder | undefined,
    fallback: number,
    context: ChangelogGroupContext
): number {
    const order = typeof value === 'function' ? value(context) : value;
    return typeof order === 'number' && Number.isFinite(order) ? order : fallback;
}

function resolveHidden(
    value: ChangelogGroupHidden | undefined,
    context: ChangelogGroupContext
): boolean {
    return typeof value === 'function' ? Boolean(value(context)) : value === true;
}

function defaultOrder(type: string): number {
    const index = RULE_ORDER.indexOf(type);
    return index === -1 ? RULE_ORDER.length : index;
}

/** Group a list of parsed commits by CC rule, then by scope. */
export function groupItems(items: GroupedItem[], setting?: ChangelogGroupsSetting): GroupedRule[] {
    const rules = new Map<string, GroupedRule>();
    for (const item of items) {
        const { parsed } = item;
        // An explicit `breaking` value from the configured detector wins over
        // the raw `!` in the subject: `breaking: false` (or a custom matcher
        // that does not match) must keep a `fix!:` item under Bug fixes.
        const type = (item.breaking ?? parsed.breaking) ? 'breaking' : parsed.type;
        const rule =
            rules.get(type) ??
            ({ type, title: ruleTitle(type), ungrouped: [], scopes: new Map() } as GroupedRule);
        if (parsed.scope) {
            const bucket = rule.scopes.get(parsed.scope) ?? [];
            bucket.push(item);
            rule.scopes.set(parsed.scope, bucket);
        } else {
            rule.ungrouped.push(item);
        }
        rules.set(type, rule);
    }

    const types = [...rules.keys()];
    const context = { types, items };
    const specs = groupSpecs(resolveGroupsSetting(setting, context));
    const entries: { rule: GroupedRule; order: number; seq: number }[] = [];
    const configured = new Set<string>();
    let maxOrder = -1;
    for (const spec of specs) {
        if (configured.has(spec.type)) continue;
        const rule = rules.get(spec.type);
        if (!rule) continue;
        configured.add(spec.type);
        const groupItemsList = [...rule.ungrouped, ...[...rule.scopes.values()].flat()];
        const groupContext: ChangelogGroupContext = {
            ...context,
            type: spec.type,
            defaultTitle: ruleTitle(spec.type),
            index: spec.index,
            groupItems: groupItemsList,
        };
        const order = resolveOrder(spec.order, spec.index, groupContext);
        maxOrder = Math.max(maxOrder, order);
        if (resolveHidden(spec.hidden, groupContext)) continue;
        entries.push({
            rule: { ...rule, title: resolveTitle(spec.title, groupContext) },
            order,
            seq: spec.index,
        });
    }

    const remaining = types
        .filter(type => !configured.has(type))
        .sort((a, b) => defaultOrder(a) - defaultOrder(b));
    for (const [index, type] of remaining.entries()) {
        const rule = rules.get(type)!;
        entries.push({
            rule,
            order: maxOrder + 1 + defaultOrder(type),
            seq: specs.length + index,
        });
    }

    return entries.sort((a, b) => a.order - b.order || a.seq - b.seq).map(entry => entry.rule);
}

export function renderGroups(groups: GroupedRule[], details?: ResolvedDetails): string {
    if (groups.length === 0) return '- No description provided.';
    const sections: string[] = [];
    for (const rule of groups) {
        const lines: string[] = [];
        lines.push(`### ${rule.title}`);
        for (const item of rule.ungrouped) {
            lines.push(...renderItemEntry(item, details));
        }
        for (const [scope, scopeItems] of rule.scopes) {
            lines.push('');
            lines.push(`#### ${scopeTitle(scope)}`);
            for (const item of scopeItems) {
                lines.push(...renderItemEntry(item, details));
            }
        }
        let section = lines.join('\n');
        if (details?.enabled) {
            const count =
                rule.ungrouped.length +
                [...rule.scopes.values()].reduce((total, items) => total + items.length, 0);
            let title: string | undefined;
            let expanded = false;
            let applies = false;
            if (rule.type === 'breaking' && details.breaking.enabled) {
                title = details.breaking.title ?? '**BREAKING CHANGES**';
                expanded = details.breaking.expanded === true;
                applies = detailsEnabled(details.breaking, count);
            } else if (
                details.types.enabled &&
                (!details.types.list || details.types.list.includes(rule.type))
            ) {
                title = details.types.title ?? rule.title;
                expanded = details.types.expanded === true;
                applies = detailsEnabled(details.types, count);
            }
            // The summary already names the section, so drop the duplicate
            // heading from the collapsible body.
            const content = lines.slice(1).join('\n').trim();
            if (title !== undefined && content && applies) {
                section = renderDetails(title, content, expanded);
            }
        }
        sections.push(section);
    }
    return sections.join('\n\n');
}

/** Render one commit item, folding its description into the commit collapsible. */
function renderItemEntry(item: GroupedItem, details?: ResolvedDetails): string[] {
    if (item.bodyParagraphs.length === 0) return [item.text];
    const body = renderParagraphs(item.bodyParagraphs);
    if (
        details?.enabled &&
        details.descriptions.enabled &&
        detailsEnabled(details.descriptions, item.bodyParagraphs.length)
    ) {
        return renderCommitDetails(
            item.text,
            body.join('\n'),
            details.descriptions.expanded === true
        );
    }
    return [item.text, ...body];
}

/** Whether a paragraph is a Markdown table (header, delimiter and rows). */
export function isMarkdownTable(paragraph: string[]): boolean {
    return paragraph.length >= 2 && paragraph.every(line => line.trimStart().startsWith('|'));
}

/**
 * Render description paragraphs as nested bullets (continuations indented under
 * the bullet). Markdown tables stay standalone blocks instead of being flattened
 * into one long bullet; two leading spaces keep them attached to the commit's
 * list item while still letting Markdown parse them as a table.
 */
export function renderParagraphs(paragraphs: string[][]): string[] {
    const lines: string[] = [];
    let afterTable = false;
    for (const paragraph of paragraphs) {
        const [first, ...rest] = paragraph;
        if (!first) continue;
        if (isMarkdownTable(paragraph)) {
            if (lines.length > 0) lines.push('');
            lines.push(...paragraph.map(line => `  ${line}`));
            afterTable = true;
            continue;
        }
        if (afterTable) {
            lines.push('');
            afterTable = false;
        }
        lines.push(`  - ${first}`);
        lines.push(...rest.map(line => `    ${line}`));
    }
    return lines;
}

function scopeTitle(scope: string): string {
    return scope.charAt(0).toUpperCase() + scope.slice(1);
}

/**
 * Split a changelog bullet's trailing inline content (after the commit credit
 * suffix `([#<hash>](<url>) by <author>)` and an optional `(fixes ...)` block)
 * into a description, so it can be nested under the commit like the rest.
 */
export function splitInlineDescription(rest: string): { main: string; inline: string } {
    const idx = rest.lastIndexOf('([#');
    if (idx === -1) return { main: rest, inline: '' };
    const tail = rest.slice(idx);
    const match = /^(\(\[#[^\]]+\]\([^)]*\) by [^)]*\)\)?)(?:\(fixes [^)]*\)\)?)?/.exec(tail);
    if (!match) return { main: rest, inline: '' };
    const consumed = match[0] ?? '';
    return {
        main: rest.slice(0, idx) + consumed,
        inline: rest.slice(idx + consumed.length).trim(),
    };
}

const LIST_ITEM = /^(?:[-*+]|\d+[.)])\s+(.*)$/;
const FENCE = /^(```|~~~)/;
/** A Markdown table delimiter row (`| --- | :---: |`). */
const TABLE_DELIMITER = /^\|?(?:\s*:?-{2,}:?\s*\|)+\s*$/;

/** Whether the line at `index` starts a Markdown table (header + delimiter). */
function isTableStart(lines: string[], index: number): boolean {
    const header = lines[index]?.trim() ?? '';
    const delimiter = lines[index + 1]?.trim() ?? '';
    return header.startsWith('|') && TABLE_DELIMITER.test(delimiter);
}

/** Tag-like sequences outside inline code spans. */
const TAG_LIKE = /<\/?([A-Za-z][A-Za-z0-9-]*)(?:\s[^<>]*)?\/?>/g;

function escapeTags(text: string): string {
    return text.replace(TAG_LIKE, match => `&lt;${match.slice(1, -1)}&gt;`);
}

/**
 * Escape HTML/Vue-like tags in commit text.
 *
 * VitePress compiles Markdown as Vue SFCs, so a raw `<Group>` in a generated
 * changelog would be parsed as an unclosed element and fail the docs build.
 * Inline code spans keep their content verbatim, and Markdown autolinks
 * (`<https://...>`), email-ish placeholders and ordinary comparisons are left
 * alone because they do not look like tags.
 */
export function escapeMarkdownHtml(text: string): string {
    let out = '';
    let index = 0;
    const codeSpans = /(`+)([\s\S]*?)\1/g;
    for (let match = codeSpans.exec(text); match; match = codeSpans.exec(text)) {
        out += escapeTags(text.slice(index, match.index));
        out += match[0];
        index = match.index + match[0].length;
    }
    return out + escapeTags(text.slice(index));
}

/**
 * Split a commit body into description paragraphs and conventional footers
 * (`KEY: value` lines), skipping issue-only lines. Each list item becomes its
 * own paragraph and hard-wrapped lines are unwrapped, so the rendered
 * description reads as sentences instead of being cut off mid-line. Blank lines
 * separate paragraphs; fenced code blocks are preserved verbatim.
 */
export function formatBody(body: string): string[][] {
    const paragraphs: string[][] = [];
    let current: string[] = [];
    let fence: string[] | undefined;
    // A footer (`BREAKING CHANGE: ...`) can wrap over several lines; keep
    // appending until the next blank line instead of splitting it mid-sentence.
    let inFooter = false;

    const flush = (): void => {
        if (current.length === 0) return;
        paragraphs.push([escapeMarkdownHtml(current.join(' '))]);
        current = [];
    };

    const lines = body.split('\n');
    for (let index = 0; index < lines.length; index += 1) {
        const raw = lines[index]!;
        const trimmed = sanitizeText(raw.trim());

        if (fence) {
            fence.push(raw.replace(/\s+$/, ''));
            if (FENCE.test(trimmed)) {
                paragraphs.push(fence);
                fence = undefined;
            }
            continue;
        }
        if (!trimmed) {
            flush();
            inFooter = false;
            continue;
        }
        if (FENCE.test(trimmed)) {
            flush();
            inFooter = false;
            fence = [raw.replace(/\s+$/, '')];
            continue;
        }
        // A Markdown table is kept as one multi-line paragraph: joining the rows
        // with spaces (the normal hard-wrap behavior) would destroy the table.
        if (isTableStart(lines, index)) {
            flush();
            inFooter = false;
            const table: string[] = [];
            while (index < lines.length) {
                const row = sanitizeText(lines[index]!.trim());
                if (!row.startsWith('|')) break;
                table.push(escapeMarkdownHtml(row));
                index += 1;
            }
            index -= 1;
            if (table.length >= 2) paragraphs.push(table);
            else current.push(...table);
            continue;
        }
        // Issue-only lines (already captured in the commit's "(fixes ...)" suffix).
        const withoutIssueRefs = trimmed.replace(
            /(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\b\s*:?\s*#\d+\s*[,;]?\s*/gi,
            ''
        );
        if (!withoutIssueRefs.trim()) continue;
        // Conventional footers: `BREAKING CHANGE: ...`, `Reviewed-by: ...`, ... Only
        // known footer tokens are treated as footers so a sentence like
        // "Revamp the js SDK: ..." isn't misread as one.
        const footer =
            /^(BREAKING CHANGE|Reviewed-by|Signed-off-by|Co-authored-by|Acked-by|Co-developed-by|Helped-by|Reported-by|Suggested-by|Tested-by|Cc):\s+(.+)$/i.exec(
                trimmed
            );
        if (footer && !/^(http|https)\b/.test(trimmed)) {
            flush();
            current = [`**${(footer[1] ?? '').trim()}:** ${(footer[2] ?? '').trim()}`];
            inFooter = true;
            continue;
        }
        const listItem = LIST_ITEM.exec(trimmed);
        if (listItem) {
            flush();
            inFooter = false;
            const text = (listItem[1] ?? '').trim();
            if (text) current = [text];
            continue;
        }
        if (inFooter) {
            current.push(trimmed);
            continue;
        }
        current.push(trimmed);
    }
    if (fence) paragraphs.push(fence);
    flush();
    return paragraphs;
}

function canonicalCommitUrl(repo: string, hash: string): string {
    return `https://github.com/${repo}/commit/${hash}`;
}

function canonicalIssueUrl(repo: string, number: string): string {
    return `https://github.com/${repo}/issues/${number}`;
}

/** Whether a hex ref resolves to a commit in this repository. */
function isCommitHash(hash: string): boolean {
    if (readCommit(hash) ?? readCommit(hash.slice(0, 7))) return true;
    // A shallow clone (or a missing git history) cannot resolve every commit a
    // changelog references. A ref containing a hex letter is never an issue
    // number, so keep it as a commit instead of leaving it unlinked.
    return !hasCompleteGitHistory() && /[a-f]/i.test(hash);
}

/** Whether a link points at the current repository (not an upstream/other repo). */
function isCurrentRepoUrl(url: string, repo: string): boolean {
    try {
        const parsed = new URL(url, 'https://github.com');
        if (parsed.hostname.toLowerCase() !== 'github.com') return false;
        const path = parsed.pathname.toLowerCase();
        const prefix = `/${repo.toLowerCase()}`;
        return path === prefix || path.startsWith(`${prefix}/`);
    } catch {
        return false;
    }
}

/**
 * Normalize `[#hash](url)` and raw `#hash` refs to the canonical commit link.
 * A hex link that does not resolve to a commit is left alone: a 6+ digit issue
 * number (`#123456`) is also valid hex and must stay an issue link. Links to
 * another repository are never rewritten.
 */
function formatHashLinks(line: string, repo: string): string {
    const linked = line.replace(
        /\[(#[0-9a-fA-F]{6,40})\]\(([^)]*)\)/g,
        (match, text: string, url: string) => {
            if (!isCurrentRepoUrl(url, repo)) return match;
            const hash = text.replace('#', '');
            if (!url.includes('/commit/') && !isCommitHash(hash)) return match;
            const short = hash.slice(0, 7);
            return `[#${short}](${canonicalCommitUrl(repo, short)})`;
        }
    );
    return linked.replace(
        /(^|[^\w[/=&#])#([0-9a-fA-F]{7,40})(?![0-9a-fA-F])(?=[)\].,;:\s]|$)/g,
        (match, pre: string, hash: string) => {
            if (!isCommitHash(hash)) return match;
            const short = hash.slice(0, 7);
            return `${pre}[#${short}](${canonicalCommitUrl(repo, short)})`;
        }
    );
}

/**
 * Normalize `[#N ...](url)` and raw `#N` issue refs to the canonical issue link.
 * A commit URL is left alone: a numeric-only short hash (`#4033009`) is a valid
 * issue number, but it was already resolved as a commit by {@link formatHashLinks}.
 */
function formatIssueLinks(line: string, repo: string): string {
    const linked = line.replace(
        /\[#(\d+)(?=[ \]])(?:[^\]]*)\]\(([^)]*)\)/g,
        (match, number: string, url: string) => {
            if (url.includes('/commit/') || !isCurrentRepoUrl(url, repo)) return match;
            return `[#${number}](${canonicalIssueUrl(repo, number)})`;
        }
    );
    return linked.replace(
        /(^|[^\w[/=&#])#(\d+)(?=[)\].,;:\s]|$)/g,
        (_match, pre: string, number: string) =>
            `${pre}[#${number}](${canonicalIssueUrl(repo, number)})`
    );
}

/** Bold the `BREAKING CHANGE:` marker unless it is already bold. */
function formatBreakingLabel(line: string): string {
    return line.replace(
        /(\*\*)?\b(BREAKING[ -]CHANGE):(\*\*)?/g,
        (match, open: string | undefined, label: string, close: string | undefined) =>
            open && close ? match : `**${label}:**`
    );
}

export function formatLine(line: string, repo: string | undefined): string {
    const withBreaking = formatBreakingLabel(line);
    if (!repo) return withBreaking;
    let out = formatHashLinks(withBreaking, repo);
    out = formatIssueLinks(out, repo);
    return out;
}

/** Format every commit line in a changelog file (all versions, in place). */
export function formatChangelogFile(file: string, repo: string | undefined): void {
    const content = readFileSync(file, 'utf8');
    let fence: string | undefined;
    const formatted = content
        .split('\n')
        .map(line => {
            const trimmed = line.trim();
            if (fence) {
                if (trimmed.startsWith(fence)) fence = undefined;
                return line;
            }
            const open = /^(```|~~~)/.exec(trimmed);
            if (open) {
                fence = open[1];
                return line;
            }
            return /^\s*[-*+]\s+/.test(line)
                ? formatLine(escapeMarkdownHtml(line), repo)
                : formatLine(line, repo);
        })
        .join('\n');
    if (formatted !== content) {
        writeFileSync(file, formatted, 'utf8');
        logger.info(`  formatted ${file}`);
    }
}
