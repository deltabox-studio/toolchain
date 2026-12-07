import type { OxfmtConfig } from './vendor/oxfmt-config.js';
import type { OxlintConfig } from './vendor/oxlint-config.js';

/** The Oxfmt options accepted by Vite+ (`toolchain.vite.fmt`). */
export type ToolchainOxfmtConfig = OxfmtConfig;

/** The Oxlint options accepted by Vite+ (`toolchain.vite.lint`). */
export type ToolchainOxlintConfig = OxlintConfig;

/** One `sortImports` custom group. */
export type FmtCustomGroup = NonNullable<
    Exclude<NonNullable<OxfmtConfig['sortImports']>, boolean>['customGroups']
>[number];
