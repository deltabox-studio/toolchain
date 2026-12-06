/** A literal template token-to-value map (eg. `DBX_NONCE` -> the nonce). */
export type StringTokenValues = Record<string, string | number | boolean | null | undefined>;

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
