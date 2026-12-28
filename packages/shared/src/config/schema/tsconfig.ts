import type { TsConfigJson } from 'type-fest';
import { z } from 'zod';

import { externalConfigSchema } from './external.js';
import { withEnabled } from './meta.js';

const tsconfigOverride = (description: string) =>
    externalConfigSchema<TsConfigJson>(
        description,
        'TsConfigJson',
        'https://www.typescriptlang.org/tsconfig'
    );

/** Include/exclude globs for an auto-wiring switch. */
const tsconfigAutoFilters = z
    .object({
        include: z
            .array(z.string())
            .describe(
                'Only auto-wire entries matching these globs (`auto`: workspace dirs; ' +
                    '`aliasAuto`: rewritten alias keys; `refsAuto`: reference paths).'
            )
            .optional(),
        exclude: z
            .array(z.string())
            .describe('Skip entries matching these globs (same targets as `include`).')
            .optional(),
    })
    .meta({ id: 'ToolchainTsconfigAutoSetting' });

/**
 * A URL-rewrite-style rewrite of generated alias keys. JSON configs can only
 * express the string-pattern forms; `RegExp` patterns are available from TS/JS
 * configs (the generated types/docs use the `tsType` below).
 */
const tsconfigAliasRewrite = z
    .union([
        z.record(z.string(), z.string()),
        z.array(
            z.object({
                pattern: z.union([z.string(), z.array(z.string())]),
                replacement: z.string(),
            })
        ),
    ])
    .describe(
        'Rewrite the alias keys auto-wiring generates (custom keys are preserved). Patterns are ' +
            'URL-rewrite style: a string is a regular-expression source and replacements support ' +
            '`$1`, `$2`, ... capture groups. Examples: `{ "^@org/(.+)$": "@org/pkg/$1" }` ' +
            '(string patterns), `[{ pattern: /^@org\\/(.+)$/, replacement: "@org/pkg/$1" }]` ' +
            '(RegExp patterns), `[{ pattern: ["^@org/a$", "^@org/b$"], replacement: "@org/x" }]` ' +
            '(an array of keys), and an array of such rules (applied in order; the first matching ' +
            'rule wins). `RegExp` patterns are only available from TS/JS configs; JSON configs use ' +
            'string patterns.'
    )
    .meta({ tsType: 'ToolchainTsconfigAliasRewrite' });

/** How auto-wiring discovers a workspace's aliases. */
const tsconfigAliasMode = z
    .union([
        z.literal('auto'),
        z.literal('exports'),
        z.literal('project-structure'),
        z.array(z.union([z.literal('exports'), z.literal('project-structure')])),
    ])
    .describe(
        'Alias discovery: `auto` (exports, then the project structure), `exports` (package.json ' +
            'exports/types/main only), `project-structure` (scan the source tree), or an array ' +
            'combining `exports` and `project-structure`.'
    );

/** Include/exclude globs plus an alias rewrite for alias auto-wiring. */
const tsconfigAliasAutoFilters = tsconfigAutoFilters
    .extend({
        rewriteAlias: tsconfigAliasRewrite.optional(),

        modes: tsconfigAliasMode.optional(),
        prefix: z
            .string()
            .describe(
                'Prefix for generated aliases instead of the package scope (eg. `@` produces ' +
                    '`@/<package>` and `@/<package>/<subpath>`).'
            )
            .meta({ tsType: "'@' | (string & {})" })
            .optional(),
        devMode: z
            .boolean()
            .describe(
                'Resolve generated aliases to source files. Set false to point at the ' +
                    'distributed files instead.'
            )
            .default(true)
            .optional(),
        dist: z
            .string()
            .describe(
                'Output directory used to map source/dist targets (default: the workspace ' +
                    "tsconfig's `outDir`, then `dist`)."
            )
            .optional(),
    })
    .meta({ id: 'ToolchainTsconfigAliasAutoSetting' });

/** A switch that can also carry include/exclude globs (relative to the repo root). */
const tsconfigAutoSetting = (description: string) =>
    z.union([z.boolean(), tsconfigAutoFilters]).describe(description);

/** An alias auto-wiring switch (include/exclude globs plus `rewriteAlias`). */
const tsconfigAliasAutoSetting = (description: string) =>
    z.union([z.boolean(), tsconfigAliasAutoFilters]).describe(description);

