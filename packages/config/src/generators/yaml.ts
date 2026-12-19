/** YAML frontmatter scalar helpers shared by the markdown generators. */

const YAML_INDICATORS = new Set([
    '-',
    '?',
    ':',
    ',',
    '[',
    ']',
    '{',
    '}',
    '#',
    '&',
    '*',
    '!',
    '|',
    '>',
    "'",
    '"',
    '%',
    '@',
    '`',
]);

const YAML_AMBIGUOUS_SCALAR =
    /^(?:~|null|true|false|yes|no|on|off|\.?nan|[-+]?\.?inf|\d{4}-\d{2}-\d{2}(?:[Tt ].*)?|[+-]?(?:(?:\d[\d_]*\.?[\d_]*|\.[\d_]+)(?:e[+-]?\d+)?|0x[0-9a-f_]+|0o[0-7_]+))$/i;

/**
 * Render a string as a YAML frontmatter scalar. Plain-safe values stay
 * unquoted; anything that would break or change meaning in plain YAML (for
 * example a `:` followed by whitespace/end, a `#` comment, leading indicators,
 * or ambiguous booleans/numbers) is emitted as a JSON double-quoted scalar,
 * which is also valid YAML.
 */
export function yamlScalar(value: string): string {
    const needsQuotes =
        value === '' ||
        value.trim() !== value ||
        YAML_INDICATORS.has(value[0]!) ||
        YAML_AMBIGUOUS_SCALAR.test(value) ||
        /:(\s|$)/.test(value) ||
        /(^|\s)#/.test(value) ||
        /[\r\n\t]/.test(value);
    return needsQuotes ? JSON.stringify(value) : value;
}
