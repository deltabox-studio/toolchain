/** JSON Schema -> Zod conversion with named local ``/`` support. */

import { type ZodType, z } from 'zod';

import type {
    JsonSchema,
    JsonSchemaObject,
    SchemaConversionOptions,
    UnsupportedKeywordPolicy,
} from '../types/json-schema.js';
import { conversionError } from './errors.js';
import { cloneSchemaValue } from './json-schema-serialize.js';
import { normalizeJsonSchemaNode } from './json-schema.js';
import { configMetaOfNode, localRefName } from './meta.js';
import type { CanonicalJsonSchema, ZodConversionResult } from './types.js';
import { buildArray, buildObject } from './zod-containers.js';
import { buildNumber, buildString } from './zod-primitives.js';
import { type AnyZod, isStringRecord, refineSchema } from './zod-utils.js';

export * from './zod-json-schema.js';
export interface ZodConvertContext {
    defsRaw: Record<string, JsonSchema>;
    defsBuilt: Map<string, ZodType>;
    defWrappers: Map<string, ZodType>;
    building: Set<string>;
    options: SchemaConversionOptions;
    sourceFormat: string;
}

function applyMeta(schema: ZodType, meta: Record<string, unknown>): ZodType {
    if (Object.keys(meta).length === 0) return schema;
    const withMeta = (schema as unknown as { meta?: (value: unknown) => ZodType }).meta;
    if (typeof withMeta === 'function') return withMeta.call(schema, meta);
    return schema;
}

function withDefault(schema: ZodType, value: unknown): ZodType {
    const def = (schema as unknown as { default?: (value: unknown) => ZodType }).default;
    if (typeof def !== 'function') return schema;
    return def.call(schema, cloneSchemaValue(value));
}

function unsupported(keyword: string, ctx: ZodConvertContext, path: string): void {
    const policy: UnsupportedKeywordPolicy = ctx.options.onUnsupported ?? 'throw';
    if (policy === 'ignore') return;
    const message = `JSON Schema keyword "${keyword}" at ${path} is not supported by the Zod converter.`;
    if (policy === 'warn') {
        const warn = (globalThis as { console?: { warn?: (message: string) => void } }).console
            ?.warn;
        warn?.(message);
        return;
    }
    throw conversionError(message, {
        code: 'UNSUPPORTED_JSON_SCHEMA_KEYWORD',
        path,
        keyword,
        sourceFormat: ctx.sourceFormat,
        targetFormat: 'zod',
    });
}

function refSchema(name: string, ctx: ZodConvertContext, path: string): ZodType {
    const existing = ctx.defWrappers.get(name);
    if (existing) return existing;
    const raw = ctx.defsRaw[name];
    if (raw === undefined) {
        throw conversionError(`Reference "#/$defs/${name}" at ${path} was not found in $defs.`, {
            code: 'UNRESOLVED_REF',
            path,
            keyword: '$ref',
            sourceFormat: ctx.sourceFormat,
            targetFormat: 'zod',
        });
    }
    const defMeta = configMetaOfNode(raw) ?? {};
    const wrapper = (
        z.lazy(() => {
            const built = ctx.defsBuilt.get(name);
            if (!built) {
                throw conversionError(`Circular reference "${name}" could not be resolved.`, {
                    code: 'UNRESOLVED_REF',
                    path,
                    keyword: '$ref',
                    sourceFormat: ctx.sourceFormat,
                    targetFormat: 'zod',
                });
            }
            return built;
        }) as unknown as { meta: (value: unknown) => ZodType }
    ).meta({
        ...defMeta,
        id: typeof defMeta.id === 'string' && !defMeta.id.startsWith('#') ? defMeta.id : name,
    });
    ctx.defWrappers.set(name, wrapper);
    if (!ctx.defsBuilt.has(name) && !ctx.building.has(name)) {
        ctx.building.add(name);
        const built = convertNode(raw, ctx, `$defs.${name}`, false);
        ctx.defsBuilt.set(name, built);
        ctx.building.delete(name);
    }
    return wrapper;
}

