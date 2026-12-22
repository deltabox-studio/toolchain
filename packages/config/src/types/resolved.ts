import type { MergeDeep, PartialDeep, Simplify } from 'type-fest';
import type { ZodType } from 'zod';

import type { CollectOptions } from './collect.js';
import type { InferConfig } from './infer.js';
import type { SchemaInputWrapper } from './json-schema.js';

type UnionToIntersection<U> = (U extends unknown ? (value: U) => void : never) extends (
    value: infer I
) => void
    ? I
    : never;

/**
 * Schema -> config object. Zod schemas infer their output; JSON Schema /
 * OpenAPI / untyped literals infer statically where possible.
 */
export type ConfigOf<P> = P extends ZodType<infer T> ? T : InferConfig<P>;

/** Infer the shape of an untyped/scoped/plain/JSON Schema/OpenAPI config schema. */
export type InferConfigSchema<P> = InferConfig<P>;

type SchemaTypeName =
    | 'string'
    | 'number'
    | 'integer'
    | 'boolean'
    | 'object'
    | 'array'
    | 'null'
    | 'any'
    | 'unknown';

type IsSingleSchemaInput<TSchema> = TSchema extends ZodType
    ? true
    : TSchema extends SchemaInputWrapper
      ? true
      : TSchema extends readonly unknown[]
        ? true
        : TSchema extends { openapi: string } | { swagger: string }
          ? true
          : TSchema extends
                  | { $schema: string }
                  | { $id: string }
                  | { $ref: string }
                  | { $anchor: string }
                  | { $dynamicRef: string }
                  | { $defs: Record<string, unknown> }
                  | { definitions: Record<string, unknown> }
                  | { properties: Record<string, unknown> }
                  | { anyOf: readonly unknown[] }
                  | { oneOf: readonly unknown[] }
                  | { allOf: readonly unknown[] }
                  | { not: unknown }
                  | { if: unknown }
                  | { prefixItems: readonly unknown[] }
                  | { additionalItems: unknown }
                  | { enum: readonly unknown[] }
                  | { const: unknown }
                  | { tsType: string }
                  | { items: Record<string, unknown> | boolean }
                  | { additionalProperties: unknown }
                  | { patternProperties: Record<string, unknown> }
                  | { propertyNames: unknown }
                  | { nullable: boolean }
                  | { dependentRequired: Record<string, unknown> }
                  | { dependentSchemas: Record<string, unknown> }
                  | { contains: unknown }
                  | { required: readonly string[] }
                  | { minLength: number }
                  | { maxLength: number }
                  | { pattern: string }
                  | { minimum: number }
                  | { maximum: number }
                  | { exclusiveMinimum: number | boolean }
                  | { exclusiveMaximum: number | boolean }
                  | { multipleOf: number }
                  | { minItems: number }
                  | { maxItems: number }
                  | { minProperties: number }
                  | { maxProperties: number }
                  | { uniqueItems: boolean }
            ? true
            : TSchema extends { type: infer T }
              ? T extends SchemaTypeName
                  ? true
                  : T extends readonly (infer I)[]
                    ? I extends SchemaTypeName
                        ? true
                        : false
                    : false
              : false;

/**
 * The scope names a schema exposes as statically known keys.
 *
 * A scope map (`{ server, cli }`) yields its own keys; a single Zod schema, an
 * array of schemas or a schema node yields `string` because its scopes are
 * resolved at runtime.
 */
type ConfigScopeKeysOf<TSchema> =
    IsSingleSchemaInput<TSchema> extends true
        ? string
        : TSchema extends Record<string, unknown>
          ? Extract<keyof TSchema, string>
          : string;

export type ConfigScopeKeys<TSchema> = ConfigScopeKeysOf<TSchema>;

/** The validated config value for one schema scope. */
export type ConfigScopeOf<TSchema, K extends string = string> = ConfigScopeOfInner<TSchema, K>;

