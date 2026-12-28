/** Shared render helpers for config markdown output. */

import { sanitizeText } from '@deltabox/toolchain/shared/utils';

import type {
    CliFlagOptions,
    ConfigGroup,
    GenerateMarkdownOptions,
    RenderMarkdownOptions,
} from '../types/index.js';
import { cliFlagLabel } from './cli.js';
import { anchorTag, formatTypeWithLinks, slugAnchor } from './markdown-links.js';
import { yamlScalar } from './yaml.js';

/** Format a JSON-ish default value as an inline code span for markdown prose. */
export function formatJsonDefault(value: unknown): string {
    let text: string;
    try {
        text =
            JSON.stringify(value, (_key, item: unknown) =>
                typeof item === 'bigint' ? item.toString() : item
            ) ?? String(value);
    } catch {
        text = String(value);
    }
    text = text.replace(/\r?\n/g, ' ');
    if (text.includes('`')) return '`` ' + text.replace(/``/g, '` `') + ' ``';
    return `\`${text}\``;
}

/** Format a config default value for markdown tables/lines. */
export function formatDefault(value: unknown): string {
    if (value === undefined) return '-';
    let text: string;
    if (Array.isArray(value)) {
        text = value.map(item => stringifyDefaultItem(item)).join(',');
    } else if (typeof value === 'object' && value !== null) {
        try {
            text =
                JSON.stringify(value, (_key, item: unknown) =>
                    typeof item === 'bigint' ? item.toString() : item
                ) ?? 'null';
        } catch {
            text = String(value);
        }
    } else {
        text = String(value);
    }
    text = text.replace(/\r?\n/g, ' ');
    if (text.includes('`')) return '`` ' + text.replace(/``/g, '` `') + ' ``';
    return `\`${text}\``;
}

function stringifyDefaultItem(value: unknown): string {
    if (typeof value === 'string') return value;
    if (value === null || typeof value !== 'object') return String(value);
    try {
        return JSON.stringify(value) ?? String(value);
    } catch {
        return String(value);
    }
}
export interface SchemaNode {
    type?: string | string[];
    properties?: Record<string, SchemaNode>;
    required?: string[] | boolean;
    default?: unknown;
    envDefault?: unknown;
    description?: string;
    env?: string;
    envName?: string;
    envPath?: string;
    envAliases?: string[];
    cliFlag?: string;
    cliFlagShort?: string;
    tsType?: string;
    secret?: boolean;
    public?: boolean;
    deprecated?: boolean;
    deprecationMessage?: string;
    example?: string | string[];
    since?: string;
    see?: string | string[];
    remarks?: string;
    experimental?: boolean;
    alpha?: boolean;
    beta?: boolean;
}

export interface RenderOptions extends CliFlagOptions {
    useFlags?: boolean;
    baseGroup?: ConfigGroup;
    /** Link targets for referenced types/options in descriptions. */
    links?: Record<string, string>;
    includeEnv?: boolean;
    includeCli?: boolean;
    includeRequired?: boolean;
    includeDeprecated?: boolean;
    includeExamples?: boolean;
    includeSince?: boolean;
    includeSee?: boolean;
    includeRemarks?: boolean;
    includeExperimental?: boolean;
    includeAlpha?: boolean;
    includeBeta?: boolean;
}

/** Normalize `example` metadata into a list of strings. */
export function exampleList(example: unknown): string[] {
    if (example === undefined || example === null) return [];
    const values = Array.isArray(example) ? example : [example];
    return values.map(value => sanitizeText(String(value))).filter(Boolean);
}

/** The `- **Deprecated**` list item, with an optional message. */
export function deprecatedLine(deprecated: unknown, message?: unknown): string | undefined {
    if (deprecated === undefined || deprecated === false) return undefined;
    const text =
        typeof deprecated === 'string'
            ? sanitizeText(deprecated.trim())
            : typeof message === 'string'
              ? sanitizeText(message.trim())
              : '';
    return text ? `- **Deprecated**: ${text}` : '- **Deprecated**';
}

/** The `**Example(s):**` block (each example on its own line). */
export function exampleLines(example: unknown): string[] {
    const examples = exampleList(example);
    if (examples.length === 0) return [];
    return [
        '',
        '**Example(s):**',
        '',
        ...examples.flatMap((value, i) => (i ? ['', value] : [value])),
    ];
}

export interface NodeAnnotations {
    deprecated?: boolean | string;
    deprecationMessage?: string;
    since?: string;
    see?: string | string[];
    remarks?: string;
    experimental?: boolean;
    alpha?: boolean;
    beta?: boolean;
}

export type AnnotationOptions = Pick<
    RenderOptions,
    | 'includeRequired'
    | 'includeDeprecated'
    | 'includeExamples'
    | 'includeSince'
    | 'includeSee'
    | 'includeRemarks'
    | 'includeExperimental'
    | 'includeAlpha'
    | 'includeBeta'
>;