function hasValidationKeywords(node: JsonSchemaObject): boolean {
    const ignored = new Set([
        '$schema',
        '$id',
        '$ref',
        '$defs',
        'definitions',
        'title',
        'description',
        'default',
        'examples',
        'example',
        'deprecated',
        'readOnly',
        'writeOnly',
        '$comment',
        'format',
        'id',
        'typeName',
        'envName',
        'env',
        'envPath',
        'envAliases',
        'path',
        'envExpose',
        'cliExpose',
        'cliFlag',
        'cliFlagShort',
        'cli',
        'cliCommand',
        'scope',
        'secret',
        'public',
        'required',
        'tsType',
        'since',
        'see',
        'remarks',
        'experimental',
        'alpha',
        'beta',
        'deprecationMessage',
        'defaultValue',
        'tags',
        'allowExtraKeys',
        'discriminator',
        'xml',
        'externalDocs',
        'enum',
        'const',
        'allOf',
        'anyOf',
        'oneOf',
        'not',
        'if',
        'then',
        'else',
        'dependentRequired',
        'dependentSchemas',
        'unevaluatedProperties',
        'unevaluatedItems',
    ]);
    return Object.keys(node).some(key => !ignored.has(key) && !key.startsWith('x-'));
}

function resolveObjectBranch(
    branch: JsonSchema,
    ctx: ZodConvertContext,
    seen = new Set<string>()
): JsonSchemaObject | undefined {
    if (typeof branch === 'boolean' || !isStringRecord(branch)) return undefined;
    if (typeof branch.$ref === 'string') {
        const name = localRefName(branch.$ref);
        if (!name || seen.has(name)) return undefined;
        const target = ctx.defsRaw[name];
        if (!target) return undefined;
        return resolveObjectBranch(target, ctx, new Set([...seen, name]));
    }
    if (branch.type === 'object' || isStringRecord(branch.properties)) return branch;
    return undefined;
}

function mergeAllOfObject(
    node: JsonSchemaObject,
    ctx: ZodConvertContext,
    path: string
): JsonSchemaObject | undefined {
    const list = node.allOf;
    if (!Array.isArray(list) || list.length === 0) return undefined;
    const rest: JsonSchemaObject = { ...node };
    delete rest.allOf;
    const branches = [rest, ...list];
    const objectBranches: JsonSchemaObject[] = [];
    const hasRestSchema =
        'type' in rest ||
        'properties' in rest ||
        '$ref' in rest ||
        'required' in rest ||
        'additionalProperties' in rest ||
        'items' in rest ||
        'prefixItems' in rest ||
        'patternProperties' in rest ||
        'propertyNames' in rest ||
        'minProperties' in rest ||
        'maxProperties' in rest ||
        'dependentRequired' in rest ||
        'dependentSchemas' in rest;
    for (const branch of branches) {
        if (branch === rest) {
            const resolvedRest = resolveObjectBranch(rest, ctx);
            if (resolvedRest) {
                objectBranches.push(resolvedRest);
            } else if (hasRestSchema) {
                if ('type' in rest && rest.type !== 'object') return undefined;
                objectBranches.push(rest);
            }
            continue;
        }
        const resolved = resolveObjectBranch(branch, ctx);
        if (!resolved) return undefined;
        objectBranches.push(resolved);
    }
    if (objectBranches.length === 0) return undefined;
    const properties: Record<string, JsonSchema> = {};
    const required = new Set<string>();
    let additionalProperties: JsonSchema | boolean | undefined;
    for (const branch of objectBranches) {
        if (isStringRecord(branch.properties)) Object.assign(properties, branch.properties);
        if (Array.isArray(branch.required)) {
            for (const name of branch.required) required.add(name);
        }
        if (branch.additionalProperties !== undefined) {
            if (branch.additionalProperties === false) additionalProperties = false;
            else if (additionalProperties === undefined)
                additionalProperties = branch.additionalProperties;
        }
    }
    const merged: JsonSchemaObject = {
        ...node,
        type: 'object',
        properties,
        ...(required.size > 0 ? { required: [...required] } : {}),
        ...(additionalProperties !== undefined ? { additionalProperties } : {}),
    };
    delete merged.allOf;
    // Preserve annotations from any branch that provided them.
    for (const branch of objectBranches) {
        const source = branch as Record<string, unknown>;
        const target = merged as Record<string, unknown>;
        for (const key of ['description', 'default', 'examples']) {
            if (target[key] === undefined && source[key] !== undefined) target[key] = source[key];
        }
    }
    void path;
    return merged;
}

function buildForType(
    type: string,
    node: JsonSchemaObject,
    ctx: ZodConvertContext,
    path: string
): AnyZod {
    switch (type) {
        case 'string':
            return buildString(node);
        case 'number':
            return buildNumber(node, false);
        case 'integer':
            return buildNumber(node, true);
        case 'boolean':
            return z.boolean();
        case 'null':
            return z.null();
        case 'array':
            return buildArray(node, ctx, path, convertNode);
        case 'object':
            return buildObject(node, ctx, path, convertNode);
        default:
            return z.any();
    }
}

