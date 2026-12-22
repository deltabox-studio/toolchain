/** Markdown code block and code-group tab helpers. */

import type { ConfigDocsCodeExample } from '../types/index.js';

export function escapeFence(code: string): string {
    const runs = code.match(/`+/g) ?? [];
    const longest = runs.reduce((max, run) => Math.max(max, run.length), 0);
    return '`'.repeat(Math.max(3, longest + 1));
}

export function codeBlock(language: string, code: string, label?: string): string {
    const fence = escapeFence(code);
    const info = label ? `${language} [${label}]` : language;
    return `${fence}${info}\n${code.trimEnd()}\n${fence}`;
}

export function codeExamplesSection(examples: ConfigDocsCodeExample[]): string {
    if (examples.length === 0) return '';
    if (examples.length === 1) {
        const example = examples[0]!;
        return codeBlock(example.language, example.code);
    }
    const blocks = examples
        .map(example =>
            codeBlock(example.language, example.code, example.label ?? example.language)
        )
        .join('\n\n');
    return `::: code-group\n\n${blocks}\n\n:::`;
}
