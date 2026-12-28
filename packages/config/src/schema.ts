/**
 * Zod -> untyped bridge.
 *
 * Turns a Zod config schema (the single source of truth) into the "untyped"
 * JSON Schema model that untyped's `generateTypes` / `resolveSchema` consume.
 * The lowering uses Zod's public `toJSONSchema` as the intermediate: every leaf
 * carries its JSON Schema type info plus the env metadata echoed from
 * `.meta()` (`env`, `scope`, `secret`, `public`, `required`, `description`).
 */

import type { Schema } from 'untyped';
import { type ZodType, z } from 'zod';

import {
    canonicalJsonSchemaToZod,
    configMetaOfNode,
    isScopedSchemaMap,
    isSchemaInputWrapper,
    isSchemaObjectLike,
    isZodSchemaValue,
    normalizeJsonSchemaNode,
    plainSchema,
    unwrapSchemaInput,
} from './convert/index.js';
import type {
    ConfigEngineFlatten,
    ConfigGroup,
    ConfigMeta,
    ConfigSchema,
    ConfigSchemaInput,
    ConfigSchemaMap,
    ConfigSchemaType,
    ConfigValueKind,
} from './types/index.js';
import type { SchemaConversionOptions } from './types/json-schema.js';
import type { ConfigVisibility } from './types/meta.js';
import { pruneFileHidden } from './visibility.js';