function buildUntypedConstraints(
    node: JsonSchemaObject,
    ctx: ZodConvertContext,
    path: string
): ZodType | undefined {
    const checks: Array<{
        candidate: ZodType;
        applies: (value: unknown) => boolean;
        message: string;
    }> = [];
    const hasString =
        node.minLength !== undefined ||
        node.maxLength !== undefined ||
        node.pattern !== undefined ||
        node.format !== undefined;
    if (hasString) {
        checks.push({
            candidate: buildString(node),
            applies: value => typeof value === 'string',
            message: 'Value does not satisfy string constraints',
        });
    }
    const hasNumber =
        node.minimum !== undefined ||
        node.maximum !== undefined ||
        node.exclusiveMinimum !== undefined ||
        node.exclusiveMaximum !== undefined ||
        node.multipleOf !== undefined;
    if (hasNumber) {
        checks.push({
            candidate: buildNumber(node, false),
            applies: value => typeof value === 'number',
            message: 'Value does not satisfy numeric constraints',
        });
    }
    const hasArray =
        node.minItems !== undefined ||
        node.maxItems !== undefined ||
        node.uniqueItems !== undefined ||
        node.contains !== undefined ||
        node.items !== undefined ||
        node.prefixItems !== undefined;
    if (hasArray) {
        checks.push({
            candidate: buildArray(node, ctx, path, convertNode),
            applies: Array.isArray,
            message: 'Value does not satisfy array constraints',
        });
    }
    const hasObject =
        node.minProperties !== undefined ||
        node.maxProperties !== undefined ||
        node.patternProperties !== undefined ||
        node.propertyNames !== undefined ||
        node.dependentRequired !== undefined ||
        node.dependentSchemas !== undefined;
    if (hasObject) {
        checks.push({
            candidate: buildObject(node, ctx, path, convertNode),
            applies: value => isStringRecord(value),
            message: 'Value does not satisfy object constraints',
        });
    }
    if (checks.length === 0) return undefined;
    return refineSchema(z.any() as unknown as ZodType, (value, refinement) => {
        for (const check of checks) {
            if (!check.applies(value)) continue;
            if (!check.candidate.safeParse(value).success) {
                refinement.addIssue({ code: 'custom', message: check.message });
            }
        }
    });
}

function buildCore(
    node: JsonSchemaObject,
    ctx: ZodConvertContext,
    path: string
): ZodType | undefined {
    if (node.const !== undefined) {
        const value = node.const;
        if (value === null) return z.null();
        if (['string', 'number', 'boolean'].includes(typeof value)) {
            return z.literal(value as string | number | boolean);
        }
        return refineSchema(z.any(), (candidate, refinement) => {
            if (JSON.stringify(candidate) !== JSON.stringify(value)) {
                refinement.addIssue({ code: 'custom', message: 'Value does not match const' });
            }
        });
    }
    if (Array.isArray(node.enum)) {
        const values = node.enum;
        if (values.length === 0) return z.never();
        if (values.length === 1) {
            const value = values[0];
            if (value === null) return z.null();
            if (['string', 'number', 'boolean'].includes(typeof value)) {
                return z.literal(value as string | number | boolean);
            }
        }
        if (values.every(value => typeof value === 'string')) {
            return z.enum(values as [string, ...string[]]);
        }
        const literals: ZodType[] = values.map(value => {
            if (value === null) return z.null();
            if (['string', 'number', 'boolean'].includes(typeof value)) {
                return z.literal(value as string | number | boolean);
            }
            return refineSchema(z.any(), (candidate, refinement) => {
                if (JSON.stringify(candidate) !== JSON.stringify(value)) {
                    refinement.addIssue({ code: 'custom', message: 'Value does not match enum' });
                }
            });
        });
        return z.union(literals as [ZodType, ...ZodType[]]);
    }
    const type = node.type;
    if (typeof type === 'string') return buildForType(type, node, ctx, path);
    if (Array.isArray(type)) {
        const types = type.filter((item): item is string => typeof item === 'string');
        const nullable = types.includes('null');
        const nonNull = types.filter(item => item !== 'null');
        if (nonNull.length === 0) return nullable ? z.null() : z.any();
        let schema: ZodType = buildForType(nonNull[0]!, node, ctx, path);
        if (nonNull.length > 1) {
            schema = z.union(
                nonNull.map(item => buildForType(item, node, ctx, path)) as [ZodType, ...ZodType[]]
            );
        }
        if (nullable) {
            const nullableFn = (schema as unknown as { nullable?: () => ZodType }).nullable;
            schema =
                typeof nullableFn === 'function'
                    ? nullableFn.call(schema)
                    : z.union([schema, z.null()]);
        }
        return schema;
    }
    if (isStringRecord(node.properties) || node.additionalProperties !== undefined) {
        return buildObject(node, ctx, path, convertNode);
    }
    if (node.items !== undefined || node.prefixItems !== undefined) {
        return buildArray(node, ctx, path, convertNode);
    }
    return buildUntypedConstraints(node, ctx, path);
}

