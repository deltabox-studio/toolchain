import type { InvertRecord } from 'type-fest';

import { deepMerge, isPlainObject, isUnsafeKey } from '@deltabox/toolchain/shared/utils';

import type { MappedShorthandPath } from '../types/utility.js';
import { shorthandPath } from './paths.js';

export { deepMerge, isPlainObject, isUnsafeKey };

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
