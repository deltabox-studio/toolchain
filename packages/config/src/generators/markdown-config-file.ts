/** JSON-Schema/config-file combined markdown reference renderer. */

import type { Schema } from 'untyped';

import { sanitizeText } from '@deltabox/toolchain/shared/utils';

import { localRefName } from '../convert/meta.js';
import { metaOf } from '../schema.js';
import type { RenderConfigFileOptions, RenderMarkdownOptions } from '../types/index.js';
import { flattenBaseJsonSchema } from './json.js';
import {
    annotationLines,
    exampleLines,
    formatJsonDefault,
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
    allOf?: JsonSchemaJson[];
    $ref?: string;
    items?: JsonSchemaJson | JsonSchemaJson[];
    prefixItems?: JsonSchemaJson[];
    additionalItems?: JsonSchemaJson | boolean;
    additionalProperties?: JsonSchemaJson | boolean;
    $defs?: Record<string, JsonSchemaJson>;
    deprecated?: boolean | string;
    deprecationMessage?: string;
    example?: string | string[] | null;
    since?: string;
    see?: string | string[];
    remarks?: string;
    experimental?: boolean;
    alpha?: boolean;
    beta?: boolean;
    secret?: boolean;
    writeOnly?: boolean;
    /** A hand-written TypeScript type for values JSON Schema cannot express. */
    tsType?: string;
}

/** The `$defs` key a `$ref` points at. */
function refNameOf(node: JsonSchemaJson): string | undefined {
    if (typeof node.$ref !== 'string') return undefined;
    return localRefName(node.$ref) ?? node.$ref.split('/').pop() ?? undefined;
}

/** Follow local `$ref` aliases with cycle/unresolved protection. */
function resolveJsonRef(
    node: JsonSchemaJson,
    defs: Record<string, JsonSchemaJson>
): JsonSchemaJson {
    let current = node;
    const seen = new Set<string>();
    while (typeof current.$ref === 'string') {
        const name = refNameOf(current);
        if (!name || seen.has(name)) return current;
        if (!Object.prototype.hasOwnProperty.call(defs, name)) return current;
        const target = defs[name];
        if (!target || typeof target !== 'object') return current;
        seen.add(name);
        current = target;
    }
    return current;
}

function jsonLiteral(value: unknown): string {
    if (typeof value === 'string') {
        return `'${value
            .replace(/\\/g, '\\\\')
            .replace(/'/g, "\\'")
            .replace(/\r/g, '\\r')
            .replace(/\n/g, '\\n')
            .replace(/\t/g, '\\t')}'`;
    }
    if (value === null) return 'null';
    if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') {
        return String(value);
    }
    try {
        return (
            JSON.stringify(value, (_key, item: unknown) =>
                typeof item === 'bigint' ? item.toString() : item
            ) ?? String(value)
        );
    } catch {
        return String(value);
    }
}

