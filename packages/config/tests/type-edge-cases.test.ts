import { describe, expectTypeOf, it } from 'vite-plus/test';
import { z } from 'zod';

import type { ConfigScopeOf, ExcludedConfig, InferNode } from '../src/index.js';

describe('type-level edge cases', () => {
    it('distributes ConfigScopeOf over scoped schema maps for broad keys', () => {
        const scoped = {
            server: z.object({ port: z.number() }),
            cli: z.object({ host: z.string() }),
        };
        expectTypeOf<ConfigScopeOf<typeof scoped>>().toEqualTypeOf<
            { port: number } | { host: string }
        >();
        expectTypeOf<ConfigScopeOf<typeof scoped, 'server'>>().toEqualTypeOf<{ port: number }>();
    });

    it('infers tuple rest, nullable booleans, sibling required keys and allOf required keys', () => {
        type LegacyTuple = InferNode<{
            type: 'array';
            items: [{ type: 'string' }, { type: 'number' }];
        }>;
        expectTypeOf<LegacyTuple>().toEqualTypeOf<[string, number, ...unknown[]]>();

        type ClosedTuple = InferNode<{
            type: 'array';
            items: [{ type: 'string' }, { type: 'number' }];
            additionalItems: false;
        }>;
        expectTypeOf<ClosedTuple>().toEqualTypeOf<[string, number]>();

        type Nullable = InferNode<{ type: 'string'; nullable: boolean }>;
        expectTypeOf<Nullable>().toEqualTypeOf<string | null>();

        type RefRequired = InferNode<
            { $ref: '#/$defs/A'; required: ['b'] },
            {
                A: {
                    type: 'object';
                    properties: { a: { type: 'string' }; b: { type: 'number' } };
                    additionalProperties: false;
                };
            }
        >;
        expectTypeOf<RefRequired>().toEqualTypeOf<{ a?: string; b: number }>();

        type AllOfRequired = InferNode<{
            allOf: [
                {
                    type: 'object';
                    properties: { a: { type: 'string' } };
                    additionalProperties: false;
                },
            ];
            required: ['a'];
            additionalProperties: false;
        }>;
        expectTypeOf<AllOfRequired>().toEqualTypeOf<{ a: string }>();
    });

    it('widens glob exclusions to a partial config', () => {
        type Excluded = ExcludedConfig<
            { base: { port: number }; extra: string },
            { exclude: 'base.*' }
        >;
        expectTypeOf<Excluded>().toEqualTypeOf<{
            base?: { port: number };
            extra?: string;
        }>();
    });
});
