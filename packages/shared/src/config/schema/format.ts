import type { JsonObject } from 'type-fest';
import { z } from 'zod';

import type { BiomeConfig } from '../../types/vendor/biome-config.js';
import type { OxfmtConfig } from '../../types/vendor/oxfmt-config.js';
import type { OxlintConfig } from '../../types/vendor/oxlint-config.js';
import type {
    DprintConfig,
    EslintConfig,
    PrettierConfig,
} from '../../types/vendor/vendor-types.js';
import { externalConfigSchema } from './external.js';
import { withEnabled } from './meta.js';

/** A tool config: `true` for the defaults, `false` to disable, or its options. */
const toolOptions = <T>(schema: z.ZodType<T>) => z.union([z.boolean(), schema]);

const oxfmtOptions = externalConfigSchema<OxfmtConfig>(
    'Oxfmt configuration options.',
    'OxfmtConfig',
    'https://oxc.rs/docs/guide/usage/formatter/config-file-reference.html'
);

const oxlintOptions = externalConfigSchema<OxlintConfig>(
    'Oxlint configuration options.',
    'OxlintConfig',
    'https://oxc.rs/docs/guide/usage/linter/config-file-reference.html'
);

const prettierOptions = externalConfigSchema<PrettierConfig>(
    'Prettier configuration options.',
    'PrettierConfig',
    'https://prettier.io/docs/options'
);

const dprintOptions = externalConfigSchema<DprintConfig>(
    'Dprint configuration options.',
    'DprintConfig',
    'https://dprint.dev/config/'
);

const eslintOptions = externalConfigSchema<EslintConfig>(
    'ESLint configuration options.',
    'EslintConfig',
    'https://eslint.org/docs/latest/use/configure/configuration-files'
);

const biomeOptions = externalConfigSchema<BiomeConfig>(
    'Biome configuration options.',
    'BiomeConfig',
    'https://biomejs.dev/reference/configuration/'
);

const jsonObjectOptions = externalConfigSchema<JsonObject>(
    'Settings deep-merged over the generated editor defaults.',
    'JsonObject'
);

/**
 * Overrides/exclusions for the project-scoped VS Code settings added by
 * `fmt.vscode` / `lint.vscode`.
 */
export const vscodeSettingsSchema = z
    .object({
        overrides: jsonObjectOptions
            .describe('Settings deep-merged over the generated editor defaults.')
            .optional(),
        include: z
            .array(z.string())
            .describe(
                'Exact setting paths or glob patterns to keep from the generated defaults (eg. `[typescript*]`, `editor.*`). Ordered: prefix a pattern with `!` to undo an earlier match.'
            )
            .optional(),
        exclude: z
            .array(z.string())
            .describe(
                'Exact setting keys/paths or glob patterns to omit after `overrides` are applied (eg. `[typescript*]`, `editor.codeActionsOnSave`). Ordered: prefix a pattern with `!` to undo an earlier match.'
            )
            .optional(),
    })
    .meta({ id: 'ToolchainVscodeSettings' });

/** `true`/`false` or an options object for the VS Code editor defaults. */
const vscodeSetting = z
    .union([z.boolean(), vscodeSettingsSchema])
    .describe(
        'Add project-scoped VS Code settings: `true`/`false` or `{ overrides, include, exclude }` ' +
            '(existing keys are kept).'
    )
    .default(false)
    .optional();

/**
 * Formatter selection + options. `vite.fmt` is the Oxc formatter and overrides
 * `fmt.oxc` when both are present; the other tools are selected by precedence
 * (oxc > biome > prettier > dprint) for editor defaults.
 */
export const fmtConfigSchema = withEnabled(
    z.object({
        vscode: vscodeSetting,
        oxc: toolOptions(oxfmtOptions)
            .describe(
                'Oxfmt options (`true` = defaults, `false` = disabled). ' +
                    '`toolchain.vite.fmt` overrides these (deep merge).'
            )
            .optional(),
        biome: toolOptions(biomeOptions)
            .describe(
                'Biome formatter options (`true` = defaults, `false` = disabled); ' +
                    'merged into the generated `biome.json` (arrays union; ' +
                    '`$remove:`/`$reset` prune or replace them).'
            )
            .optional(),
        prettier: toolOptions(prettierOptions)
            .describe(
                'Prettier options (`true` = defaults, `false` = disabled); ' +
                    'merged into the generated `.prettierrc.json` / `.prettierignore`.'
            )
            .optional(),
        dprint: toolOptions(dprintOptions)
            .describe(
                'Dprint options (`true` = defaults, `false` = disabled); ' +
                    'merged into the generated `dprint.json`.'
            )
            .optional(),
    })
)
    .describe(
        'Formatter configuration: Oxc/Biome configs, editor defaults and source-tool options.'
    )
    .meta({ id: 'ToolchainFmtConfig' });

/** Linter selection + options (same shared shape as `fmt`, plus ESLint). */
export const lintConfigSchema = withEnabled(
    z.object({
        vscode: vscodeSetting,
        oxc: toolOptions(oxlintOptions)
            .describe(
                'Oxlint options (`true` = defaults, `false` = disabled). ' +
                    '`toolchain.vite.lint` overrides these (deep merge).'
            )
            .optional(),
        biome: toolOptions(biomeOptions)
            .describe(
                'Biome linter options (`true` = defaults, `false` = disabled); ' +
                    'merged into the generated `biome.json` (arrays union; ' +
                    '`$remove:`/`$reset` prune or replace them).'
            )
            .optional(),
        eslint: toolOptions(eslintOptions)
            .describe(
                'ESLint options (`true` = defaults, `false` = disabled); ' +
                    'merged into the generated `.eslintrc.json`.'
            )
            .optional(),
    })
)
    .describe('Linter configuration: Oxc/Biome configs, editor defaults and ESLint options.')
    .meta({ id: 'ToolchainLintConfig' });
