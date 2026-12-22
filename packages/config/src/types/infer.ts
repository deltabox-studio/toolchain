/** Static type-level inference for JSON Schema, OpenAPI, untyped and plain inputs. */

import type { ZodType } from 'zod';

import type { SchemaInputWrapper } from './json-schema.js';
import type { ConfigSchemaType } from './schema.js';

type Simplify<T> = { [K in keyof T]: T[K] } & {};

type UnionToIntersection<U> = (U extends unknown ? (value: U) => void : never) extends (
    value: infer I
) => void
    ? I
    : never;

/** Widen a literal primitive to its primitive type (a plain schema is a default). */
type WidenPrimitive<P> = P extends string
    ? string
    : P extends number
      ? number
      : P extends boolean
        ? boolean
        : P extends bigint
          ? bigint
          : P extends symbol
            ? symbol
            : P;

type NextDepth<D extends unknown[]> = [...D, unknown];
type IsTooDeep<D extends unknown[]> = D['length'] extends 10 ? true : false;

type SchemaDefs<S> = S extends { $defs: infer D }
    ? D
    : S extends { definitions: infer D }
      ? D
      : S extends { components: { schemas: infer D } }
        ? D
        : {};

type InferRef<R extends string, Defs, Depth extends unknown[]> = R extends `#/$defs/${infer N}`
    ? InferDefinition<Defs, N, Depth>
    : R extends `#/definitions/${infer N}`
      ? InferDefinition<Defs, N, Depth>
      : R extends `#/components/schemas/${infer N}`
        ? InferDefinition<Defs, N, Depth>
        : unknown;

type InferDefinition<Defs, Name extends string, Depth extends unknown[]> =
    IsTooDeep<Depth> extends true
        ? unknown
        : Name extends keyof Defs
          ? InferNode<Defs[Name], Defs, NextDepth<Depth>>
          : unknown;

type RequiredKeys<S> = S extends { required: infer R extends readonly unknown[] }
    ? number extends R['length']
        ? never
        : Extract<R[number], string>
    : never;

type InferAdditional<S, Defs, Depth extends unknown[]> = S extends { additionalProperties: false }
    ? {}
    : S extends { additionalProperties: infer AP }
      ? AP extends true
          ? { [key: string]: unknown }
          : AP extends object
            ? { [key: string]: InferNode<AP, Defs, NextDepth<Depth>> }
            : { [key: string]: unknown }
      : { [key: string]: unknown };

type InferProperties<Props, Required, Defs, Depth extends unknown[]> = Simplify<
    {
        -readonly [K in keyof Props as K extends Required ? K : never]-?: InferNode<
            Props[K],
            Defs,
            NextDepth<Depth>
        >;
    } & {
        -readonly [K in keyof Props as K extends Required ? never : K]?: InferNode<
            Props[K],
            Defs,
            NextDepth<Depth>
        >;
    }
>;

type InferObject<S, Defs, Depth extends unknown[]> = S extends {
    properties: infer Props extends Record<string, unknown>;
}
    ? Simplify<
          InferProperties<Props, RequiredKeys<S>, Defs, Depth> & InferAdditional<S, Defs, Depth>
      >
    : S extends { additionalProperties: false }
      ? {}
      : S extends { additionalProperties: infer AP }
        ? AP extends true
            ? Record<string, unknown>
            : AP extends object
              ? Record<string, InferNode<AP, Defs, NextDepth<Depth>>>
              : Record<string, unknown>
        : Record<string, unknown>;

type InferTuple<T, Defs, Depth extends unknown[]> = T extends readonly unknown[]
    ? number extends T['length']
        ? Array<InferNode<T[number], Defs, NextDepth<Depth>>>
        : { -readonly [K in keyof T]: InferNode<T[K], Defs, NextDepth<Depth>> }
    : Array<unknown>;