/** Resolve metadata from a node, its `$ref`, or its union members. */
function jsonNodeMeta(
    node: JsonSchemaJson,
    defs: Record<string, JsonSchemaJson>
): {
    required?: boolean;
    deprecated?: boolean | string;
    deprecationMessage?: string;
    example?: string | string[] | null;
    since?: string;
    see?: string | string[];
    remarks?: string;
    experimental?: boolean;
    alpha?: boolean;
    beta?: boolean;
} {
    const resolved = resolveJsonRef(node, defs);
    const pick = <T>(
        key:
            | 'required'
            | 'deprecated'
            | 'deprecationMessage'
            | 'example'
            | 'since'
            | 'see'
            | 'remarks'
            | 'experimental'
            | 'alpha'
            | 'beta'
    ): T | undefined => {
        const own = (node as unknown as Record<string, unknown>)[key];
        const inherited = (resolved as unknown as Record<string, unknown>)[key];
        return (own !== undefined ? own : inherited) as T | undefined;
    };
    let required = node.required === true || resolved.required === true ? true : undefined;
    let deprecated = pick<boolean | string>('deprecated');
    let deprecationMessage = pick<string>('deprecationMessage');
    let example = pick<string | string[] | null>('example');
    let since = pick<string>('since');
    let see = pick<string | string[]>('see');
    let remarks = pick<string>('remarks');
    let experimental = pick<boolean>('experimental');
    let alpha = pick<boolean>('alpha');
    let beta = pick<boolean>('beta');
    const variants = [
        ...(Array.isArray(resolved.anyOf) ? resolved.anyOf : []),
        ...(Array.isArray(resolved.oneOf) ? resolved.oneOf : []),
        ...(Array.isArray(node.anyOf) ? node.anyOf : []),
        ...(Array.isArray(node.oneOf) ? node.oneOf : []),
    ];
    for (const variant of variants) {
        if (!variant || typeof variant !== 'object') continue;
        const target = resolveJsonRef(variant, defs);
        required ??= variant.required === true || target.required === true ? true : undefined;
        deprecated ??= variant.deprecated ?? target.deprecated;
        deprecationMessage ??= variant.deprecationMessage ?? target.deprecationMessage;
        example ??= variant.example !== undefined ? variant.example : target.example;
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
function jsonTypeLabel(
    node: JsonSchemaJson,
    defs: Record<string, JsonSchemaJson>,
    seen: Set<string> = new Set()
): string {
    if (typeof node.tsType === 'string' && node.tsType.trim()) return node.tsType;
    if (node.$ref) {
        const name = refNameOf(node);
        if (!name || seen.has(name) || !Object.prototype.hasOwnProperty.call(defs, name)) {
            return name ?? 'unknown';
        }
        const target = resolveJsonRef(node, defs);
        if (target === node || target.$ref) return name;
        const resolved = target;
        if (resolved.properties || resolved.anyOf || resolved.oneOf || resolved.allOf) {
            return name;
        }
        return jsonTypeLabel(resolved, defs, new Set([...seen, name]));
    }
    if (node.const !== undefined) return jsonLiteral(node.const);
    if (Array.isArray(node.enum) && node.enum.length > 0) {
        return node.enum.map(jsonLiteral).join(' | ');
    }
    const variants = Array.isArray(node.anyOf)
        ? node.anyOf
        : Array.isArray(node.oneOf)
          ? node.oneOf
          : undefined;
    if (variants && variants.length > 0) {
        return variants
            .filter(
                (variant): variant is JsonSchemaJson =>
                    Boolean(variant) && typeof variant === 'object'
            )
            .map(variant => jsonTypeLabel(variant, defs, seen))
            .filter(Boolean)
            .join(' | ');
    }
    if (Array.isArray(node.allOf) && node.allOf.length > 0) {
        const parts = node.allOf.map(variant => jsonTypeLabel(variant, defs, seen));
        return [...new Set(parts)].join(' & ');
    }
    const types = Array.isArray(node.type) ? node.type : node.type ? [node.type] : [];
    if (types.length > 0) {
        return types
            .map(type => {
                if (type === 'array') {
                    const tuple = (items: JsonSchemaJson[], rest: unknown): string => {
                        const values = items.map(item => jsonTypeLabel(item, defs, seen));
                        if (rest === false) return `[${values.join(', ')}]`;
                        if (rest && typeof rest === 'object') {
                            values.push(
                                `...Array<${jsonTypeLabel(rest as JsonSchemaJson, defs, seen)}>`
                            );
                        } else if (rest !== undefined) {
                            values.push('...unknown[]');
                        }
                        return `[${values.join(', ')}]`;
                    };
                    if (Array.isArray(node.prefixItems) && node.prefixItems.length > 0) {
                        const hasRest = Object.prototype.hasOwnProperty.call(node, 'items');
                        return tuple(node.prefixItems, hasRest ? node.items : true);
                    }
                    if (Array.isArray(node.items)) {
                        const hasRest = Object.prototype.hasOwnProperty.call(
                            node,
                            'additionalItems'
                        );
                        return tuple(node.items, hasRest ? node.additionalItems : true);
                    }
                    return `Array<${jsonTypeLabel((node.items as JsonSchemaJson | undefined) ?? {}, defs, seen)}>`;
                }
                if (type === 'object') {
                    if (node.properties) return 'object';
                    const additional = node.additionalProperties;
                    if (additional && additional !== true) {
                        return `Record<string, ${jsonTypeLabel(additional, defs, seen)}>`;
                    }
                    return 'Record<string, unknown>';
                }
                return type === 'integer' ? 'number' : type;
            })
            .join(' | ');
    }
    if (node.properties) return 'object';
    return 'unknown';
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
    if (resolved.$ref) return { properties: {}, required: [] };
    // An external type (eg. a tool's own config type) is rendered by name; do
    // not expand its internal fields in the reference docs.
    if (node.tsType || resolved.tsType) return { properties: {}, required: [] };
    const properties: Record<string, JsonSchemaJson> = {};
    const required = new Set<string>();
    if (resolved.properties) {
        Object.assign(properties, resolved.properties);
        for (const key of Array.isArray(resolved.required) ? resolved.required : []) {
            required.add(key);
        }
    }
    const variants = [
        ...(Array.isArray(resolved.allOf) ? resolved.allOf : []),
        ...(Array.isArray(resolved.anyOf) ? resolved.anyOf : []),
        ...(Array.isArray(resolved.oneOf) ? resolved.oneOf : []),
    ];
    for (const variant of variants) {
        const child = jsonChildFields(variant, defs, seen);
        Object.assign(properties, child.properties);
        for (const key of child.required) required.add(key);
    }
    if (Object.keys(properties).length > 0) {
        return { properties, required: [...required] };
    }
    const types = Array.isArray(resolved.type)
        ? resolved.type
        : resolved.type
          ? [resolved.type]
          : [];
    if (types.includes('array') && resolved.items && !Array.isArray(resolved.items))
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
    const secret =
        node.secret === true ||
        resolved.secret === true ||
        node.writeOnly === true ||
        resolved.writeOnly === true;
    const ownDefault = Object.prototype.hasOwnProperty.call(node, 'default')
        ? node.default
        : undefined;
    const resolvedDefault = Object.prototype.hasOwnProperty.call(resolved, 'default')
        ? resolved.default
        : undefined;
    const fallback = ownDefault !== undefined ? ownDefault : resolvedDefault;
    if (fallback !== undefined && !secret) {
        lines.push(`- **Default**: ${formatJsonDefault(fallback)}`);
    }
    const rawDescription =
        typeof node.description === 'string' && node.description
            ? node.description
            : typeof resolved.description === 'string'
              ? resolved.description
              : '';
    const description = sanitizeText(rawDescription);
    if (description) lines.push('', description);
    lines.push(...remarksLines(meta.remarks, options));
    if (options.includeExamples !== false && !secret) {
        lines.push(...exampleLines(meta.example));
    }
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
        const rawDefs = json && typeof json === 'object' ? json.$defs : undefined;
        const defs =
            rawDefs && typeof rawDefs === 'object' && !Array.isArray(rawDefs)
                ? rawDefs
                : ({} as Record<string, JsonSchemaJson>);
        // A Zod JSON Schema roots named objects at a `$ref` into `$defs`.
        const resolved = resolveJsonRef(json, defs);
        // Flatten the base group the same way the per-scope renderer and the
        // JSON Schema generator do, so the combined reference has one shape.
        const node = flattenBaseJsonSchema(
            resolved as unknown as Record<string, unknown>,
            options.baseGroup,
            defs as unknown as Record<string, Record<string, unknown>>,
            options.flatten
        ) as unknown as JsonSchemaJson;
        const meta = metaOf(node as unknown as Schema);
        parts.push(`## \`${key}\``, '');
        if (typeof meta?.description === 'string' && meta.description) {
            parts.push(meta.description, '');
        }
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
