/** JSON-Schema/config-file combined markdown reference renderer. */

import type { Schema } from 'untyped';

import { sanitizeText } from '@deltabox/toolchain/shared/utils';

import { metaOf } from '../schema.js';
import type { RenderConfigFileOptions, RenderMarkdownOptions } from '../types/index.js';
import { flattenBaseJsonSchema } from './json.js';
import {
    annotationLines,
    exampleLines,
    frontmatterLines,
    remarksLines,
    requiredLine,
} from './markdown-helpers.js';
import { anchorTag, slugAnchor } from './markdown-links.js';
/** A JSON Schema (draft 2020-12) node as produced by `z.toJSONSchema`. */
interface JsonSchemaJson {
    type?: string | string[];
    properties?: Record<string, JsonSchemaJson>;
    required?: string[] | boolean;
    default?: unknown;
    description?: string;
    enum?: unknown[];
    const?: unknown;
    anyOf?: JsonSchemaJson[];
    oneOf?: JsonSchemaJson[];
    $ref?: string;
    items?: JsonSchemaJson;
    additionalProperties?: JsonSchemaJson | boolean;
    $defs?: Record<string, JsonSchemaJson>;
    deprecated?: boolean;
    deprecationMessage?: string;
    example?: string | string[];
    since?: string;
    see?: string | string[];
    remarks?: string;
    experimental?: boolean;
    alpha?: boolean;
    beta?: boolean;
    /** A hand-written TypeScript type for values JSON Schema cannot express. */
    tsType?: string;
}

/** The `$defs` key a `$ref` points at. */
function refNameOf(node: JsonSchemaJson): string | undefined {
    return node.$ref ? (node.$ref.split('/').pop() ?? undefined) : undefined;
}

/** Resolve a `$ref` against the schema's `$defs` (a no-op for inline nodes). */
function resolveJsonRef(
    node: JsonSchemaJson,
    defs: Record<string, JsonSchemaJson>
): JsonSchemaJson {
    const name = refNameOf(node);
    return name && defs[name] ? defs[name]! : node;
}

function jsonLiteral(value: unknown): string {
    return typeof value === 'string' ? `'${value}'` : String(value);
}

/** Resolve metadata from a node, its `$ref`, or its union members. */
function jsonNodeMeta(
    node: JsonSchemaJson,
    defs: Record<string, JsonSchemaJson>
): {
    required?: boolean;
    deprecated?: boolean;
    deprecationMessage?: string;
    example?: string | string[];
    since?: string;
    see?: string | string[];
    remarks?: string;
    experimental?: boolean;
    alpha?: boolean;
    beta?: boolean;
} {
    const resolved = resolveJsonRef(node, defs);
    let required = node.required === true || resolved.required === true ? true : undefined;
    let deprecated = node.deprecated ?? resolved.deprecated;
    let deprecationMessage = node.deprecationMessage ?? resolved.deprecationMessage;
    let example = node.example ?? resolved.example;
    let since = node.since ?? resolved.since;
    let see = node.see ?? resolved.see;
    let remarks = node.remarks ?? resolved.remarks;
    let experimental = node.experimental ?? resolved.experimental;
    let alpha = node.alpha ?? resolved.alpha;
    let beta = node.beta ?? resolved.beta;
    const variants = [
        ...(resolved.anyOf ?? node.anyOf ?? []),
        ...(resolved.oneOf ?? node.oneOf ?? []),
    ];
    for (const variant of variants) {
        const target = resolveJsonRef(variant, defs);
        required ??= variant.required === true || target.required === true ? true : undefined;
        deprecated ??= variant.deprecated ?? target.deprecated;
        deprecationMessage ??= variant.deprecationMessage ?? target.deprecationMessage;
        example ??= variant.example ?? target.example;
        since ??= variant.since ?? target.since;
        see ??= variant.see ?? target.see;
        remarks ??= variant.remarks ?? target.remarks;
        experimental ??= variant.experimental ?? target.experimental;
        alpha ??= variant.alpha ?? target.alpha;
        beta ??= variant.beta ?? target.beta;
    }
    return {
        ...(required !== undefined ? { required } : {}),
        ...(deprecated !== undefined ? { deprecated } : {}),
        ...(deprecationMessage !== undefined ? { deprecationMessage } : {}),
        ...(example !== undefined ? { example } : {}),
        ...(since !== undefined ? { since } : {}),
        ...(see !== undefined ? { see } : {}),
        ...(remarks !== undefined ? { remarks } : {}),
        ...(experimental !== undefined ? { experimental } : {}),
        ...(alpha !== undefined ? { alpha } : {}),
        ...(beta !== undefined ? { beta } : {}),
    };
}