type InferArray<S, Defs, Depth extends unknown[]> = S extends {
    prefixItems: infer Prefix extends readonly unknown[];
}
    ? number extends Prefix['length']
        ? Array<unknown>
        : InferTuple<Prefix, Defs, Depth>
    : S extends { items: infer Items }
      ? Items extends readonly unknown[]
          ? InferTuple<Items, Defs, Depth>
          : Array<InferNode<Items, Defs, NextDepth<Depth>>>
      : Array<unknown>;

type InferSingleType<T, S, Defs, Depth extends unknown[]> = T extends 'object'
    ? InferObject<S, Defs, Depth>
    : T extends 'array'
      ? InferArray<S, Defs, Depth>
      : T extends 'string'
        ? string
        : T extends 'number' | 'integer'
          ? number
          : T extends 'boolean'
            ? boolean
            : T extends 'null'
              ? null
              : unknown;

type InferTypeList<
    T extends readonly unknown[],
    S,
    Defs,
    Depth extends unknown[],
> = number extends T['length']
    ? unknown
    : {
          [K in keyof T]: T[K] extends string ? InferSingleType<T[K], S, Defs, Depth> : unknown;
      }[number];

type InferWithType<T, S, Defs, Depth extends unknown[]> = T extends readonly unknown[]
    ? InferTypeList<T, S, Defs, Depth>
    : T extends string
      ? InferSingleType<T, S, Defs, Depth>
      : InferFromShape<S, Defs, Depth>;

type InferUnion<Branches, Defs, Depth extends unknown[]> = Branches extends readonly unknown[]
    ? number extends Branches['length']
        ? unknown
        : InferNode<Branches[number], Defs, NextDepth<Depth>>
    : unknown;

type InferIntersection<
    Branches,
    Defs,
    Depth extends unknown[],
> = Branches extends readonly unknown[]
    ? number extends Branches['length']
        ? unknown
        : UnionToIntersection<InferNode<Branches[number], Defs, NextDepth<Depth>>>
    : unknown;

type InferFromShape<S, Defs, Depth extends unknown[]> = S extends { properties: unknown }
    ? InferObject<S, Defs, Depth>
    : S extends { items: unknown }
      ? InferArray<S, Defs, Depth>
      : unknown;

/** Infer the TypeScript value type of one JSON Schema / OpenAPI Schema Object node. */
export type InferNode<S, Defs = SchemaDefs<S>, Depth extends unknown[] = []> =
    IsTooDeep<Depth> extends true
        ? unknown
        : S extends boolean
          ? S extends true
              ? unknown
              : never
          : S extends { nullable: true }
            ? InferNode<Omit<S, 'nullable'>, Defs, Depth> | null
            : S extends { $ref: infer R extends string }
              ? InferRef<R, Defs, Depth>
              : S extends { const: infer C }
                ? C
                : S extends { enum: infer E extends readonly unknown[] }
                  ? number extends E['length']
                      ? unknown
                      : E[number]
                  : S extends { anyOf: infer A }
                    ? InferUnion<A, Defs, Depth>
                    : S extends { oneOf: infer A }
                      ? InferUnion<A, Defs, Depth>
                      : S extends { allOf: infer A }
                        ? InferIntersection<A, Defs, Depth> &
                              InferNode<Omit<S, 'allOf'>, Defs, NextDepth<Depth>>
                        : S extends { type: infer T }
                          ? InferWithType<T, S, Defs, Depth>
                          : S extends { properties: unknown }
                            ? InferObject<S, Defs, Depth>
                            : S extends { items: unknown }
                              ? InferArray<S, Defs, Depth>
                              : unknown;

/** Infer a schema root node (including broad/opaque schema objects). */
export type InferSchemaRoot<S> = string extends keyof S
    ? Record<string, unknown>
    : InferNode<S, SchemaDefs<S>>;

type IsUnion<T, C = T> = T extends unknown ? ([C] extends [T] ? false : true) : never;

