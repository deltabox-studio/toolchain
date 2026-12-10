import type { InvertRecord } from 'type-fest';

import type { MappedShorthandPath } from '../types/utility.js';
import { shorthandPath } from './paths.js';

/** Whether a value is a non-null, non-array object. */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Whether a key could mutate an object's prototype when assigned. */
export function isUnsafeKey(key: string): boolean {
    return key === '__proto__' || key === 'constructor' || key === 'prototype';
}

/** Recursively merge `sources` over `target` (arrays and scalars are replaced). */
export function deepMerge<T extends Record<string, any>>(
    target: T,
    ...sources: (Partial<T> | undefined)[]
): T {
    const out: Record<string, any> = { ...target };
    for (const source of sources) {
        if (!source) continue;
        for (const [key, value] of Object.entries(source)) {
            if (isUnsafeKey(key)) continue;
            const current = out[key];
            if (isPlainObject(current) && isPlainObject(value)) {
                out[key] = deepMerge(current, value);
            } else if (value !== undefined) {
                out[key] = value;
            }
        }
    }
    return out as T;
}

/** Build a shorthand -> full-path map for one or more dotted IDs. */
export function createMappedShorthandPath<
    Source extends string,
    Head extends string,
    TSimplify extends boolean = true,
>(sources: Source | readonly Source[], head: Head): MappedShorthandPath<Source, Head, TSimplify> {
    const entries = typeof sources === 'string' ? [sources] : sources;
    const out: Record<string, string> = {};
    for (const source of entries) {
        Object.assign(out, shorthandPath(source as Source, head));
    }
    return out as MappedShorthandPath<Source, Head, TSimplify>;
}

export function invertObject<T extends object>(obj: T): InvertRecord<T> {
    return Object.fromEntries(Object.entries(obj).map(([k, v]) => [v, k]));
}
