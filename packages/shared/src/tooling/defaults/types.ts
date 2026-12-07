import type { OxfmtConfig } from '../../config/schema/generated/oxfmt-config.js';
import type { OxlintConfig } from '../../config/schema/generated/oxlint-config.js';

/** A deeply readonly view of a config object (for the literal default values). */
export type DeepReadonly<T> = T extends readonly (infer U)[]
    ? readonly DeepReadonly<U>[]
    : T extends object
      ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
      : T;

/** The Oxfmt options accepted by Vite+ (`toolchain.vite.fmt`). */
export type ToolchainOxfmtConfig = OxfmtConfig;

/** The Oxlint options accepted by Vite+ (`toolchain.vite.lint`). */
export type ToolchainOxlintConfig = OxlintConfig;