/**
 * The `- **Type**` label for a node. Named **objects** keep their type name (and
 * are expanded below); everything else (enums, unions, arrays, primitives) is
 * rendered structurally so nested options are readable without the type table.
 */
function jsonTypeLabel(node: JsonSchemaJson, defs: Record<string, JsonSchemaJson>): string {
    if (typeof node.tsType === 'string' && node.tsType.trim()) return node.tsType;
    if (node.$ref) {
        const resolved = resolveJsonRef(node, defs);
        if (resolved.properties || resolved.anyOf || resolved.oneOf) return refNameOf(node)!;
        return jsonTypeLabel(resolved, defs);
    }
    if (node.const !== undefined) return jsonLiteral(node.const);
    if (Array.isArray(node.enum) && node.enum.length > 0) {
        return node.enum.map(jsonLiteral).join(' | ');
    }
    const variants = node.anyOf ?? node.oneOf;
    if (variants && variants.length > 0) {
        return variants.map(variant => jsonTypeLabel(variant, defs)).join(' | ');
    }
    // An inline object (with `properties`) is documented by its fields below.
    if (node.properties) return 'object';
    const types = Array.isArray(node.type) ? node.type : node.type ? [node.type] : [];
    if (types.includes('array')) return `Array<${jsonTypeLabel(node.items ?? {}, defs)}>`;
    if (types.includes('object')) {
        const additional = node.additionalProperties;
        if (additional && additional !== true) {
            return `Record<string, ${jsonTypeLabel(additional, defs)}>`;
        }
        return 'Record<string, unknown>';
    }
    if (types.length === 0) return 'unknown';
    return types.map(type => (type === 'integer' ? 'number' : type)).join(' | ');
}

/**
 * The nested fields to document under a node: an object's properties, the
 * merged properties of the object member(s) of a union, or an array item's
 * properties — resolving `$ref`s so named sub-schemas expand inline. A named
 * type is expanded only once per section (tracked in `seen`) so repeated
 * references don't duplicate whole blocks.
 */
function jsonChildFields(
    node: JsonSchemaJson,
    defs: Record<string, JsonSchemaJson>,
    seen: Set<string>
): { properties: Record<string, JsonSchemaJson>; required: string[] } {
    const name = refNameOf(node);
    if (name) {
        if (seen.has(name)) return { properties: {}, required: [] };
        seen.add(name);
    }
    const resolved = resolveJsonRef(node, defs);
    // An external type (eg. a tool's own config type) is rendered by name; do
    // not expand its internal fields in the reference docs.
    if (node.tsType || resolved.tsType) return { properties: {}, required: [] };
    if (resolved.properties) {
        return {
            properties: resolved.properties,
            required: Array.isArray(resolved.required) ? resolved.required : [],
        };
    }
    const variants = resolved.anyOf ?? resolved.oneOf;
    if (variants) {
        const properties: Record<string, JsonSchemaJson> = {};
        const required = new Set<string>();
        for (const variant of variants) {
            const child = jsonChildFields(variant, defs, seen);
            Object.assign(properties, child.properties);
            for (const key of child.required) required.add(key);
        }
        return { properties, required: [...required] };
    }
    const types = Array.isArray(resolved.type)
        ? resolved.type
        : resolved.type
          ? [resolved.type]
          : [];
    if (types.includes('array') && resolved.items)
        return jsonChildFields(resolved.items, defs, seen);
    return { properties: {}, required: [] };
}

