/** Dprint -> Oxfmt config discovery and mapping used by sync + migration. */

import fs from 'node:fs';
import path from 'node:path';

type Json = Record<string, any>;

const DPRINT_FILES = ['dprint.json', 'dprint.jsonc', '.dprint.json'] as const;

/** Locate a dprint config. */
export function findDprintConfig(cwd: string): { file: string; config: Json } | undefined {
    for (const name of DPRINT_FILES) {
        const file = path.join(cwd, name);
        if (!fs.existsSync(file)) continue;
        const raw = fs
            .readFileSync(file, 'utf-8')
            .replace(/^\uFEFF/, '')
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .replace(/(^|[^:])\/\/.*$/gm, '$1')
            .replace(/,(\s*[}\]])/g, '$1');
        try {
            return { file, config: JSON.parse(raw) as Json };
        } catch {
            // fall through to the next candidate
        }
    }
    return undefined;
}

/** Map a dprint config to Oxfmt options. */
export function mapDprintToOxfmt(dprint: Json): { oxfmt: Json; unmapped: string[] } {
    const oxfmt: Json = {};
    const ts = dprint.typescript ?? {};

    if (typeof dprint.lineWidth === 'number') oxfmt.printWidth = dprint.lineWidth;
    if (typeof dprint.indentWidth === 'number') oxfmt.tabWidth = dprint.indentWidth;
    if (typeof dprint.useTabs === 'boolean') oxfmt.useTabs = dprint.useTabs;
    if (dprint.newLineKind === 'lf' || dprint.newLineKind === 'crlf')
        oxfmt.endOfLine = dprint.newLineKind;

    if (ts.quoteStyle)
        oxfmt.singleQuote =
            String(ts.quoteStyle).includes('Single') || ts.quoteStyle === 'alwaysSingle';
    if (ts.semiColons) oxfmt.semi = ts.semiColons !== 'asi';
    if (ts.trailingCommas) {
        oxfmt.trailingComma =
            ts.trailingCommas === 'always' ? 'all' : ts.trailingCommas === 'never' ? 'none' : 'es5';
    }

    const unmapped: string[] = [];
    const known = ['lineWidth', 'indentWidth', 'useTabs', 'newLineKind', 'typescript', 'plugins'];
    for (const key of Object.keys(dprint)) {
        if (!known.includes(key)) unmapped.push(`dprint section: ${key}`);
    }
    if (Array.isArray(dprint.plugins) && dprint.plugins.length)
        unmapped.push('plugins (Oxfmt has built-in equivalents for common cases)');
    return { oxfmt, unmapped };
}

/** Read a dprint config and map it to Oxfmt options. */
export function deriveDprintOxfmt(
    cwd: string
): { oxfmt: Json; unmapped: string[]; file: string } | undefined {
    const found = findDprintConfig(cwd);
    if (!found) return undefined;
    return { ...mapDprintToOxfmt(found.config), file: found.file };
}