/** A JSON Schema node produced by `z.toJSONSchema`. */
interface JsonSchemaNode {
    type?: string | string[];
    properties?: Record<string, JsonSchemaNode>;
    required?: string[] | boolean;
    default?: unknown;
    defaultValue?: unknown;
    description?: string;
    enum?: string[];
    const?: unknown;
    anyOf?: JsonSchemaNode[];
    oneOf?: JsonSchemaNode[];
    $ref?: string;
    $defs?: Record<string, JsonSchemaNode>;
    items?: JsonSchemaNode;
    prefixItems?: JsonSchemaNode[];
    additionalProperties?: JsonSchemaNode | boolean;
    propertyNames?: JsonSchemaNode;
    env?: string;
    envName?: string;
    envPath?: string;
    envAliases?: string[];
    path?: string;
    cliFlag?: string;
    cliFlagShort?: string;
    cli?: false | Record<string, unknown>;
    cliCommand?: false | Record<string, unknown>;
    envExpose?: boolean;
    cliExpose?: boolean;
    docs?: ConfigMeta['docs'];
    typeName?: string;
    id?: string;
    scope?: string;
    secret?: ConfigVisibility;
    public?: ConfigVisibility;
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

const TS_TYPE_MAP: Record<string, string> = {
    string: 'string',
    number: 'number',
    integer: 'number',
    boolean: 'boolean',
    null: 'null',
};

/** Whether a value is a Zod schema. */
export function isZodSchema(value: unknown): value is ZodType {
    return isZodSchemaValue(value);
}

/** Whether a value is a resolved untyped schema. */
export function isSchemaType(value: unknown): value is ConfigSchemaType {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
    if (isZodSchema(value)) return false;
    return 'type' in value || 'properties' in value || 'tsType' in value || 'id' in value;
}

/** Whether a schema validates a function value. */
export function isZodFunctionSchema(value: unknown): boolean {
    return (
        isZodSchema(value) &&
        (value as { _zod?: { def?: { type?: string } } })._zod?.def?.type === 'function'
    );
}

/**
 * The handler passed to Zod's `toJSONSchema` for values JSON Schema cannot
 * represent. Functions carry a hand-written `tsType` (or fall back to `any`) so
 * the generated types/markdown stay useful while the editor JSON Schema remains
 * valid.
 */
function unrepresentableValue(ctx: {
    zodSchema: ZodType;
    path: (string | number)[];
    message: string;
}): Record<string, unknown> | 'any' {
    if (isZodFunctionSchema(ctx.zodSchema)) {
        const meta = metaOf(ctx.zodSchema);
        if (typeof meta?.tsType === 'string' && meta.tsType.trim()) {
            return {
                tsType: meta.tsType,
                ...(typeof meta.description === 'string' ? { description: meta.description } : {}),
            };
        }
    }
    return 'any';
}

/** Options for {@link toJsonSchemaSafe}. */
export interface ToJsonSchemaSafeOptions {
    target?: 'draft-2020-12' | 'draft-07' | 'draft-04' | 'openapi-3.0' | (string & {});
    /** Generate an input schema (defaults optional) or an output schema. */
    io?: 'input' | 'output';
    /** Use `'any'`/`'throw'` to skip the function-aware default handler. */
    unrepresentable?: 'throw' | 'any';
    /**
     * Keep the fields hidden from generated outputs (`secret: { file: true }`
     * or `public: { file: false }`), which are dropped by default.
     */
    keepHidden?: boolean;
}

/**
 * `z.toJSONSchema` with the function-aware `unrepresentable` handler. Zod
 * functions cannot be represented in JSON Schema, so their `.meta({ tsType })`
 * is emitted instead of throwing.
 */
export function toJsonSchemaSafe(
    schema: ZodType,
    options: ToJsonSchemaSafeOptions = {}
): JsonSchemaNode {
    const { keepHidden, ...rest } = options;
    const params = {
        target: 'draft-2020-12',
        io: 'input',
        ...rest,
        ...(options.unrepresentable
            ? { unrepresentable: options.unrepresentable }
            : { unrepresentable: unrepresentableValue }),
    } as Parameters<typeof z.toJSONSchema>[1];
    const json = z.toJSONSchema(schema, params) as JsonSchemaNode;
    return keepHidden ? json : pruneFileHidden(json);
}

function zodMetaOf(schema: ZodType, seen: Set<object>): ConfigMeta | undefined {
    if (seen.has(schema as unknown as object)) return undefined;
    seen.add(schema as unknown as object);
    const raw = (schema as ZodType & { meta?: () => unknown }).meta?.();
    const own = raw && typeof raw === 'object' ? (raw as ConfigMeta) : undefined;
    const def = (schema as unknown as { _zod?: { def?: { innerType?: unknown } } })._zod?.def;
    const inner = def?.innerType;
    const innerMeta = inner && isZodSchema(inner) ? zodMetaOf(inner as ZodType, seen) : undefined;
    if (!own && !innerMeta) return undefined;
    return { ...innerMeta, ...own } as ConfigMeta;
}

/** Read the config metadata attached to a Zod leaf or an untyped schema node. */
export function metaOf(schema: ZodType | Schema): ConfigMeta | undefined {
    if (isZodSchema(schema)) return zodMetaOf(schema, new Set());
    return configMetaOfNode(schema) as ConfigMeta | undefined;
}

/** Whether an array entry is a schema part rather than a plain default value. */
function isSchemaPartValue(value: unknown): boolean {
    return isZodSchemaValue(value) || isSchemaInputWrapper(value) || isSchemaObjectLike(value);
}

/** Convert any supported schema input into a canonical Zod schema. */
export function toZodSchema(
    schema: ConfigSchemaInput,
    options: SchemaConversionOptions = {}
): ZodType {
    const unwrapped = unwrapSchemaInput(schema);
    if (isZodSchema(unwrapped.value)) return unwrapped.value;
    const value = unwrapped.value;
    if (Array.isArray(value)) {
        if (value.every(isSchemaPartValue)) {
            return mergeZodSchemas(
                value.map(part => toZodSchema(part as ConfigSchemaInput, options))
            );
        }
        const canonical = normalizeJsonSchemaNode(plainSchema(value), {
            ...unwrapped.options,
            ...options,
        });
        return canonicalJsonSchemaToZod(canonical, { ...unwrapped.options, ...options }).schema;
    }
    if (typeof value !== 'object' || value === null) {
        if (unwrapped.format && unwrapped.format !== 'plain') {
            const canonical = normalizeJsonSchemaNode(schema, {
                ...unwrapped.options,
                ...options,
            });
            return canonicalJsonSchemaToZod(canonical, { ...unwrapped.options, ...options }).schema;
        }
        const canonical = normalizeJsonSchemaNode(plainSchema(value), {
            ...unwrapped.options,
            ...options,
        });
        return canonicalJsonSchemaToZod(canonical, { ...unwrapped.options, ...options }).schema;
    }
    const canonical = normalizeJsonSchemaNode(schema, {
        ...unwrapped.options,
        ...options,
    });
    return canonicalJsonSchemaToZod(canonical, { ...unwrapped.options, ...options }).schema;
}

function zodObjectShape(schema: ZodType): Record<string, ZodType> | undefined {
    const shape = (schema as unknown as { shape?: Record<string, ZodType> }).shape;
    return shape && typeof shape === 'object' ? shape : undefined;
}

function mergeZodSchemas(schemas: ZodType[]): ZodType {
    if (schemas.length === 1) return schemas[0]!;
    const shapes = schemas.map(zodObjectShape);
    if (shapes.every((shape): shape is Record<string, ZodType> => shape !== undefined)) {
        const merged: Record<string, ZodType> = {};
        for (const shape of shapes) Object.assign(merged, shape);
        return z.object(merged);
    }
    let merged = schemas[0]!;
    for (let index = 1; index < schemas.length; index += 1) {
        merged = z.intersection(merged, schemas[index]!);
    }
    return merged;
}

/**
 * Normalize any supported config schema input into a map of scope names to Zod
 * schemas. JSON Schema, OpenAPI, untyped and plain inputs all become Zod.
 */
export function normalizeConfigZodSchema(
    schema: ConfigSchema,
    options: SchemaConversionOptions = {}
): Record<string, ZodType> {
    const unwrapped = unwrapSchemaInput(schema);
    if (Array.isArray(unwrapped.value)) {
        const resolved = toZodSchema(schema as ConfigSchemaInput, options);
        return { [metaOf(resolved)?.id ?? 'config']: resolved };
    }
    if (!isScopedSchemaMap(schema)) {
        const resolved = toZodSchema(schema as ConfigSchemaInput, options);
        return { [metaOf(resolved)?.id ?? 'config']: resolved };
    }
    const scopes: Record<string, ZodType> = {};
    for (const [scope, value] of Object.entries(unwrapped.value as Record<string, ConfigSchema>)) {
        scopes[scope] = toZodSchema(value as ConfigSchemaInput, options);
    }
    return scopes;
}

/**
 * Convert a Zod schema, a resolved untyped schema, a JSON Schema, an OpenAPI
 * schema or a plain object/primitive to the resolved untyped representation.
 *
 * Plain values keep their value as the default (`{ port: 3000 }` -> a `port`
 * leaf with `type: 'number'` and `default: 3000`).
 */
export function toSchemaType(schema: ConfigSchemaInput): ConfigSchemaType {
    if (isZodSchema(schema)) return zodToJsonSchema(schema) as ConfigSchemaType;
    return zodToJsonSchema(toZodSchema(schema)) as ConfigSchemaType;
}

/** Normalize any supported schema shape into scoped untyped schemas. */
export function normalizeConfigSchema(schema: ConfigSchema): ConfigSchemaMap {
    const zodScopes = normalizeConfigZodSchema(schema);
    const scopes: ConfigSchemaMap = {};
    for (const [scope, zodSchema] of Object.entries(zodScopes)) {
        scopes[scope] = zodToJsonSchema(zodSchema) as ConfigSchemaType;
    }
    return scopes;
}

/** A JSON Schema node with no keys describes "anything" (`unknown`). */
function isEmptySchema(node: JsonSchemaNode | undefined): boolean {
    return !node || Object.keys(node).length === 0;
}

function quoteString(value: unknown): string {
    return `'${String(value).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
}

/**
 * Render a JSON Schema node as a TypeScript type string. Nested `$defs` are
 * referenced by name, unions become `A | B`, records become `Record<...>` and
 * object nodes without properties are inlined. Never throws.
 */
export function renderTsType(
    node: JsonSchemaNode | undefined,
    defs: Record<string, JsonSchemaNode> = {}
): string {
    if (!node || isEmptySchema(node)) return 'unknown';
    if (typeof node.tsType === 'string' && node.tsType.trim()) return node.tsType;
    if (node.$ref) {
        const name = node.$ref.split('/').pop() ?? 'unknown';
        return Object.prototype.hasOwnProperty.call(defs, name) ? name : 'unknown';
    }
    if (node.const !== undefined) {
        return typeof node.const === 'string' ? quoteString(node.const) : String(node.const);
    }
    if (Array.isArray(node.enum) && node.enum.length > 0) {
        return node.enum.map(quoteString).join(' | ');
    }
    const variants = node.anyOf ?? node.oneOf;
    if (Array.isArray(variants) && variants.length > 0) {
        return variants.map(variant => renderTsType(variant, defs)).join(' | ');
    }
    if (node.properties) {
        const required = Array.isArray(node.required) ? node.required : [];
        const members = Object.entries(node.properties).map(([key, child]) => {
            const propertyKey = /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key) ? key : JSON.stringify(key);
            return `${propertyKey}${required.includes(key) ? '' : '?'}: ${renderTsType(child, defs)}`;
        });
        return `{ ${members.join('; ')} }`;
    }
    const types = Array.isArray(node.type) ? node.type : node.type ? [node.type] : [];
    if (types.includes('array')) {
        return `Array<${renderTsType(node.items, defs)}>`;
    }
    if (types.includes('object')) {
        const additional = node.additionalProperties;
        if (additional === undefined || additional === false) return 'Record<string & {}, unknown>';
        const value =
            additional === true || isEmptySchema(additional)
                ? 'unknown'
                : renderTsType(additional, defs);
        return `Record<string & {}, ${value}>`;
    }
    if (types.length === 0) return 'unknown';
    return types.map(type => TS_TYPE_MAP[type] ?? 'unknown').join(' | ');
}

function jsonType(node: JsonSchemaNode): string {
    if (node.$ref) return 'any';
    if (node.const !== undefined) {
        return typeof node.const === 'string' ? 'string' : typeof node.const;
    }
    if (node.anyOf || node.oneOf) return 'any';
    if (node.enum) return 'string';
    if (Array.isArray(node.type)) {
        const types = [...new Set(node.type.filter(type => type !== 'null'))];
        return types.length === 1 ? types[0]! : 'any';
    }
    return node.type ?? 'unknown';
}

/** The config value kind a JSON Schema node describes, when it is distinctive. */
function jsonKind(node: JsonSchemaNode): ConfigValueKind | undefined {
    if (node.$ref) return undefined;
    if (node.const !== undefined) return 'literal';
    if (Array.isArray(node.enum) && node.enum.length > 0) return 'enum';
    if (node.anyOf || node.oneOf) return 'union';
    if (Array.isArray(node.type)) {
        const types = new Set(node.type.filter(type => type !== 'null'));
        if (types.size > 1) return 'union';
    }
    const type = Array.isArray(node.type) ? node.type.find(item => item !== 'null') : node.type;
    if (type === 'array') return node.prefixItems ? 'tuple' : 'array';
    if (type === 'object') {
        if (
            !node.properties &&
            node.additionalProperties !== undefined &&
            node.additionalProperties !== false
        ) {
            return 'record';
        }
        return node.properties ? 'object' : 'record';
    }
    if (type === undefined) return 'unknown';
    if (type === 'integer') return 'number';
    return ['string', 'number', 'boolean', 'null'].includes(type)
        ? (type as ConfigValueKind)
        : undefined;
}

/** Metadata that can be attached to a node or to the `$ref`/union it points at. */
interface NodeMeta {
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
    secret?: ConfigVisibility;
    public?: ConfigVisibility;
    scope?: string;
    tsType?: string;
    docs?: ConfigMeta['docs'];
}

function ownDef(
    defs: Record<string, JsonSchemaNode>,
    name: string | undefined
): JsonSchemaNode | undefined {
    if (!name || !Object.prototype.hasOwnProperty.call(defs, name)) return undefined;
    return defs[name];
}

/** Resolve metadata from a node, its `$ref`, or its union members. */
function nodeMeta(
    node: JsonSchemaNode | undefined,
    defs: Record<string, JsonSchemaNode> = {}
): NodeMeta {
    if (!node) return {};
    const refName = node.$ref?.split('/').pop();
    const resolved = ownDef(defs, refName);
    let required = node.required === true ? true : resolved?.required === true ? true : undefined;
    let env = node.env ?? resolved?.env;
    let envName = node.envName ?? resolved?.envName;
    let envPath = node.envPath ?? resolved?.envPath;
    let envAliases = node.envAliases ?? resolved?.envAliases;
    let pathMeta = node.path ?? resolved?.path;
    let cliFlag = node.cliFlag ?? resolved?.cliFlag;
    let cliFlagShort = node.cliFlagShort ?? resolved?.cliFlagShort;
    let cli = node.cli ?? resolved?.cli;
    let cliCommand = node.cliCommand ?? resolved?.cliCommand;
    let envExpose = node.envExpose ?? resolved?.envExpose;
    let cliExpose = node.cliExpose ?? resolved?.cliExpose;
    let typeName = node.typeName ?? resolved?.typeName;
    let id = node.id ?? resolved?.id;
    let deprecated = node.deprecated ?? resolved?.deprecated;
    let deprecationMessage = node.deprecationMessage ?? resolved?.deprecationMessage;
    let example = node.example ?? resolved?.example;
    let since = node.since ?? resolved?.since;
    let see = node.see ?? resolved?.see;
    let remarks = node.remarks ?? resolved?.remarks;
    let experimental = node.experimental ?? resolved?.experimental;
    let alpha = node.alpha ?? resolved?.alpha;
    let beta = node.beta ?? resolved?.beta;
    let secret = node.secret ?? resolved?.secret;
    let isPublic = node.public ?? resolved?.public;
    let scope = node.scope ?? resolved?.scope;
    const tsType = node.tsType ?? resolved?.tsType;
    let docs = node.docs ?? resolved?.docs;
    const variants = [
        ...(Array.isArray(node.anyOf) ? node.anyOf : []),
        ...(Array.isArray(node.oneOf) ? node.oneOf : []),
    ];
    for (const variant of variants) {
        if (!variant || typeof variant !== 'object') continue;
        const variantRef = variant.$ref?.split('/').pop();
        const variantResolved = ownDef(defs, variantRef);
        required ??=
            variant.required === true || variantResolved?.required === true ? true : undefined;
        env ??= variant.env ?? variantResolved?.env;
        envName ??= variant.envName ?? variantResolved?.envName;
        envPath ??= variant.envPath ?? variantResolved?.envPath;
        envAliases ??= variant.envAliases ?? variantResolved?.envAliases;
        pathMeta ??= variant.path ?? variantResolved?.path;
        cliFlag ??= variant.cliFlag ?? variantResolved?.cliFlag;
        cliFlagShort ??= variant.cliFlagShort ?? variantResolved?.cliFlagShort;
        cli ??= variant.cli ?? variantResolved?.cli;
        cliCommand ??= variant.cliCommand ?? variantResolved?.cliCommand;
        envExpose ??= variant.envExpose ?? variantResolved?.envExpose;
        cliExpose ??= variant.cliExpose ?? variantResolved?.cliExpose;
        typeName ??= variant.typeName ?? variantResolved?.typeName;
        id ??= variant.id ?? variantResolved?.id;
        deprecated ??= variant.deprecated ?? variantResolved?.deprecated;
        deprecationMessage ??= variant.deprecationMessage ?? variantResolved?.deprecationMessage;
        example ??= variant.example ?? variantResolved?.example;
        since ??= variant.since ?? variantResolved?.since;
        see ??= variant.see ?? variantResolved?.see;
        remarks ??= variant.remarks ?? variantResolved?.remarks;
        experimental ??= variant.experimental ?? variantResolved?.experimental;
        alpha ??= variant.alpha ?? variantResolved?.alpha;
        beta ??= variant.beta ?? variantResolved?.beta;
        secret ??= variant.secret ?? variantResolved?.secret;
        isPublic ??= variant.public ?? variantResolved?.public;
        scope ??= variant.scope ?? variantResolved?.scope;
        docs ??= variant.docs ?? variantResolved?.docs;
    }
    return {
        ...(env !== undefined ? { env } : {}),
        ...(envName !== undefined ? { envName } : {}),
        ...(envPath !== undefined ? { envPath } : {}),
        ...(envAliases !== undefined ? { envAliases } : {}),
        ...(pathMeta !== undefined ? { path: pathMeta } : {}),
        ...(cliFlag !== undefined ? { cliFlag } : {}),
        ...(cliFlagShort !== undefined ? { cliFlagShort } : {}),
        ...(cli !== undefined ? { cli } : {}),
        ...(cliCommand !== undefined ? { cliCommand } : {}),
        ...(envExpose !== undefined ? { envExpose } : {}),
        ...(cliExpose !== undefined ? { cliExpose } : {}),
        ...(typeName !== undefined ? { typeName } : {}),
        ...(id !== undefined ? { id } : {}),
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
        ...(secret !== undefined ? { secret } : {}),
        ...(isPublic !== undefined ? { public: isPublic } : {}),
        ...(scope !== undefined ? { scope } : {}),
        ...(tsType !== undefined ? { tsType } : {}),
        ...(docs !== undefined ? { docs } : {}),
    };
}

function jsonNodeToDefinition(
    node: JsonSchemaNode,
    fieldRequired = false,
    defs: Record<string, JsonSchemaNode> = {}
): unknown {
    if (node.$ref) {
        const name = node.$ref.split('/').pop() ?? 'unknown';
        const resolved = ownDef(defs, name);
        const description = node.description ?? resolved?.description;
        // A named object keeps its children so env/CLI collection and the JSON
        // Schema generator can see them, while `tsType` preserves the named
        // reference for type generation.
        if (resolved?.properties) {
            const expanded = jsonNodeToDefinition(resolved, fieldRequired, defs) as Record<
                string,
                unknown
            >;
            const expandedMeta = nodeMeta(node, defs);
            expanded.$schema = {
                ...(expanded.$schema as object | undefined),
                ...expandedMeta,
                type: 'object',
                tsType:
                    typeof expandedMeta.tsType === 'string' && expandedMeta.tsType.trim()
                        ? expandedMeta.tsType
                        : typeof resolved.tsType === 'string' && resolved.tsType.trim()
                          ? resolved.tsType
                          : name,
                ...(fieldRequired ? { tags: ['@required'] } : {}),
                ...(description ? { description } : {}),
            };
            if (node.defaultValue !== undefined) expanded.$default = node.defaultValue;
            else if (node.default !== undefined) expanded.$default = node.default;
            return expanded;
        }
        if (resolved) {
            // Non-object definitions (enums/unions/scalars) are expanded inline so
            // generated types carry the actual union instead of a dangling type name.
            const expanded = jsonNodeToDefinition(resolved, fieldRequired, defs) as Record<
                string,
                unknown
            >;
            expanded.$schema = {
                ...(expanded.$schema as object | undefined),
                ...nodeMeta(node, defs),
                ...(fieldRequired ? { tags: ['@required'] } : {}),
                ...(description ? { description } : {}),
            };
            if (node.defaultValue !== undefined) expanded.$default = node.defaultValue;
            else if (node.default !== undefined) expanded.$default = node.default;
            return expanded;
        }
        return {
            $schema: {
                type: 'any',
                tsType: name,
                ...(fieldRequired ? { tags: ['@required'] } : {}),
                ...(description ? { description } : {}),
                ...nodeMeta(node, defs),
            },
        };
    }

    if (
        typeof node.tsType === 'string' &&
        node.tsType.trim() &&
        (!node.properties || Object.keys(node.properties).length === 0)
    ) {
        return {
            $schema: {
                type: 'any',
                tsType: node.tsType,
                ...(fieldRequired ? { tags: ['@required'] } : {}),
                ...(node.description ? { description: node.description } : {}),
                ...nodeMeta(node, defs),
            },
        };
    }

    if (node.properties) {
        const out: Record<string, unknown> = fieldRequired
            ? { $schema: { tags: ['@required'] } }
            : {};
        if (node.defaultValue !== undefined) out.$default = node.defaultValue;
        else if (node.default !== undefined) out.$default = node.default;
        if (node.description) {
            out.$schema = {
                ...(out.$schema as object | undefined),
                description: node.description,
            };
        }
        // Object-level metadata (since/see/secret/env/...) must survive just like
        // it does on leaves; only spreading it for deprecated/example was a bug.
        out.$schema = {
            ...(out.$schema as object | undefined),
            ...nodeMeta(node, defs),
            ...(node.scope ? { scope: node.scope } : {}),
            ...(node.secret !== undefined ? { secret: node.secret } : {}),
            ...(node.public !== undefined ? { public: node.public } : {}),
        };
        for (const [key, child] of Object.entries(node.properties)) {
            out[key] = jsonNodeToDefinition(
                child,
                Array.isArray(node.required) && (node.required as string[]).includes(key),
                defs
            );
        }
        // A schema that also accepts arbitrary keys (`.catchall` / `.passthrough`)
        // becomes an object with an index signature in the generated interface.
        if (node.additionalProperties !== undefined && node.additionalProperties !== false) {
            out.$schema = { ...(out.$schema as object | undefined), allowExtraKeys: true };
        }
        return out;
    }

    const resolvedType = jsonType(node);
    const kind = jsonKind(node);
    const out: Record<string, unknown> = {};
    if (node.defaultValue !== undefined) out.$default = node.defaultValue;
    else if (node.default !== undefined) out.$default = node.default;
    out.$schema = {
        type: resolvedType,
        ...(kind ? { configKind: kind } : {}),
        tsType: renderTsType(node, defs),
        ...(resolvedType === 'array' ? { items: { type: jsonType(node.items ?? {}) } } : {}),
        ...(fieldRequired ? { tags: ['@required'] } : {}),
        ...(node.description ? { description: node.description } : {}),
        ...(node.env ? { env: node.env } : {}),
        ...(node.scope ? { scope: node.scope } : {}),
        ...(node.secret !== undefined ? { secret: node.secret } : {}),
        ...(node.public !== undefined ? { public: node.public } : {}),
        ...nodeMeta(node, defs),
        ...(node.defaultValue !== undefined && node.default !== undefined
            ? { envDefault: node.default }
            : {}),
    };
    return out;
}

/** Top-level JSON Schema annotations that sit beside a root `$ref`. */
function rootSiblingMeta(jsonSchema: JsonSchemaNode): Record<string, unknown> {
    const {
        $schema: _schema,
        $ref: _ref,
        $defs: _defs,
        definitions: _definitions,
        ...rest
    } = jsonSchema as Record<string, unknown>;
    return rest;
}

/** Lower a Zod config schema into an untyped definition object. */
export function zodToUntypedDefinition(zodSchema: ZodType): Record<string, unknown> {
    const jsonSchema = toJsonSchemaSafe(zodSchema);
    if (!jsonSchema) return {};
    const defs = jsonSchema.$defs ?? {};
    const refName = jsonSchema.$ref?.split('/').pop();
    const rootDef = ownDef(defs, refName);
    const root =
        rootDef !== undefined
            ? ({ ...rootDef, ...rootSiblingMeta(jsonSchema) } as JsonSchemaNode)
            : jsonSchema;
    return jsonNodeToDefinition(root, false, defs) as Record<string, unknown>;
}

/** Compile a Zod schema to a fast native parse function, falling back on error. */
export function compileZodSchema<T extends ZodType>(schema: T): T {
    try {
        return z.compile(schema) as unknown as T;
    } catch {
        return schema;
    }
}

function isObject(value: unknown): value is Record<string, unknown> {
    return value !== null && !Array.isArray(value) && typeof value === 'object';
}

function getType(value: unknown): string | undefined {
    const type = typeof value;
    if (type === 'undefined' || value === null) return undefined;
    if (Array.isArray(value)) return 'array';
    return type;
}

function joinPath(a: string, b: string, sep = '.'): string {
    return a ? `${a}${sep}${b}` : b;
}

function nonEmptyUnique(values: (string | undefined)[]): string[] {
    return [...new Set(values.filter((v): v is string => Boolean(v)))];
}

function normalizeSchema(schema: Record<string, unknown>): void {
    if (schema.type === 'array' && !('items' in schema)) {
        const raw = (schema.default as unknown[] | undefined) ?? [];
        const types = nonEmptyUnique(raw.map(i => getType(i)));
        schema.items = { type: types.length === 0 ? 'any' : types.length === 1 ? types[0] : types };
    }
    if (
        schema.default === undefined &&
        ('properties' in schema || schema.type === 'object' || schema.type === 'any')
    ) {
        const props =
            (schema.properties as Record<string, { default?: unknown }> | undefined) ?? {};
        schema.default = Object.fromEntries(
            Object.entries(props)
                .filter(([, prop]) => 'default' in prop)
                .map(([key, value]) => [key, value.default])
        );
    }
}

interface ResolveContext {
    root: Record<string, unknown>;
    cache: Map<string, unknown>;
}

function resolveUntypedNode(
    node: unknown,
    id: string,
    ctx: ResolveContext
): Record<string, unknown> {
    if (ctx.cache.has(id)) return ctx.cache.get(id) as Record<string, unknown>;
    const schemaId = `#${id.replace(/\./g, '/')}`;

    if (!isObject(node)) {
        const safeInput = Array.isArray(node) ? [...node] : node;
        const schema: Record<string, unknown> = {
            type: getType(node),
            id: schemaId,
            default: safeInput,
        };
        normalizeSchema(schema);
        ctx.cache.set(id, schema);
        return schema;
    }

    const source = (node.$schema as Record<string, unknown> | undefined) ?? {};
    const { configKind, ...rest } = source;
    const schema: Record<string, unknown> = { ...rest, id: schemaId };
    if (typeof configKind === 'string') {
        // Generation-only marker: keep it off the enumerable schema so the
        // untyped type/JSON-schema generators never emit it.
        Object.defineProperty(schema, 'configKind', {
            value: configKind,
            enumerable: false,
            configurable: true,
        });
    }
    ctx.cache.set(id, schema);
    const childKeys = Object.keys(node).filter(
        key => key !== '$resolve' && key !== '$schema' && key !== '$default'
    );
    if (childKeys.length > 0) {
        const properties: Record<string, unknown> = {};
        schema.properties = properties;
        for (const key of childKeys) {
            if (!properties[key]) {
                const child = (properties[key] = resolveUntypedNode(
                    node[key],
                    joinPath(id, key),
                    ctx
                ));
                if (Array.isArray(child.tags) && child.tags.includes('@required')) {
                    schema.required = schema.required || [];
                    if (!(schema.required as unknown[]).includes(key)) {
                        (schema.required as unknown[]).push(key);
                    }
                }
            }
        }
    }
    if (schema.default === undefined && '$default' in node) {
        schema.default = node.$default;
    }
    if (!schema.type) {
        schema.type = getType(schema.default) || (schema.properties ? 'object' : 'any');
    }
    normalizeSchema(schema);
    return schema;
}

/**
 * Resolve an untyped definition into a `Schema`, mirroring untyped's
 * `resolveSchema` synchronously. Plain values and primitives are supported too:
 * they become a leaf with their value as the default.
 */
export function resolveUntypedSchema(input: unknown): Schema {
    const cache = new Map<string, unknown>();
    const root = isObject(input) ? input : {};
    return resolveUntypedNode(input, '', { root, cache }) as Schema;
}

/** Keys that are only meaningful to the untyped/type generators, not JSON Schema. */
const NON_JSON_SCHEMA_KEYS = [
    'id',
    'tsType',
    'configKind',
    'tags',
    'allowExtraKeys',
    'env',
    'envName',
    'envPath',
    'envAliases',
    'path',
    'cliFlag',
    'cliFlagShort',
    'cli',
    'cliCommand',
    'envExpose',
    'cliExpose',
    'typeName',
    'scope',
    'secret',
    'public',
    'envDefault',
    '$resolve',
] as const;

/** JSON Schema keywords that hold child schemas keyed by name. */
const SCHEMA_MAP_KEYWORDS = [
    'properties',
    '$defs',
    'definitions',
    'patternProperties',
    'dependentSchemas',
] as const;

/** JSON Schema keywords that hold one child schema. */
const SCHEMA_NODE_KEYWORDS = [
    'items',
    'additionalItems',
    'additionalProperties',
    'contains',
    'contentSchema',
    'propertyNames',
    'not',
    'if',
    'then',
    'else',
    'unevaluatedItems',
    'unevaluatedProperties',
] as const;

/** JSON Schema keywords that hold an array of child schemas. */
const SCHEMA_LIST_KEYWORDS = ['anyOf', 'oneOf', 'allOf', 'prefixItems'] as const;

/**
 * Normalize a generated JSON Schema node in place:
 *
 * - drop legacy `id` anchors (`$id`/`$anchor` are the 2020-12 identifiers);
 * - turn the untyped `any`/`unknown` pseudo-types into an unconstrained schema;
 * - drop generation-only keys (`tsType`, `configKind`, `tags`, env metadata, ...);
 * - normalize `example` -> `examples` and a string `deprecated` -> boolean +
 *   `deprecationMessage` (the VS Code annotation).
 *
 * Traversal is schema-aware: `default` values are user data and stay untouched.
 */
export function normalizeJsonSchemaMetadata(node: unknown): void {
    if (!node || typeof node !== 'object' || Array.isArray(node)) return;
    const record = node as Record<string, unknown>;
    for (const key of NON_JSON_SCHEMA_KEYS) delete record[key];
    if (record.type === 'any' || record.type === 'unknown') {
        delete record.type;
    } else if (Array.isArray(record.type)) {
        const types = record.type.filter(
            (type): type is string => type !== 'any' && type !== 'unknown'
        );
        if (types.length === 0) delete record.type;
        else record.type = types.length === 1 ? types[0] : types;
    }
    // A boolean `required` is untyped's env metadata; the parent object's
    // `required` string array is the JSON Schema constraint.
    if (typeof record.required === 'boolean') delete record.required;
    // A property with a generated default may be omitted by the config input;
    // JSON Schema `default` is only an annotation, so drop it from `required`.
    if (Array.isArray(record.required) && record.properties) {
        const properties = record.properties as Record<string, unknown>;
        const required = record.required.filter(name => {
            const property = properties[String(name)];
            return !(
                property &&
                typeof property === 'object' &&
                !Array.isArray(property) &&
                'default' in property
            );
        });
        if (required.length === 0) delete record.required;
        else record.required = required;
    }
    if (typeof record.deprecated === 'string') {
        record.deprecationMessage = record.deprecated;
        record.deprecated = true;
    }
    if ('example' in record) {
        const example = record.example;
        delete record.example;
        record.examples = Array.isArray(example) ? example : [example];
    }
    for (const key of SCHEMA_MAP_KEYWORDS) {
        const map = record[key];
        if (map && typeof map === 'object' && !Array.isArray(map)) {
            for (const child of Object.values(map as Record<string, unknown>)) {
                normalizeJsonSchemaMetadata(child);
            }
        }
    }
    for (const key of SCHEMA_NODE_KEYWORDS) {
        const child = record[key];
        if (Array.isArray(child)) {
            for (const item of child) normalizeJsonSchemaMetadata(item);
        } else {
            normalizeJsonSchemaMetadata(child);
        }
    }
    // Draft-07 `dependencies` values are either a string array or a schema.
    const dependencies = record.dependencies;
    if (dependencies && typeof dependencies === 'object' && !Array.isArray(dependencies)) {
        for (const child of Object.values(dependencies as Record<string, unknown>)) {
            if (!Array.isArray(child)) normalizeJsonSchemaMetadata(child);
        }
    }
    for (const key of SCHEMA_LIST_KEYWORDS) {
        const list = record[key];
        if (Array.isArray(list)) for (const child of list) normalizeJsonSchemaMetadata(child);
    }
}

/** Lower a Zod schema and every named `$defs` entry into resolved schemas. */
export function zodToSchemaMap(zodSchema: ZodType): Record<string, ConfigSchemaType> {
    const jsonSchema = toJsonSchemaSafe(zodSchema);
    if (!jsonSchema) return {};
    const defs = jsonSchema.$defs ?? {};
    const refName = jsonSchema.$ref?.split('/').pop();
    const rootName = refName ?? jsonSchema.id ?? metaOf(zodSchema)?.id ?? 'config';
    const siblings = rootSiblingMeta(jsonSchema);
    const out: Record<string, ConfigSchemaType> = {};
    for (const [name, node] of Object.entries(defs)) {
        const source =
            name === rootName && refName ? ({ ...node, ...siblings } as JsonSchemaNode) : node;
        out[name] = resolveUntypedSchema(
            jsonNodeToDefinition(source, false, defs) as Record<string, unknown>
        ) as ConfigSchemaType;
    }
    if (!out[rootName]) {
        const rootDef = ownDef(defs, refName);
        const source =
            rootDef !== undefined ? ({ ...rootDef, ...siblings } as JsonSchemaNode) : jsonSchema;
        out[rootName] = resolveUntypedSchema(
            jsonNodeToDefinition(source, false, defs) as Record<string, unknown>
        ) as ConfigSchemaType;
    }
    return out;
}
/** Build the resolved untyped JSON Schema directly from a Zod config schema. */
export function zodToJsonSchema(zodSchema: ZodType): Schema {
    return resolveUntypedSchema(zodToUntypedDefinition(zodSchema));
}

/** A resolved untyped schema split into its base groups and the remaining groups. */
export interface SplitSchema {
    base: Schema;
    groups: Schema;
    hasBase: boolean;
}

/** Normalize a string/array `baseGroup` into a non-empty, de-duplicated list. */
export function normalizeBaseGroups(baseGroup?: ConfigGroup | undefined): string[] {
    const names: string[] = [];
    const visit = (value: unknown): void => {
        if (Array.isArray(value)) {
            for (const item of value) visit(item);
            return;
        }
        if (typeof value === 'string' && value.trim()) names.push(value.trim());
    };
    visit(baseGroup);
    return names.length > 0 ? [...new Set(names)] : ['base'];
}

/** Resolve a flatten option to the number of group levels to hoist. */
function flattenDepthOf(flatten: ConfigEngineFlatten | undefined): number {
    if (flatten === undefined || flatten === false) return 0;
    if (flatten === true) return 1;
    if (typeof flatten !== 'object') return 0;
    const value = 'level' in flatten ? flatten.level : flatten.maxDepth;
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 1) return 0;
    return Math.floor(value);
}

