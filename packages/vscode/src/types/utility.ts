import type { Simplify } from 'type-fest';

/** A literal template token-to-value map (eg. `DBX_NONCE` -> the nonce). */
export type StringTokenValues = Record<string, string | number | boolean | null | undefined>;

export type SplitPathSegments<
    Source extends string,
    Head extends string = string,
    Leaf extends string = string,
> = Source extends `${infer H extends Head}.${infer L extends Leaf}` ? [H, L] : never;

export type PathHead<
    Source extends string,
    Leaf extends string = string,
> = Source extends `${infer H}.${Leaf}` ? H : never;

export type PathLeaf<Source extends string, Head extends string = string> = Source extends Head
    ? Source
    : Source extends `${Head}.${infer L}`
      ? L
      : never;

export type MappedShorthandPath<
    Source extends string,
    Head extends string,
    TSimplify extends boolean = true,
> = TSimplify extends true
    ? Simplify<{
          [K in PathLeaf<Source, Head>]: K extends Source ? K : `${Head}.${K}`;
      }>
    : {
          [K in PathLeaf<Source, Head>]: K extends Source ? K : `${Head}.${K}`;
      };

/** Options for `sanitizePathForDisplay`; useful for deterministic tests. */
export interface SanitizePathOptions {
    /** The home directory. @default os.homedir() */
    home?: string;
    /** The environment to read system directories from. @default process.env */
    env?: NodeJS.ProcessEnv;
    /** The platform whose path rules to use. @default process.platform */
    platform?: NodeJS.Platform;
}
