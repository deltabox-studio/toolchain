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

/** Look up a link target without walking the object prototype chain. */
export function linkTargetOf(links: Record<string, string>, token: string): string | undefined {
    if (!Object.prototype.hasOwnProperty.call(links, token)) return undefined;
    const target = links[token];
    return typeof target === 'string' && target ? target : undefined;
}

/** Copy own string link entries into a prototype-free map. */
export function copyLinks(links?: Record<string, string>): Record<string, string> {
    const out = Object.create(null) as Record<string, string>;
    if (!links || typeof links !== 'object') return out;
    for (const [token, target] of Object.entries(links)) {
        if (typeof target === 'string' && target) out[token] = target;
    }
    return out;
}

/**
 * Replace inline-code tokens in text with links when the token has a target.
 * Tokens are matched inside backticks so prose is not accidentally rewritten.
 */
export function linkifyCodeTokens(text: string, links: Record<string, string>): string {
    if (!text || Object.keys(links).length === 0) return text;
    return text.replace(/`([^`\n]+)`/g, (match, token: string) => {
        const target = linkTargetOf(links, token) ?? linkTargetOf(links, token.trim());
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
    const wholeTarget = linkTargetOf(links, value);
    if (wholeTarget) return codeLink(value, wholeTarget);

    const parts = value.split(/([A-Za-z_$][A-Za-z0-9_$]*)/g);
    const out: string[] = [];
    let raw = '';
    const flushRaw = (): void => {
        if (!raw) return;
        const match = /^(\s*)([\s\S]*?)(\s*)$/.exec(raw);
        const leading = match?.[1] ?? '';
        const core = match?.[2] ?? '';
        const trailing = match?.[3] ?? '';
        if (leading) out.push(leading);
        if (core) {
            const escaped = tableCell ? escapeTableCell(core) : core;
            out.push('`' + escaped + '`');
        }
        if (trailing) out.push(trailing);
        raw = '';
    };

    for (const part of parts) {
        if (!part) continue;
        const target = /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(part)
            ? linkTargetOf(links, part)
            : undefined;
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

function splitTypeList(value: string): string[] {
    const items: string[] = [];
    let current = '';
    let depth = 0;
    let quote: string | undefined;
    let escaped = false;
    for (const char of value) {
        if (quote) {
            current += char;
            if (escaped) escaped = false;
            else if (char === '\\') escaped = true;
            else if (char === quote) quote = undefined;
            continue;
        }
        if (char === '"' || char === "'" || char === '`') {
            quote = char;
            current += char;
            continue;
        }
        if (char === '(' || char === '[' || char === '{' || char === '<') {
            depth += 1;
        } else if (char === ')' || char === ']' || char === '}' || char === '>') {
            depth = Math.max(0, depth - 1);
        } else if (char === ',' && depth === 0) {
            if (current.trim()) items.push(current.trim());
            current = '';
            continue;
        }
        current += char;
    }
    if (current.trim()) items.push(current.trim());
    return items;
}

/** Linkify comma-separated type names in a `Throws:` type list. */
export function formatTypeListWithLinks(
    value: string | readonly string[],
    links: Record<string, string>
): string {
    const list: readonly string[] = typeof value === 'string' ? splitTypeList(value) : value;
    return list
        .map(item => formatTypeWithLinks(String(item).trim(), links, { tableCell: false }))
        .join(', ');
}