/** Hoist every top-level object group's properties one level up. */
function flattenAllGroupsOnce(schema: Schema): Schema {
    const props = (schema.properties ?? {}) as Record<string, Schema>;
    const hoisted: Record<string, Schema> = {};
    const rest: Record<string, Schema> = {};
    const parents: Array<{ name: string; prop: Schema & { properties: Record<string, Schema> } }> =
        [];
    for (const [name, prop] of Object.entries(props)) {
        if (
            prop &&
            typeof prop === 'object' &&
            prop.type === 'object' &&
            prop.properties !== undefined &&
            prop.properties !== null
        ) {
            parents.push({ name, prop: prop as Schema & { properties: Record<string, Schema> } });
        } else {
            rest[name] = prop;
        }
    }
    if (parents.length === 0) return schema;
    for (const { prop } of parents) Object.assign(hoisted, prop.properties);
    const parentNames = new Set(parents.map(parent => parent.name));
    const rootRequired = Array.isArray(schema.required) ? (schema.required as string[]) : [];
    const required = rootRequired.filter(name => !parentNames.has(name));
    for (const { name, prop } of parents) {
        if (!rootRequired.includes(name) || !Array.isArray(prop.required)) continue;
        for (const key of prop.required as string[]) {
            if (!required.includes(key)) required.push(key);
        }
    }
    const { required: _required, ...baseSchema } = schema as Schema & Record<string, unknown>;
    return {
        ...baseSchema,
        properties: { ...hoisted, ...rest },
        ...(required.length > 0 ? { required } : {}),
    } as Schema;
}