type ConfigScopeOfInner<TSchema, K extends string> =
    IsSingleSchemaInput<TSchema> extends true
        ? ConfigOf<TSchema>
        : K extends keyof TSchema
          ? ConfigOf<TSchema[K]>
          : string extends K
            ? TSchema extends Record<string, ZodType | SchemaInputWrapper>
                ? ConfigOf<TSchema[keyof TSchema]>
                : ConfigOf<TSchema>
            : ConfigOf<TSchema>;

type OverrideOf<O> = O extends Record<string, any> ? PartialDeep<O> : {};

/** Merge overrides over the parser output. */
export type MergedConfig<P, O> = Simplify<MergeDeep<ConfigOf<P>, OverrideOf<O>>>;

type MaxDepth<O> = O extends { maxDepth: infer D }
    ? D extends number
        ? number extends D
            ? 8
            : D
        : 8
    : 8;

/** Enumerate nested dotted paths, bounded by a literal `maxDepth`. @default `8` */
export type DotPath<
    C,
    Depth extends number = 8,
    Acc extends unknown[] = [],
> = Acc['length'] extends Depth
    ? never
    : C extends readonly unknown[]
      ? never
      : C extends Record<string, any>
        ? {
              [K in keyof C & string]: K | `${K}.${DotPath<C[K], Depth, [...Acc, unknown]>}`;
          }[keyof C & string]
        : never;

export type PathUnion<C, O = {}> = DotPath<C, MaxDepth<O>>;

type LiteralPaths<F> = F extends string ? F : F extends readonly string[] ? F[number] : never;

type IsGlobString<S extends string> = S extends `${string}*${string}`
    ? true
    : S extends `${string}?${string}`
      ? true
      : S extends `${string}[${string}`
        ? true
        : S extends `${string}{${string}`
          ? true
          : false;

type HasGlobPath<F> =
    LiteralPaths<F> extends infer P ? (P extends string ? IsGlobString<P> : false) : false;

type IncludePaths<O, C> = O extends { include: infer F }
    ? [LiteralPaths<F>] extends [never]
        ? PathUnion<C, O>
        : Extract<PathUnion<C, O>, LiteralPaths<F>>
    : PathUnion<C, O>;

type ExcludePaths<O, _C> = O extends { exclude: infer F } ? LiteralPaths<F> : never;

type IsOptionalKey<C, K extends keyof C> = {} extends Pick<C, K> ? true : false;

type WithSelectedKey<C, K extends keyof C, V> =
    IsOptionalKey<C, K> extends true ? { [P in K]?: V } : { [P in K]: V };

type PickPath<C, P extends string> = C extends unknown
    ? C extends null | undefined
        ? C
        : P extends `${infer Head}.${infer Rest}`
          ? Head extends keyof C
              ? WithSelectedKey<C, Head, PickPath<C[Head], Rest>>
              : never
          : P extends keyof C
            ? Pick<C, P>
            : never
    : never;

type OmitPath<C, P extends string> = C extends unknown
    ? P extends `${infer Head}.${infer Rest}`
        ? Head extends keyof C
            ? {
                  [K in keyof C]: K extends Head ? OmitPath<C[Head], Rest> : C[K];
              }
            : C
        : Omit<C, P>
    : never;

type ApplyPaths<C, P extends string> = [P] extends [never]
    ? {}
    : Simplify<UnionToIntersection<P extends string ? PickPath<C, P> : never>>;

type ApplyExcludePaths<C, P extends string> = [P] extends [never]
    ? C
    : Simplify<UnionToIntersection<P extends string ? OmitPath<C, P> : never>>;

export type FilteredConfig<C, O> = O extends { include: unknown }
    ? true extends HasGlobPath<O extends { include: infer F } ? F : never>
        ? Partial<C>
        : ApplyPaths<C, IncludePaths<O, C>>
    : C;

export type ExcludedConfig<C, O> = O extends { exclude: unknown }
    ? true extends HasGlobPath<O extends { exclude: infer F } ? F : never>
        ? Partial<C>
        : ApplyExcludePaths<C, ExcludePaths<O, C>>
    : C;

/** The final correlated config result. */
export type ResolvedConfig<P, O, Options extends CollectOptions = CollectOptions> = Simplify<
    ExcludedConfig<FilteredConfig<MergedConfig<P, O>, Options>, Options>
>;