function convertComposition(
    node: JsonSchemaObject,
    ctx: ZodConvertContext,
    path: string
): ZodType | undefined {
    let schema: ZodType | undefined;
    const baseNode = { ...node };
    delete baseNode.anyOf;
    delete baseNode.oneOf;
    delete baseNode.not;
    delete baseNode.if;
    delete baseNode.then;
    delete baseNode.else;
    delete baseNode.allOf;
    const base =
        hasValidationKeywords(baseNode) ||
        baseNode.type !== undefined ||
        baseNode.enum !== undefined ||
        baseNode.const !== undefined
            ? buildCore(baseNode, ctx, path)
            : undefined;
    if (base) schema = base;

    const intersect = (left: ZodType, right: ZodType): ZodType => {
        const intersection = z.intersection(left, right) as unknown as ZodType;
        return intersection;
    };

    if (Array.isArray(node.allOf) && node.allOf.length > 0) {
        const branchSchemas = node.allOf.map((branch, index) =>
            convertNode(branch, ctx, `${path}.allOf[${index}]`, true)
        );
        let combined = branchSchemas[0]!;
        for (let index = 1; index < branchSchemas.length; index += 1) {
            combined = intersect(combined, branchSchemas[index]!);
        }
        schema = schema ? intersect(schema, combined) : combined;
    }

    if (Array.isArray(node.anyOf) || Array.isArray(node.oneOf)) {
        const list = (node.anyOf ?? node.oneOf) as JsonSchema[];
        const keyword = Array.isArray(node.oneOf) ? 'oneOf' : 'anyOf';
        const branches = list.map((branch, index) =>
            convertNode(branch, ctx, `${path}.${keyword}[${index}]`, true)
        );
        let union: ZodType;
        if (branches.length === 0) union = z.never() as unknown as ZodType;
        else if (branches.length === 1) union = branches[0]!;
        else union = z.union(branches as [ZodType, ...ZodType[]]) as unknown as ZodType;
        if (keyword === 'oneOf' && branches.length > 1) {
            union = refineSchema(union, (value, refinement) => {
                const matches = branches.filter(branch => branch.safeParse(value).success).length;
                if (matches !== 1) {
                    refinement.addIssue({
                        code: 'custom',
                        message: `Expected value to match exactly one schema (matched ${matches})`,
                    });
                }
            });
        }
        schema = schema ? intersect(schema, union) : union;
    }

    if (node.not !== undefined) {
        const notSchema = convertNode(node.not, ctx, `${path}.not`, true);
        const baseForNot = schema ?? (z.any() as unknown as ZodType);
        schema = refineSchema(baseForNot, (value, refinement) => {
            if (notSchema.safeParse(value).success) {
                refinement.addIssue({
                    code: 'custom',
                    message: 'Value matches disallowed schema (not)',
                });
            }
        });
    }

    if (node.if !== undefined) {
        const ifSchema = convertNode(node.if, ctx, `${path}.if`, true);
        const thenSchema =
            node.then !== undefined ? convertNode(node.then, ctx, `${path}.then`, true) : undefined;
        const elseSchema =
            node.else !== undefined ? convertNode(node.else, ctx, `${path}.else`, true) : undefined;
        const baseForIf = schema ?? (z.any() as unknown as ZodType);
        schema = refineSchema(baseForIf, (value, refinement) => {
            const matched = ifSchema.safeParse(value).success;
            if (matched && thenSchema && !thenSchema.safeParse(value).success) {
                refinement.addIssue({
                    code: 'custom',
                    message: 'Value does not satisfy the "then" schema',
                });
            }
            if (!matched && elseSchema && !elseSchema.safeParse(value).success) {
                refinement.addIssue({
                    code: 'custom',
                    message: 'Value does not satisfy the "else" schema',
                });
            }
        });
    }

    return schema;
}

