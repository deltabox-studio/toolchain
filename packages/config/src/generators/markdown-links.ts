/** Markdown table escaping, anchors and link resolution for generated docs. */

/** Lowercase slug for explicit anchors and internal links. */
export function slugAnchor(value: string): string {
    return value
        .toLowerCase()
        .replace(/`/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

/** Escape a markdown table cell value (`|` and newlines). */
export function escapeTableCell(value: string): string {
    return value.replace(/\r?\n/g, ' ').replace(/\|/g, '\\|');
}

/** Explicit HTML anchor target inserted before a heading or row. */
export function anchorTag(id: string): string {
    return `<a id="${id}"></a>`;
}

/** Build a markdown link with inline-code label. */
export function codeLink(label: string, href: string): string {
    return `[\`${label}\`](${href})`;
}

/**
 * Replace inline-code tokens in text with links when the token has a target.
 * Tokens are matched inside backticks so prose is not accidentally rewritten.
 */
export function linkifyCodeTokens(text: string, links: Record<string, string>): string {
    if (!text || Object.keys(links).length === 0) return text;
    return text.replace(/`([^`\n]+)`/g, (match, token: string) => {
        const target = links[token] ?? links[token.trim()];
        return target ? codeLink(token, target) : match;
    });
}

/**
 * Format a TypeScript-ish type expression, linking each known type identifier.
 * Returned text is safe inside markdown tables (pipes escaped in code spans).
 */
export function formatTypeWithLinks(
    type: string | undefined,
    links: Record<string, string>,
    options: { tableCell?: boolean } = {}
): string {
    const value = type?.trim() || 'unknown';
    const tableCell = options.tableCell !== false;
    const wholeTarget = links[value];
    if (wholeTarget) return codeLink(value, wholeTarget);

    const parts = value.split(/([A-Za-z_$][A-Za-z0-9_$]*)/g);
    const out: string[] = [];
    let raw = '';
    const flushRaw = (): void => {
        if (!raw) return;
        if (raw.trim() === '') {
            out.push(raw);
        } else {
            const escaped = tableCell ? escapeTableCell(raw) : raw;
            out.push('`' + escaped + '`');
        }
        raw = '';
    };

    for (const part of parts) {
        if (!part) continue;
        const target = /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(part) ? links[part] : undefined;
        if (target) {
            flushRaw();
            out.push(codeLink(part, target));
        } else {
            raw += part;
        }
    }
    flushRaw();
    return out.join('');
}

/** Linkify comma-separated type names in a `Throws:` type list. */
export function formatTypeListWithLinks(
    value: string | readonly string[],
    links: Record<string, string>
): string {
    const list: readonly string[] = typeof value === 'string' ? value.split(',') : value;
    return list
        .map(item => formatTypeWithLinks(String(item).trim(), links, { tableCell: false }))
        .join(', ');
}
