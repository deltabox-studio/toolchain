/** Zod object/array builders for JSON Schema nodes. */

import { type ZodType, z } from 'zod';

import type { JsonSchema, JsonSchemaObject } from '../types/json-schema.js';
import { type AnyZod, chain, isStringRecord, refineSchema } from './zod-utils.js';
import type { ZodConvertContext } from './zod.js';

export type NodeConverter = (
    node: JsonSchema,
    ctx: ZodConvertContext,
    path: string,
    fieldRequired: boolean
) => ZodType;
export function buildObject(
    node: JsonSchemaObject,
    ctx: ZodConvertContext,
    path: string,
    convert: NodeConverter
): AnyZod {
    const properties = isStringRecord(node.properties)
        ? (node.properties as Record<string, JsonSchema>)
        : {};
    const required = new Set(Array.isArray(node.required) ? (node.required as string[]) : []);
    const shape: Record<string, ZodType> = {};
    for (const [key, child] of Object.entries(properties)) {
        shape[key] = convert(child, ctx, `${path}.properties.${key}`, required.has(key));
    }
    const additional = node.additionalProperties;
    let schema: AnyZod =
        additional === false ? (z.strictObject(shape) as unknown as AnyZod) : z.object(shape);
    if (additional === true || node.allowExtraKeys === true) {
        schema = chain(schema, 'catchall', z.any());
    } else if (typeof additional === 'object' && additional !== null) {
        schema = chain(
            schema,
            'catchall',
            convert(additional, ctx, `${path}.additionalProperties`, true)
        );
    } else if (additional === undefined && node.allowExtraKeys !== false) {
        // JSON Schema allows additional properties unless explicitly disallowed.
        schema = chain(schema, 'passthrough');
    }
    if (typeof node.minProperties === 'number' || typeof node.maxProperties === 'number') {
        schema = refineSchema(schema, (value, refinement) => {
            if (!isStringRecord(value)) return;
            const count = Object.keys(value).length;
            if (typeof node.minProperties === 'number' && count < node.minProperties) {
                refinement.addIssue({
                    code: 'custom',
                    message: `Expected at least ${node.minProperties} properties`,
                });
            }
            if (typeof node.maxProperties === 'number' && count > node.maxProperties) {
                refinement.addIssue({
                    code: 'custom',
                    message: `Expected at most ${node.maxProperties} properties`,
                });
            }
        });
    }
    if (isStringRecord(node.patternProperties)) {
        const patterns = Object.entries(node.patternProperties)
            .map(([pattern, child]) => {
                try {
                    return [
                        new RegExp(pattern, 'u'),
                        convert(child, ctx, `${path}.patternProperties`, true),
                    ] as const;
                } catch {
                    return undefined;
                }
            })
            .filter((entry): entry is readonly [RegExp, ZodType] => entry !== undefined);
        if (patterns.length > 0) {
            schema = refineSchema(schema, (value, refinement) => {
                if (!isStringRecord(value)) return;
                for (const [key, child] of Object.entries(value)) {
                    for (const [pattern, childSchema] of patterns) {
                        if (!pattern.test(key)) continue;
                        if (!childSchema.safeParse(child).success) {
                            refinement.addIssue({
                                code: 'custom',
                                path: [key],
                                message: `Property "${key}" does not match patternProperty schema`,
                            });
                        }
                    }
                }
            });
        }
    }
    if (isStringRecord(node.propertyNames)) {
        const nameSchema = convert(node.propertyNames, ctx, `${path}.propertyNames`, true);
        schema = refineSchema(schema, (value, refinement) => {
            if (!isStringRecord(value)) return;
            for (const key of Object.keys(value)) {
                if (!nameSchema.safeParse(key).success) {
                    refinement.addIssue({
                        code: 'custom',
                        path: [key],
                        message: `Property name "${key}" is not allowed by propertyNames`,
                    });
                }
            }
        });
    }
    if (Array.isArray(node.required)) {
        const missingFromShape = (node.required as string[]).filter(
            key =>
                !isStringRecord(properties) ||
                !Object.prototype.hasOwnProperty.call(properties, key)
        );
        if (missingFromShape.length > 0) {
            schema = refineSchema(schema, (value, refinement) => {
                if (!isStringRecord(value)) return;
                for (const key of missingFromShape) {
                    if (!Object.prototype.hasOwnProperty.call(value, key)) {
                        refinement.addIssue({
                            code: 'custom',
                            path: [key],
                            message: `Property "${key}" is required`,
                        });
                    }
                }
            });
        }
    }
    if (isStringRecord(node.dependentRequired)) {
        const dependent = node.dependentRequired as Record<string, string[]>;
        schema = refineSchema(schema, (value, refinement) => {
            if (!isStringRecord(value)) return;
            for (const [key, needed] of Object.entries(dependent)) {
                if (!Object.prototype.hasOwnProperty.call(value, key)) continue;
                for (const requiredKey of needed) {
                    if (!Object.prototype.hasOwnProperty.call(value, requiredKey)) {
                        refinement.addIssue({
                            code: 'custom',
                            path: [requiredKey],
                            message: `Property "${requiredKey}" is required when "${key}" is present`,
                        });
                    }
                }
            }
        });
    }
    if (isStringRecord(node.dependentSchemas)) {
        const dependent = Object.entries(node.dependentSchemas).map(
            ([key, child]) =>
                [key, convert(child, ctx, `${path}.dependentSchemas.${key}`, true)] as const
        );
        schema = refineSchema(schema, (value, refinement) => {
            if (!isStringRecord(value)) return;
            for (const [key, childSchema] of dependent) {
                if (!Object.prototype.hasOwnProperty.call(value, key)) continue;
                if (!childSchema.safeParse(value).success) {
                    refinement.addIssue({
                        code: 'custom',
                        message: `Properties are invalid for dependency "${key}"`,
                    });
                }
            }
        });
    }
    return schema;
}