type InferSingleDocumentSchema<Schemas> = string extends keyof Schemas
    ? Record<string, unknown>
    : number extends keyof Schemas
      ? Record<string, unknown>
      : IsUnion<keyof Schemas> extends true
        ? Record<string, unknown>
        : [keyof Schemas] extends [never]
          ? Record<string, unknown>
          : InferNode<Schemas[keyof Schemas], Schemas>;

/** Infer the selected configuration type from an OpenAPI document. */
export type InferOpenApiDocument<Doc, SchemaName = never> = Doc extends {
    components: { schemas: infer Schemas };
}
    ? [SchemaName] extends [never]
        ? InferSingleDocumentSchema<Schemas>
        : SchemaName extends keyof Schemas
          ? InferNode<Schemas[SchemaName], Schemas>
          : Record<string, unknown>
    : Record<string, unknown>;

type InferPlain<V> = V extends string
    ? string
    : V extends number
      ? number
      : V extends boolean
        ? boolean
        : V extends null
          ? null
          : V extends undefined
            ? undefined
            : V extends bigint
              ? bigint
              : V extends readonly (infer I)[]
                ? InferPlain<I>[]
                : V extends Record<string, any>
                  ? Simplify<{ -readonly [K in keyof V]: InferPlain<V[K]> }>
                  : unknown;

type WrapperSchemaName<O> = O extends { schema: infer N extends string }
    ? N
    : O extends { openApi: { schema: infer N extends string } }
      ? N
      : never;

type InferWrapper<V, F, O> = F extends 'plain'
    ? InferPlain<V>
    : F extends 'zod'
      ? V extends ZodType<infer T>
          ? T
          : unknown
      : F extends 'graphql'
        ? Record<string, unknown>
        : F extends 'openapi-3.0' | 'openapi-3.1'
          ? V extends { openapi: string } | { swagger: string }
              ? InferOpenApiDocument<V, WrapperSchemaName<O>>
              : InferSchemaRoot<V>
          : InferSchemaRoot<V>;

type IsSchemaNode<P> = P extends boolean
    ? true
    : P extends { $schema: string }
      ? true
      : P extends { $ref: string }
        ? true
        : P extends { $defs: Record<string, unknown> }
          ? true
          : P extends { definitions: Record<string, unknown> }
            ? true
            : P extends { type: string | readonly string[] }
              ? true
              : P extends { properties: Record<string, unknown> }
                ? true
                : P extends { items: unknown }
                  ? true
                  : P extends { anyOf: readonly unknown[] }
                    ? true
                    : P extends { oneOf: readonly unknown[] }
                      ? true
                      : P extends { allOf: readonly unknown[] }
                        ? true
                        : P extends { enum: readonly unknown[] }
                          ? true
                          : P extends { const: unknown }
                            ? true
                            : false;

/** Infer the statically known config type from any supported config schema input. */
export type InferConfig<P> = InferConfigInner<P, []>;

type InferConfigInner<P, Depth extends unknown[]> = Depth['length'] extends 12
    ? unknown
    : P extends ZodType<infer T>
      ? T
      : P extends SchemaInputWrapper<infer V, infer F, infer O>
        ? InferWrapper<V, F, O>
        : P extends { openapi: string }
          ? InferOpenApiDocument<P>
          : P extends { swagger: string }
            ? Record<string, unknown>
            : IsSchemaNode<P> extends true
              ? InferSchemaRoot<P>
              : P extends ConfigSchemaType
                ? Record<string, unknown>
                : string extends keyof P
                  ? Record<string, unknown>
                  : P extends readonly (infer I)[]
                    ? Simplify<UnionToIntersection<InferConfigInner<I, NextDepth<Depth>>>>
                    : P extends Record<string, any>
                      ? Simplify<{
                            -readonly [K in keyof P]: InferConfigInner<P[K], NextDepth<Depth>>;
                        }>
                      : WidenPrimitive<P>;
