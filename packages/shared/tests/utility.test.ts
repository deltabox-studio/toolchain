import { describe, expectTypeOf, it } from 'vite-plus/test';

import type { CleanArray, CleanTuple } from '../src/types/utility.js';

describe('CleanArray', () => {
    it('keeps empty tuples empty', () => {
        expectTypeOf<CleanArray<[]>>().toEqualTypeOf<[]>();
        expectTypeOf<CleanArray<[] & number[]>>().toEqualTypeOf<[]>();
    });

    it('flattens arrays and tuples', () => {
        expectTypeOf<CleanArray<number[]>>().toEqualTypeOf<number[]>();
        expectTypeOf<CleanArray<[1, 2]>>().toEqualTypeOf<(1 | 2)[]>();
    });

    it('never produces a never array', () => {
        expectTypeOf<CleanArray<never[]>>().toEqualTypeOf<[]>();
        expectTypeOf<CleanArray<[never]>>().toEqualTypeOf<[]>();
        expectTypeOf<CleanArray<[] & [string, number]>>().toEqualTypeOf<never>();
    });
});

describe('CleanTuple', () => {
    it('keeps empty tuples empty', () => {
        expectTypeOf<CleanTuple<[]>>().toEqualTypeOf<[]>();
        expectTypeOf<CleanTuple<[] & number[]>>().toEqualTypeOf<[]>();
    });

    it('keeps tuple shape', () => {
        expectTypeOf<CleanTuple<[1, 2]>>().toEqualTypeOf<[1, 2]>();
        expectTypeOf<CleanTuple<[never]>>().toEqualTypeOf<[never]>();
    });

    it('never produces a never array', () => {
        expectTypeOf<CleanTuple<never[]>>().toEqualTypeOf<[]>();
        expectTypeOf<CleanTuple<[never]>>().toEqualTypeOf<[never]>();
        expectTypeOf<CleanTuple<[] & [string, number]>>().toEqualTypeOf<never>();
    });
});