function renderJsonField(
    key: string,
    node: JsonSchemaJson,
    level: string,
    defs: Record<string, JsonSchemaJson>,
    seen: Set<string>,
    required: boolean,
    options: RenderConfigFileOptions,
    pathParts: string[] = []
): string[] {
    const resolved = resolveJsonRef(node, defs);
    const meta = jsonNodeMeta(node, defs);
    const fullPath = [...pathParts, key];
    const lines = [
        anchorTag(`option-${slugAnchor(fullPath.join('.'))}`),
        '',
        `${level} \`${key}\``,
    ];
    const requiredLineText = requiredLine(required || meta.required === true, options);
    if (requiredLineText) lines.push(requiredLineText);
    lines.push(`- **Type**: \`${jsonTypeLabel(node, defs)}\``);
    lines.push(...annotationLines(meta, options));
    const fallback = node.default ?? resolved.default;
    if (fallback !== undefined) lines.push(`- **Default**: \`${JSON.stringify(fallback)}\``);
    const description = sanitizeText(node.description ?? resolved.description ?? '');
    if (description) lines.push('', description);
    lines.push(...remarksLines(meta.remarks, options));
    if (options.includeExamples !== false) lines.push(...exampleLines(meta.example));
    const children = jsonChildFields(node, defs, seen);
    // Markdown headings only go to `######` (h6); deeper nesting keeps h6 rather
    // than emitting a literal `#######`.
    const childLevel = level.length < 6 ? `${level}#` : level;
    for (const [childKey, childNode] of Object.entries(children.properties)) {
        lines.push(
            '',
            ...renderJsonField(
                childKey,
                childNode,
                childLevel,
                defs,
                seen,
                children.required.includes(childKey),
                options,
                fullPath
            )
        );
    }
    return lines;
}

function renderJsonFields(
    node: JsonSchemaJson,
    level: string,
    defs: Record<string, JsonSchemaJson>,
    seen: Set<string>,
    options: RenderConfigFileOptions
): string[] {
    const lines: string[] = [];
    const required = Array.isArray(node.required) ? node.required : [];
    for (const [key, child] of Object.entries(node.properties ?? {})) {
        lines.push(
            '',
            ...renderJsonField(key, child, level, defs, seen, required.includes(key), options, [])
        );
    }
    return lines;
}

/**
 * Render a single markdown reference for a config **file** (no environment-var
 * language): one `## \`key\`` section per schema, with its fields, types,
 * defaults and descriptions. Named sub-schemas (`$defs`) are resolved and
 * expanded inline, so nested options (`ci.changelog.versioning.target`, ...) are
 * documented too. This is what a `dbx.config.ts`-style reference is generated from.
 */
export function renderConfigSectionsMarkdown(
    scopes: Record<string, Schema>,
    options: RenderConfigFileOptions & RenderMarkdownOptions = {}
): string {
    const title = options.title ?? 'Configuration';
    const parts: string[] = [
        ...frontmatterLines(options, title, options.outline ?? [2, 3, 4]),
        `# ${title}`,
        '',
    ];
    if (options.intro) parts.push(options.intro, '');
    for (const [key, schema] of Object.entries(scopes)) {
        const json = schema as unknown as JsonSchemaJson;
        const defs = json.$defs ?? {};
        // A Zod JSON Schema roots named objects at a `$ref` into `$defs`.
        const resolved = resolveJsonRef(json, defs);
        // Flatten the base group the same way the per-scope renderer and the
        // JSON Schema generator do, so the combined reference has one shape.
        const node = flattenBaseJsonSchema(
            resolved as unknown as Record<string, unknown>,
            options.baseGroup,
            defs as unknown as Record<string, Record<string, unknown>>
        ) as unknown as JsonSchemaJson;
        const meta = metaOf(node as unknown as Schema);
        parts.push(`## \`${key}\``, '');
        if (meta?.description) parts.push(meta.description, '');
        const required = requiredLine(meta?.required === true, options);
        if (required) parts.push(required, '');
        const annotations = annotationLines(meta ?? {}, options);
        if (annotations.length > 0) parts.push(...annotations, '');
        const remarks = remarksLines(meta?.remarks, options);
        if (remarks.length > 0) parts.push(...remarks, '');
        if (options.includeExamples !== false) {
            const examples = exampleLines(meta?.example);
            if (examples.length > 0) parts.push(...examples, '');
        }
        parts.push(...renderJsonFields(node, '###', defs, new Set<string>(), options), '');
    }
    const content = `${parts.join('\n').trim()}\n`;
    return options.onContent?.(content) ?? content;
}
