/** Shared helpers for the JSON Schema -> Zod converter. */

import type { ZodType, z } from 'zod';

export type AnyZod = ZodType;

export function chain(schema: ZodType, method: string, ...args: unknown[]): AnyZod {
    const fn = (schema as unknown as Record<string, unknown>)[method];
    if (typeof fn !== 'function') return schema;
    return (fn as (...values: unknown[]) => ZodType).apply(schema, args);
}

export function isStringRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function refineSchema(
    schema: ZodType,
    check: (value: unknown, ctx: z.RefinementCtx) => void
): ZodType {
    const refine = (
        schema as unknown as {
            superRefine?: (fn: (value: unknown, ctx: z.RefinementCtx) => void) => ZodType;
        }
    ).superRefine;
    if (typeof refine === 'function') return refine.call(schema, check);
    return schema;
}
