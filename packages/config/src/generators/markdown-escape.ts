/**
 * Escaping for generated markdown text that VitePress (Vue) also compiles.
 */

/** Inline code spans: a run of backticks, the content, the same run again. */
const CODE_SPAN = /(`+)([\s\S]*?)\1/g;

/**
 * Escape markdown text so Vue does not parse raw `<`/`>` as tags, leaving
 * inline code spans untouched: markdown already escapes code, and an entity
 * written there (`&lt;`) would render literally. Newlines fold to spaces;
 * with `table`, `|` is escaped everywhere (code spans included) so it never
 * splits a table cell.
 */
export function escapeMarkdownText(value: string, options: { table?: boolean } = {}): string {
    const pipe = (text: string) => (options.table ? text.replace(/\|/g, '\\|') : text);
    const prose = (text: string) =>
        pipe(text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'));
    let out = '';
    let last = 0;
    for (const match of value.matchAll(CODE_SPAN)) {
        out += prose(value.slice(last, match.index));
        out += pipe(match[0]);
        last = match.index + match[0].length;
    }
    out += prose(value.slice(last));
    return out.replace(/\r?\n/g, ' ');
}
