import fs from 'node:fs';

/**
 * Strip JSONC comments + trailing commas. String-aware, so glob patterns such as
 * `**\/*\/dist` (which contain `/*`) are never mistaken for comments.
 */
export function stripJsonc(input: string): string {
    let out = '';
    let inString = false;
    let quote = '';
    for (let i = 0; i < input.length; i++) {
        const ch = input[i] as string;
        if (inString) {
            out += ch;
            if (ch === '\\') {
                out += input[i + 1] ?? '';
                i++;
            } else if (ch === quote) {
                inString = false;
            }
            continue;
        }
        if (ch === '"' || ch === "'") {
            inString = true;
            quote = ch;
            out += ch;
            continue;
        }
        if (ch === '/' && input[i + 1] === '/') {
            while (i < input.length && input[i] !== '\n') i++;
            continue;
        }
        if (ch === '/' && input[i + 1] === '*') {
            i += 2;
            while (i < input.length && !(input[i] === '*' && input[i + 1] === '/')) i++;
            i++;
            continue;
        }
        out += ch;
    }
    return out.replace(/,(\s*[}\]])/g, '$1');
}

/** Read and parse a JSON/JSONC file (BOM-tolerant). */
export function readJsonc(file: string): Record<string, any> {
    const text = fs.readFileSync(file, 'utf-8').replace(/^\uFEFF/, '');
    return JSON.parse(stripJsonc(text)) as Record<string, any>;
}
