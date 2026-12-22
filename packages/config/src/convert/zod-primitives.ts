/** Zod primitive builders (strings/numbers/formats/constraints). */

import { type ZodType, z } from 'zod';

import type { JsonSchemaObject } from '../types/json-schema.js';
import { type AnyZod, chain, refineSchema } from './zod-utils.js';
export function applyStringFormat(schema: ZodType, format: unknown): ZodType {
    if (typeof format !== 'string') return schema;
    const zAny = z as unknown as Record<string, unknown>;
    switch (format) {
        case 'email':
        case 'idn-email':
            return typeof zAny.email === 'function' ? (zAny.email as () => ZodType)() : schema;
        case 'uri':
        case 'uri-reference':
        case 'iri':
        case 'iri-reference':
            return typeof zAny.url === 'function' ? (zAny.url as () => ZodType)() : schema;
        case 'uuid':
            return typeof zAny.uuid === 'function' ? (zAny.uuid as () => ZodType)() : schema;
        case 'date-time':
            if (
                typeof zAny.iso === 'object' &&
                typeof (zAny.iso as Record<string, unknown>).datetime === 'function'
            ) {
                return ((zAny.iso as Record<string, unknown>).datetime as () => ZodType)();
            }
            return schema;
        case 'date':
            if (
                typeof zAny.iso === 'object' &&
                typeof (zAny.iso as Record<string, unknown>).date === 'function'
            ) {
                return ((zAny.iso as Record<string, unknown>).date as () => ZodType)();
            }
            return schema;
        default:
            return schema;
    }
}

export function constraintsForString(schema: AnyZod, node: JsonSchemaObject): AnyZod {
    let out = schema;
    const minLength = node.minLength;
    const maxLength = node.maxLength;
    if (typeof minLength === 'number' && minLength > 0) out = chain(out, 'min', minLength);
    if (typeof maxLength === 'number' && maxLength >= 0) out = chain(out, 'max', maxLength);
    if (typeof node.pattern === 'string') {
        try {
            out = chain(out, 'regex', new RegExp(node.pattern, 'u'));
        } catch {
            // An invalid pattern is treated as an unrepresentable annotation.
        }
    }
    return out;
}

export function constraintsForNumber(schema: AnyZod, node: JsonSchemaObject): AnyZod {
    let out = schema;
    if (typeof node.minimum === 'number') out = chain(out, 'min', node.minimum);
    if (typeof node.maximum === 'number') out = chain(out, 'max', node.maximum);
    if (typeof node.exclusiveMinimum === 'number') out = chain(out, 'gt', node.exclusiveMinimum);
    if (typeof node.exclusiveMaximum === 'number') out = chain(out, 'lt', node.exclusiveMaximum);
    if (typeof node.multipleOf === 'number' && node.multipleOf > 0) {
        const multiple = node.multipleOf;
        out = refineSchema(out, (value, refinement) => {
            if (typeof value !== 'number') return;
            const quotient = value / multiple;
            if (Math.abs(quotient - Math.round(quotient)) >= 1e-9) {
                refinement.addIssue({
                    code: 'custom',
                    message: `Expected a multiple of ${multiple}`,
                });
            }
        });
    }
    return out;
}

export function buildString(node: JsonSchemaObject): AnyZod {
    let schema: AnyZod = applyStringFormat(z.string(), node.format);
    schema = constraintsForString(schema, node);
    return schema;
}

export function buildNumber(node: JsonSchemaObject, integer: boolean): AnyZod {
    let schema: AnyZod = integer ? z.number().int() : z.number();
    schema = constraintsForNumber(schema, node);
    return schema;
}