/** The `- **Required**` item (rendered above `- **Type**`). */
export function requiredLine(required: boolean, opts: AnnotationOptions): string | undefined {
    return opts.includeRequired !== false && required ? '- **Required**' : undefined;
}

/** The list items rendered between `- **Type**` and the description. */
export function annotationLines(meta: NodeAnnotations, opts: AnnotationOptions): string[] {
    const lines: string[] = [];
    if (opts.includeDeprecated !== false) {
        const deprecated = deprecatedLine(meta.deprecated, meta.deprecationMessage);
        if (deprecated) lines.push(deprecated);
    }
    if (opts.includeSince !== false && typeof meta.since === 'string' && meta.since.trim()) {
        lines.push(`- **Since**: ${sanitizeText(meta.since.trim())}`);
    }
    if (opts.includeSee !== false) {
        for (const link of exampleList(meta.see)) lines.push(`- **See**: ${link}`);
    }
    if (opts.includeExperimental !== false && meta.experimental) lines.push('- **Experimental**');
    if (opts.includeAlpha !== false && meta.alpha) lines.push('- **Alpha**');
    if (opts.includeBeta !== false && meta.beta) lines.push('- **Beta**');
    return lines;
}

/** The `**Remarks:**` block (rendered after the description). */
export function remarksLines(remarks: unknown, opts: AnnotationOptions): string[] {
    if (opts.includeRemarks === false) return [];
    const text = typeof remarks === 'string' ? sanitizeText(remarks.trim()) : '';
    if (!text) return [];
    return ['', '**Remarks:**', '', ...text.split('\n')];
}

export function renderNode(
    schema: SchemaNode,
    title: string,
    level: string,
    opts: RenderOptions,
    pathParts: string[] = []
): string[] {
    const lines: string[] = [];
    if (pathParts.length > 0) {
        lines.push(anchorTag(`option-${slugAnchor(pathParts.join('.'))}`), '');
    }
    lines.push(`${level} ${title}`);
    const envName =
        typeof schema.envName === 'string'
            ? schema.envName
            : typeof schema.env === 'string'
              ? schema.env
              : undefined;
    if (opts.includeEnv !== false && envName) lines.push(`- **Env**: \`${envName}\``);
    const envAliases = Array.isArray(schema.envAliases)
        ? schema.envAliases.filter(alias => typeof alias === 'string' && alias !== '')
        : [];
    if (opts.includeEnv !== false && envAliases.length > 0) {
        lines.push(`- **Env aliases**: ${envAliases.map(alias => `\`${alias}\``).join(', ')}`);
    }
    if (opts.includeCli !== false && typeof schema.cliFlag === 'string') {
        lines.push(`- **CLI**: \`${schema.cliFlag}\``);
    }
    const required = requiredLine(
        schema.required === true ||
            (Array.isArray((schema as { tags?: unknown }).tags) &&
                (schema as { tags: unknown[] }).tags.includes('@required')),
        opts
    );
    if (required) lines.push(required);
    const typeLabel =
        schema.tsType ??
        (Array.isArray(schema.type) ? schema.type.join(' | ') : schema.type) ??
        'any';
    lines.push(
        `- **Type**: ${
            opts.links
                ? formatTypeWithLinks(typeLabel, opts.links, { tableCell: false })
                : `\`${typeLabel}\``
        }`
    );
    lines.push(...annotationLines(schema, opts));
    if (schema.default !== undefined && schema.secret !== true)
        lines.push(`- **Default**: ${formatJsonDefault(schema.default)}`);
    if (typeof schema.description === 'string' && schema.description) {
        lines.push('', sanitizeText(schema.description));
    }
    lines.push(...remarksLines(schema.remarks, opts));
    if (opts.includeExamples !== false) lines.push(...exampleLines(schema.example));
    // Objects carry their own description/annotations too; render them before
    // the child fields (matching the JSON-Schema reference renderer).
    if (schema.type === 'object' && schema.properties) {
        lines.push(...renderFields(schema, `${level}#`, opts, pathParts));
    }
    return lines;
}

export function renderFields(
    schema: SchemaNode,
    level: string,
    opts: RenderOptions,
    pathParts: string[] = []
): string[] {
    const lines: string[] = [];
    for (const [key, child] of Object.entries(schema.properties ?? {})) {
        const flagEnv = child.cliFlag ?? child.envName ?? child.env;
        const title = opts.useFlags && flagEnv ? cliFlagLabel(flagEnv, opts) : `\`${key}\``;
        lines.push('', ...renderNode(child, title, level, opts, [...pathParts, key]));
    }
    return lines;
}

export function frontmatterLines(
    options: RenderMarkdownOptions,
    title: string,
    outline: number[]
): string[] {
    const value = options.frontmatter;
    if (value === false) return [];
    const body =
        typeof value === 'function'
            ? value({ options: options as GenerateMarkdownOptions })
            : typeof value === 'string'
              ? value
              : `title: ${yamlScalar(title)}\noutline: ${JSON.stringify(outline)}`;
    return ['---', ...body.split('\n'), '---', ''];
}

/** Render the markdown reference for a single scope (base + grouped configs). */