/** Workspace tsconfig generation (aliases + project references). */
export const tsconfigConfigSchema = withEnabled(
    z.object({
        glob: z
            .union([z.string(), z.array(z.string())])
            .describe(
                'Glob(s) for the workspace default tsconfig files. Defaults to matching ' +
                    'every `defaultFile` recursively.'
            )
            .meta({ cli: { type: 'array', multiple: true } })
            .optional(),
        exclude: z
            .union([z.string(), z.array(z.string())])
            .describe(
                'Glob(s) to exclude from `glob`. Defaults to the common ignored paths ' +
                    '(`node_modules`, `.dbx`, `dist`, `build`, ...).'
            )
            .meta({ cli: { type: 'array', multiple: true } })
            .optional(),
        gitignore: z
            .boolean()
            .describe('Also respect `.gitignore` files (root + nested) when matching `glob`.')
            .default(true)
            .optional()
            .meta({
                cli: {
                    flag: '--no-gitignore',
                    type: 'boolean',
                    description: 'Do not respect .gitignore files.',
                },
            }),
        refs: z
            .boolean()
            .describe('Wire project references.')
            .default(false)
            .meta({ cli: {} })
            .optional(),
        composite: z
            .boolean()
            .describe('Emit `composite: true`.')
            .default(false)
            .meta({ cli: {} })
            .optional(),
        aliases: z
            .boolean()
            .describe('Inject path aliases.')
            .default(true)
            .optional()
            .meta({
                cli: {
                    flag: '--no-aliases',
                    type: 'boolean',
                    description: 'Skip path aliases.',
                },
            }),
        flattenRemoteExtends: z
            .boolean()
            .describe(
                'Inline the compiler options inherited from a remote `http(s)` `extends` chain ' +
                    'into the generated workspace configs. Useful when a tool ' +
                    'cannot follow a remote URL; path-valued options such as `paths`/`baseUrl` ' +
                    'are skipped because they describe the remote tree. Settings the generated ' +
                    'config already defines always win.'
            )
            .default(false)
            .meta({ cli: {} })
            .optional(),
        auto: tsconfigAliasAutoSetting(
            'Auto-generate the root workspaces tsconfig paths/references from the project graph. ' +
                'Set true to derive them from the project graph; set false to ' +
                'only use the entries you define yourself. An object additionally accepts ' +
                '`include`/`exclude`, `rewriteAlias`, `modes`, `prefix`, `devMode` and `dist`.'
        )
            .default(false)
            .meta({ cli: false })
            .optional(),
        aliasAuto: tsconfigAliasAutoSetting(
            'Auto-generate path aliases (defaults to `auto`; `aliases` must also be enabled). ' +
                'Accepts the same `include`/`exclude`/`rewriteAlias`/`modes`/`prefix`/`devMode`/' +
                '`dist` object as `auto`.'
        )
            .meta({ cli: false })
            .optional(),
        refsAuto: tsconfigAutoSetting(
            'Auto-generate project references (defaults to `auto`; `refs` must also be enabled).'
        )
            .meta({ cli: false })
            .optional(),
        autoSrcDir: z
            .string()
            .describe(
                'Source directory used to resolve workspace entry points when `package.json` ' +
                    "does not declare `exports`/`main`/`types` (default: the workspace's " +
                    'final tsconfig `rootDir`/`baseUrl`, falling back to `src`).'
            )
            .meta({ tsType: "'src' | '.' | (string & {})", cli: {} })
            .optional(),
        indent: z
            .number()
            .describe('JSON indentation.')
            .default(4)
            .meta({
                cliFlagShort: 'i',
                cli: {
                    parse: (value: string) => {
                        const text = value.trim();
                        if (!/^\d+$/.test(text)) {
                            throw new Error(
                                `invalid --indent "${text}" (expected a non-negative integer).`
                            );
                        }
                        return Number(text);
                    },
                },
            })
            .optional(),
        rootFile: z
            .string()
            .describe('The workspaces tsconfig file name that holds `paths` + `references`.')
            .default('tsconfig.workspaces.json')
            .meta({ cli: {} })
            .optional(),
        defaultFile: z
            .string()
            .describe('The workspace default tsconfig file name that the generator expands.')
            .default('tsconfig.default.json')
            .meta({ cli: {} })
            .optional(),
        buildFile: z
            .string()
            .describe('The workspace build tsconfig file name.')
            .default('tsconfig.build.json')
            .meta({ cli: {} })
            .optional(),
        baseFile: z
            .string()
            .describe('The root base tsconfig file name.')
            .default('tsconfig.base.json')
            .optional()
            .meta({ cli: false }),
        extends: z
            .object({
                base: z
                    .union([z.string(), z.array(z.string()), z.literal(false)])
                    .describe(
                        '`extends` written into scaffolded `tsconfig.base.json` files ' +
                            '(or `false` to remove the field).'
                    )
                    .optional(),
                default: z
                    .union([z.string(), z.array(z.string()), z.literal(false)])
                    .describe(
                        '`extends` written into scaffolded `tsconfig.default.json` files ' +
                            '(or `false` to remove the field).'
                    )
                    .optional(),
                build: z
                    .union([z.string(), z.array(z.string()), z.literal(false)])
                    .describe(
                        '`extends` written into scaffolded `tsconfig.build.json` files. ' +
                            'Default `./tsconfig.default.json`; use `./tsconfig.json` to ' +
                            'let builds reuse the path aliases (at the cost of pulling ' +
                            'workspace source into the build).'
                    )
                    .optional(),
            })
            .describe('Per-file `extends` overrides for generated/scaffolded tsconfig templates.')
            .meta({ cli: false })
            .optional(),
        overrides: z
            .object({
                base: tsconfigOverride(
                    'Deep-merged into the root base tsconfig (`baseFile`) during sync.'
                ).optional(),
                default: tsconfigOverride(
                    'Deep-merged into every workspace default tsconfig (`defaultFile`) during sync.'
                ).optional(),
                build: tsconfigOverride(
                    'Deep-merged into every workspace build tsconfig (`buildFile`) during sync.'
                ).optional(),
                root: tsconfigOverride(
                    'Deep-merged into the root workspaces tsconfig (`rootFile`) during sync.'
                ).optional(),
            })
            .describe(
                'Managed overrides deep-merged into the base/root/default/build tsconfig files ' +
                    'during sync. The originals are snapshotted in the manifest, so removing a ' +
                    'key reverts it (restoring the original value when the file defined one).'
            )
            .meta({ id: 'ToolchainTsconfigOverrides', cli: false })
            .optional(),
    })
)
    .describe('Workspace tsconfig generation (path aliases + project references).')
    .meta({ id: 'ToolchainTsconfigConfig' });
