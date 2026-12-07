import type {
    MappedShorthandPath,
    PathHead,
    PathLeaf,
    SplitPathSegments,
} from '../types/utility.js';

/** A literal template token-to-value map (eg. `DBX_NONCE` -> the nonce). */
export type StringTokenValues = Record<string, string | number | boolean | null | undefined>;

/** The head (everything before the last dot) of a dotted path. */
export function pathHead<Source extends string, Leaf extends string = string>(
    source: Source
): PathHead<Source, Leaf> {
    const index = source.lastIndexOf('.');
    return (index === -1 ? source : source.slice(0, index)) as PathHead<Source, Leaf>;
}

/** The leaf (everything after `head.`, or the last dot) of a dotted path. */
export function pathLeaf<Source extends string, Head extends string = string>(
    source: Source,
    head?: Head
): PathLeaf<Source, Head> {
    const prefix = head ? `${head}.` : '';
    const value =
        prefix && source.startsWith(prefix)
            ? source.slice(prefix.length)
            : source.slice(source.lastIndexOf('.') + 1);
    return value as PathLeaf<Source, Head>;
}

/** Split a dotted path into `[head, leaf]` (the type-level equivalent of SplitPathSegments). */
export function splitPathSegments<
    Source extends string,
    Head extends string = string,
    Leaf extends string = string,
>(source: Source, head?: Head): SplitPathSegments<Source, Head, Leaf> {
    const resolvedHead = (head ?? pathHead(source)) as Head;
    const leaf = pathLeaf(source, resolvedHead) as unknown as Leaf;
    return [resolvedHead, leaf] as SplitPathSegments<Source, Head, Leaf>;
}

/**
 * Build the single-entry shorthand map for a dotted path:
 * `shorthandPath('deltabox.toolchain.sync', 'deltabox.toolchain')` ->
 * `{ sync: 'deltabox.toolchain.sync' }`.
 *
 * Passing the same value as both `source` and `head` produces the identity map
 * used by non-dotted ids (eg. view containers).
 */
export function shorthandPath<
    Source extends string,
    Head extends string,
    TSimplify extends boolean = true,
>(source: Source, head: Head): MappedShorthandPath<Source, Head, TSimplify> {
    const leaf = pathLeaf(source, head) as PathLeaf<Source, Head>;
    return { [leaf]: source } as unknown as MappedShorthandPath<Source, Head, TSimplify>;
}

/**
 * Replace literal tokens in a template string.
 *
 * Webview HTML uses plain tokens such as `DBX_NONCE` / `DBX_STYLE_HOME`
 * (without braces, which would be interpreted by CSS/HTML formatters). Tokens
 * with `undefined` values are left in place so callers can fill them in later;
 * longer tokens are replaced first so one token may be a prefix of another.
 */
export function replaceStringTokens(template: string, tokens: StringTokenValues): string {
    const entries = Object.entries(tokens)
        .filter(([, value]) => value !== undefined)
        .sort(([left], [right]) => right.length - left.length);
    let result = template;
    for (const [token, value] of entries) {
        result = result.replaceAll(token, String(value));
    }
    return result;
}
