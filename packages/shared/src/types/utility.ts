/** A deeply readonly view of a value (for literal default objects). */
export type DeepReadonly<T> = T extends readonly (infer U)[]
    ? readonly DeepReadonly<U>[]
    : T extends object
      ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
      : T;

/** The flattened array view of an accumulated tuple. */
type CleanedArrayOf<T extends readonly any[]> = [T[number]] extends [never] ? [] : T[number][];

/**
 * Cleans an array from intersections by rebuilding it one element at a time.
 * Empty tuples stay `[]`; unknown-length arrays are appended once, and an
 * all-`never` array collapses to `[]` instead of `never[]`.
 *
 * @example
 * ```ts
 * type A = CleanArray<[]>;                     // []
 * type B = CleanArray<[] & number[]>;          // []
 * type C = CleanArray<[1, 2]>;                 // (2 | 1)[]
 * type D = CleanArray<[] & [string, number]>;  // never
 * ```
 */
export type CleanArray<
    T extends readonly any[],
    Prev extends readonly any[] = [],
    Element = T[number],
> = T extends readonly []
    ? CleanedArrayOf<Prev>
    : T extends readonly [infer Head, ...infer Rest]
      ? CleanArray<Rest, [...Prev, Head & Element], Element>
      : T extends readonly (infer E)[]
        ? [E] extends [never]
            ? CleanedArrayOf<Prev>
            : [...Prev, ...E[]]
        : never;

/**
 * Cleans a tuple from intersections by rebuilding it one element at a time.
 * Empty tuples stay `[]`; unknown-length arrays are appended once, and an
 * all-`never` array collapses to the accumulated tuple instead of `never[]`.
 *
 * @example
 * ```ts
 * type A = CleanTuple<[]>;                     // []
 * type B = CleanTuple<[] & number[]>;          // []
 * type C = CleanTuple<[1, 2]>;                 // [1, 2]
 * type D = CleanTuple<[] & [string, number]>;  // never
 * ```
 */
export type CleanTuple<
    T extends readonly any[],
    Prev extends readonly any[] = [],
    Element = T[number],
> = T extends readonly []
    ? Prev
    : T extends readonly [infer Head, ...infer Rest]
      ? CleanTuple<Rest, [...Prev, Head & Element], Element>
      : T extends readonly (infer E)[]
        ? [E] extends [never]
            ? Prev
            : [...Prev, ...E[]]
        : never;