function convertNode(
    node: JsonSchema,
    ctx: ZodConvertContext,
    path: string,
    fieldRequired: boolean
): ZodType {
    if (typeof node === 'boolean') {
        const base = node ? (z.any() as unknown as ZodType) : (z.never() as unknown as ZodType);
        return fieldRequired ? base : (base as unknown as { optional: () => ZodType }).optional();
    }
    if (!isStringRecord(node)) {
        return z.any() as unknown as ZodType;
    }
    const record = node as JsonSchemaObject;
    const meta = { ...configMetaOfNode(record) } as Record<string, unknown>;
    if (Array.isArray(record.tags) && record.tags.includes('@required')) meta.required = true;
    if (meta.required === undefined && record.required === true) meta.required = true;

    if (typeof record.$ref === 'string') {
        const name = localRefName(record.$ref);
        if (name) {
            const refNode = refSchema(name, ctx, path);
            let schema: ZodType = refNode;
            if (record.default !== undefined) schema = withDefault(schema, record.default);
            if (!fieldRequired && record.default === undefined) {
                schema = (schema as unknown as { optional: () => ZodType }).optional();
            }
            const defMeta = configMetaOfNode(ctx.defsRaw[name]) ?? {};
            const siteMeta = { ...meta };
            delete siteMeta.id;
            const mergedMeta = { ...defMeta, ...siteMeta };
            if (schema === refNode) {
                if (Object.keys(siteMeta).length > 0) {
                    const id =
                        typeof defMeta.id === 'string' && !defMeta.id.startsWith('#')
                            ? defMeta.id
                            : name;
                    schema = applyMeta(schema, { ...mergedMeta, id });
                }
            } else if (Object.keys(mergedMeta).length > 0) {
                schema = applyMeta(schema, mergedMeta);
            }
            return schema;
        }
        if (!record.$ref.startsWith('#')) {
            throw conversionError(`External $ref "${record.$ref}" is not supported.`, {
                code: 'UNSUPPORTED_EXTERNAL_REF',
                path,
                keyword: '$ref',
                sourceFormat: ctx.sourceFormat,
                targetFormat: 'zod',
            });
        }
    }

    for (const keyword of ['unevaluatedProperties', 'unevaluatedItems'] as const) {
        if (record[keyword] !== undefined) unsupported(keyword, ctx, path);
    }
    if (record.$dynamicRef !== undefined) unsupported('$dynamicRef', ctx, path);

    let schema: ZodType;
    const mergedAllOf = mergeAllOfObject(record, ctx, path);
    if (mergedAllOf) {
        schema = convertNode(mergedAllOf, ctx, path, fieldRequired);
        return schema;
    }

    const composition = convertComposition(record, ctx, path);
    if (composition) {
        schema = composition;
    } else {
        const core = buildCore(record, ctx, path);
        schema = core ?? (z.any() as unknown as ZodType);
    }

    // Field optionality/default and annotations are applied to the outer schema.
    if (record.default !== undefined) schema = withDefault(schema, record.default);
    if (!fieldRequired && record.default === undefined) {
        schema = (schema as unknown as { optional: () => ZodType }).optional();
    }
    if (Object.keys(meta).length > 0) schema = applyMeta(schema, meta);
    return schema;
}

/** Convert a canonical JSON Schema document into a Zod schema with named local refs. */
export function canonicalJsonSchemaToZod(
    canonical: CanonicalJsonSchema,
    options: SchemaConversionOptions = {}
): ZodConversionResult {
    const ctx: ZodConvertContext = {
        defsRaw: canonical.defs,
        defsBuilt: new Map(),
        defWrappers: new Map(),
        building: new Set(),
        options,
        sourceFormat: canonical.format,
    };
    const schema = convertNode(canonical.root, ctx, '$', true);
    // Ensure every declared def is built so z.toJSONSchema emits the complete `$defs`.
    for (const name of Object.keys(canonical.defs)) {
        if (!ctx.defsBuilt.has(name)) refSchema(name, ctx, `$defs.${name}`);
    }
    return {
        schema,
        defs: Object.fromEntries(ctx.defWrappers.entries()),
        format: canonical.format,
    };
}

/** Convert any JSON Schema-like input to a Zod schema with named local refs. */
export function jsonSchemaToZod(input: unknown, options: SchemaConversionOptions = {}): ZodType {
    return canonicalJsonSchemaToZod(normalizeJsonSchemaNode(input, options), options).schema;
}

/** Lower a Zod schema to a standalone JSON Schema document (Draft 2020-12 by default). */