export function buildArray(
    node: JsonSchemaObject,
    ctx: ZodConvertContext,
    path: string,
    convert: NodeConverter
): AnyZod {
    let schema: AnyZod;
    if (Array.isArray(node.prefixItems)) {
        const tupleItems = (node.prefixItems as JsonSchema[]).map((item, index) =>
            convert(item, ctx, `${path}.prefixItems[${index}]`, true)
        );
        const rest =
            node.items === false
                ? undefined
                : typeof node.items === 'object' && node.items !== null
                  ? convert(node.items as JsonSchema, ctx, `${path}.items`, true)
                  : node.additionalItems === false
                    ? undefined
                    : typeof node.additionalItems === 'object' && node.additionalItems !== null
                      ? convert(node.additionalItems, ctx, `${path}.additionalItems`, true)
                      : z.any();
        schema =
            rest && !Array.isArray(node.items)
                ? (z.tuple(tupleItems as [ZodType, ...ZodType[]]).rest(rest) as unknown as AnyZod)
                : (z.tuple(tupleItems as [ZodType, ...ZodType[]]) as unknown as AnyZod);
    } else if (Array.isArray(node.items)) {
        const tupleItems = (node.items as JsonSchema[]).map((item, index) =>
            convert(item, ctx, `${path}.items[${index}]`, true)
        );
        const tuple = z.tuple(tupleItems as [ZodType, ...ZodType[]]) as unknown as AnyZod;
        const rest =
            node.additionalItems === false
                ? undefined
                : node.additionalItems !== undefined &&
                    typeof node.additionalItems === 'object' &&
                    node.additionalItems !== null
                  ? convert(node.additionalItems, ctx, `${path}.additionalItems`, true)
                  : z.any();
        schema = rest ? (chain(tuple, 'rest', rest) as AnyZod) : tuple;
    } else {
        const itemSchema =
            node.items === false
                ? z.never()
                : typeof node.items === 'object' && node.items !== null
                  ? convert(node.items as JsonSchema, ctx, `${path}.items`, true)
                  : z.any();
        schema = z.array(itemSchema) as unknown as AnyZod;
    }
    if (typeof node.minItems === 'number' && node.minItems > 0)
        schema = chain(schema, 'min', node.minItems);
    if (typeof node.maxItems === 'number') schema = chain(schema, 'max', node.maxItems);
    if (node.uniqueItems === true) {
        schema = refineSchema(schema, (value, refinement) => {
            if (!Array.isArray(value)) return;
            const seen = new Set<string>();
            for (const item of value) {
                let key: string;
                try {
                    key = JSON.stringify(item);
                } catch {
                    continue;
                }
                if (seen.has(key)) {
                    refinement.addIssue({ code: 'custom', message: 'Array items must be unique' });
                    return;
                }
                seen.add(key);
            }
        });
    }
    if (
        node.contains !== undefined &&
        (typeof node.contains === 'boolean' || isStringRecord(node.contains))
    ) {
        const containsSchema = convert(node.contains, ctx, `${path}.contains`, true);
        const minContains = typeof node.minContains === 'number' ? node.minContains : 1;
        const maxContains = typeof node.maxContains === 'number' ? node.maxContains : undefined;
        schema = refineSchema(schema, (value, refinement) => {
            if (!Array.isArray(value)) return;
            const count = value.filter(item => containsSchema.safeParse(item).success).length;
            if (count < minContains) {
                refinement.addIssue({
                    code: 'custom',
                    message: `Expected at least ${minContains} item(s) matching contains`,
                });
            }
            if (maxContains !== undefined && count > maxContains) {
                refinement.addIssue({
                    code: 'custom',
                    message: `Expected at most ${maxContains} item(s) matching contains`,
                });
            }
        });
    }
    return schema;
}