/** Flatten every top-level object group in a resolved schema by N levels. */
export function flattenSchemaGroups(
    schema: Schema,
    flatten: ConfigEngineFlatten | undefined
): Schema {
    let current = schema;
    const depth = flattenDepthOf(flatten);
    for (let level = 0; level < depth; level += 1) {
        const next = flattenAllGroupsOnce(current);
        if (next === current) break;
        current = next;
    }
    return current;
}

/**
 * Split a resolved untyped schema into its base groups (flat config fields) and
 * the remaining nested groups. Multiple base groups are merged in declaration
 * order. Schemas without any base property treat the whole schema as the base
 * group.
 */
export function splitBaseSchema(
    schema: Schema,
    baseGroup?: ConfigGroup,
    flatten?: ConfigEngineFlatten
): SplitSchema {
    if (flatten) {
        const flattened = flattenSchemaGroups(schema, flatten);
        if (flattened !== schema) {
            return {
                base: flattened,
                groups: { ...flattened, properties: {} },
                hasBase: true,
            };
        }
    }
    const names = normalizeBaseGroups(baseGroup);
    const props = (schema.properties ?? {}) as Record<string, Schema>;
    const found = names
        .map(name => props[name])
        .filter(
            (prop): prop is Schema & { properties: Record<string, Schema> } =>
                prop?.type === 'object' && prop.properties !== undefined && prop.properties !== null
        );
    if (found.length > 0) {
        const baseProperties: Record<string, Schema> = {};
        const baseRequired: string[] = [];
        for (const prop of found) {
            Object.assign(baseProperties, prop.properties);
            for (const name of (prop.required ?? []) as string[]) {
                if (!baseRequired.includes(name)) baseRequired.push(name);
            }
        }
        const restProps = { ...props };
        for (const name of names) delete restProps[name];
        const restRequired = ((schema.required ?? []) as string[]).filter(
            key => !names.includes(key)
        );
        return {
            base: {
                ...(found.length === 1 ? found[0]! : {}),
                type: 'object',
                properties: baseProperties,
                ...(baseRequired.length > 0 ? { required: baseRequired } : {}),
            },
            groups: {
                ...schema,
                properties: restProps,
                ...(restRequired.length > 0 ? { required: restRequired } : {}),
            },
            hasBase: true,
        };
    }
    return { base: schema, groups: { ...schema, properties: {} }, hasBase: false };
}

/** Flatten the base groups of a resolved schema into the top level. */
export function flattenBaseSchema(
    schema: Schema,
    baseGroup?: ConfigGroup,
    flatten?: ConfigEngineFlatten
): Schema {
    if (flatten) return flattenSchemaGroups(schema, flatten);
    const names = normalizeBaseGroups(baseGroup);
    const props = (schema.properties ?? {}) as Record<string, Schema>;
    const found = names
        .map(name => props[name])
        .filter(
            (prop): prop is Schema & { properties: Record<string, Schema> } =>
                prop?.type === 'object' && prop.properties !== undefined && prop.properties !== null
        );
    if (found.length === 0) return schema;
    const restProps = { ...props };
    for (const name of names) delete restProps[name];
    const required = [
        ...((schema.required ?? []) as string[]).filter(key => !names.includes(key)),
        ...found.flatMap(prop => (prop.required ?? []) as string[]),
    ];
    const { required: _required, ...baseSchema } = schema as Schema & Record<string, unknown>;
    return {
        ...baseSchema,
        properties: { ...Object.assign({}, ...found.map(prop => prop.properties)), ...restProps },
        ...(required.length > 0 ? { required: [...new Set(required)] } : {}),
    } as Schema;
}
