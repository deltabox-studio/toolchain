import {
    sectionConfig,
    sectionEnabled,
    regenerateEnabled,
} from '@deltabox/toolchain/shared/config';
import {
    DEFAULT_FMT_RULES,
    mergeManagedJsonConfig,
    readJsonc,
} from '@deltabox/toolchain/shared/node';
import {
    type BiomeConfig,
    type SyncTask,
    type ToolchainConfig,
} from '@deltabox/toolchain/shared/types';
import {
    applyReplacementsDeep,
    isPlainObject,
    type Replacements,
} from '@deltabox/toolchain/shared/utils';

import {
    biomeLintConfig,
    biomeLintEnabled,
    biomeLintOverrides,
    biomeLintRegenerate,
} from '../lint/biome.js';
import type { UnmappedItem } from '../types/index.js';
import { findBiomeConfig } from './biome-detect.js';
import { mapBiomeToOxfmt } from './oxfmt-map.js';

type Json = Record<string, any>;

/** The Biome config schema written to generated `biome.json` files. */
export const BIOME_SCHEMA = 'https://biomejs.dev/schemas/2.5.13/schema.json';

/** The default Biome import groups (resolved from the Oxfmt sort defaults). */
function biomeSortGroups(): unknown[] {
    return [
        [':BUN:', ':NODE:'],
        ':BLANK_LINE:',
        [':PACKAGE:'],
        ':BLANK_LINE:',
        ['{{name}}', '{{name}}/**', '{{scope}}/**'],
        ':BLANK_LINE:',
        [':ALIAS:'],
        ':BLANK_LINE:',
        [':PATH:'],
    ];
}

/** Project the shared Oxfmt defaults onto a Biome formatter fragment. */
export function mapOxfmtToBiome(fmt: Json): Json {
    const formatter: Json = { enabled: true };
    if (typeof fmt.useTabs === 'boolean') formatter.indentStyle = fmt.useTabs ? 'tab' : 'space';
    if (typeof fmt.tabWidth === 'number') formatter.indentWidth = fmt.tabWidth;
    if (typeof fmt.printWidth === 'number') formatter.lineWidth = fmt.printWidth;
    if (typeof fmt.endOfLine === 'string') formatter.lineEnding = fmt.endOfLine;
    if (typeof fmt.bracketSpacing === 'boolean') formatter.bracketSpacing = fmt.bracketSpacing;
    if (typeof fmt.bracketSameLine === 'boolean') formatter.bracketSameLine = fmt.bracketSameLine;
    if (fmt.singleAttributePerLine === true) formatter.attributePosition = 'multiline';

    const js: Json = {};
    if (typeof fmt.singleQuote === 'boolean') {
        js.quoteStyle = fmt.singleQuote ? 'single' : 'double';
    }
    if (typeof fmt.jsxSingleQuote === 'boolean') {
        js.jsxQuoteStyle = fmt.jsxSingleQuote ? 'single' : 'double';
    }
    if (fmt.quoteProps === 'as-needed') js.quoteProperties = 'asNeeded';
    else if (fmt.quoteProps === 'consistent' || fmt.quoteProps === 'preserve') {
        js.quoteProperties = fmt.quoteProps;
    }
    if (fmt.trailingComma) js.trailingCommas = fmt.trailingComma;
    if (typeof fmt.semi === 'boolean') js.semicolons = fmt.semi ? 'always' : 'asNeeded';
    if (fmt.arrowParens) js.arrowParentheses = fmt.arrowParens === 'always' ? 'always' : 'asNeeded';
    if (typeof fmt.bracketSpacing === 'boolean') js.bracketSpacing = fmt.bracketSpacing;
    if (typeof fmt.bracketSameLine === 'boolean') js.bracketSameLine = fmt.bracketSameLine;

    const out: Json = { formatter };
    if (Object.keys(js).length > 0) out.javascript = { formatter: js };
    if (Array.isArray(fmt.ignorePatterns) && fmt.ignorePatterns.length > 0) {
        out.files = {
            includes: [
                ...new Set(
                    fmt.ignorePatterns.map((pattern: string) =>
                        pattern.startsWith('!') ? pattern : `!${pattern}`
                    )
                ),
            ],
        };
    }
    if (fmt.sortImports !== false && fmt.sortImports !== undefined) {
        out.assist = {
            enabled: true,
            actions: {
                source: {
                    organizeImports: {
                        level: 'on',
                        options: { groups: biomeSortGroups() },
                    },
                },
            },
        };
    }
    return out;
}

/** The default Biome formatter fragment (merged into the generated `biome.json`). */
export const biomeFmtConfig = mapOxfmtToBiome(DEFAULT_FMT_RULES as Json) as BiomeConfig;

/** Read a Biome config and map it to Oxfmt options. */
export function deriveBiomeOxfmt(
    cwd: string
): { oxfmt: Record<string, any>; unmapped: UnmappedItem[]; file: string } | undefined {
    const file = findBiomeConfig(cwd);
    if (!file) return undefined;
    return { ...mapBiomeToOxfmt(readJsonc(file)), file };
}

/**
 * Array directive that removes an entry from the base array during the merge.
 * The value after the prefix is JSON (or a raw string when it is not valid
 * JSON), so nested groups can be targeted with `$remove:["a","b"]`.
 */
export const BIOME_REMOVE_PREFIX = '$remove:';

/** Array directive that drops the base array before the patch entries are added. */
export const BIOME_RESET = '$reset';

/** Build the directive that removes `entry` from the default array. */
export function removeBiomeEntry(entry: unknown): string {
    return `${BIOME_REMOVE_PREFIX}${JSON.stringify(entry)}`;
}

function parseBiomeRemoval(raw: string): unknown {
    try {
        return JSON.parse(raw);
    } catch {
        return raw;
    }
}

function sameBiomeEntry(a: unknown, b: unknown): boolean {
    if (Object.is(a, b)) return true;
    if (Array.isArray(a) && Array.isArray(b)) {
        return a.length === b.length && a.every((entry, index) => sameBiomeEntry(entry, b[index]));
    }
    if (isPlainObject(a) && isPlainObject(b)) {
        const aKeys = Object.keys(a);
        const bKeys = Object.keys(b);
        return (
            aKeys.length === bKeys.length &&
            aKeys.every(key => key in b && sameBiomeEntry(a[key], b[key]))
        );
    }
    return false;
}

/**
 * Resolve the array directives in `patch` against `base`: `$remove:` entries
 * prune matching base entries, `$reset` drops the base array, and the remaining
 * entries are unioned on top. Directives never appear in the result.
 */
export function resolveBiomeArray(base: readonly unknown[], patch: readonly unknown[]): unknown[] {
    const removals: unknown[] = [];
    const additions: unknown[] = [];
    let reset = false;
    for (const entry of patch) {
        if (entry === BIOME_RESET) {
            reset = true;
        } else if (typeof entry === 'string' && entry.startsWith(BIOME_REMOVE_PREFIX)) {
            removals.push(parseBiomeRemoval(entry.slice(BIOME_REMOVE_PREFIX.length)));
        } else {
            additions.push(entry);
        }
    }
    const kept = (reset ? [] : base).filter(
        entry => !removals.some(target => sameBiomeEntry(entry, target))
    );
    return [...new Set([...kept, ...additions])];
}

/**
 * Merge an override over a base config: object keys merge recursively and
 * arrays are unioned, with `$remove:` / `$reset` directives resolved first so
 * defaults can be pruned or replaced (see {@link resolveBiomeArray}).
 */
export function mergeBiomeConfig(base: unknown, patch: unknown): unknown {
    if (Array.isArray(patch)) {
        return resolveBiomeArray(Array.isArray(base) ? base : [], patch);
    }
    if (isPlainObject(patch)) {
        const out: Record<string, unknown> = isPlainObject(base) ? { ...base } : {};
        for (const [key, value] of Object.entries(patch)) {
            out[key] = mergeBiomeConfig(out[key], value);
        }
        return out;
    }
    return patch;
}

/**
 * The full default Biome config. Biome uses a single `biome.json`, so the fmt
 * and lint fragments are deep-merged (arrays unioned) into one config.
 */
export const biomeConfig = {
    $schema: BIOME_SCHEMA,
    ...(mergeBiomeConfig(biomeFmtConfig, biomeLintConfig) as BiomeConfig),
} as BiomeConfig & { $schema: string };

/** Scope-only import groups (eg. `@org/**`) have no meaning without a scope. */
function withoutUnscopedGroups(value: unknown, replacements: Replacements): unknown {
    if (replacements.scope) return value;
    if (Array.isArray(value)) {
        return value
            .filter(
                entry =>
                    entry !== '{{scope}}' && entry !== '{{scope}}/**' && entry !== '!{{scope}}/**'
            )
            .map(entry => withoutUnscopedGroups(entry, replacements));
    }
    if (isPlainObject(value)) {
        return Object.fromEntries(
            Object.entries(value).map(([key, entry]) => [
                key,
                withoutUnscopedGroups(entry, replacements),
            ])
        );
    }
    return value;
}

/**
 * Render the Biome config for a project by resolving its replacement tokens
 * (`{{name}}` = unscoped project name, `{{scope}}` = npm scope, eg. `@org`)
 * and merging the consumer's `fmt.biome` / `lint.biome` options over the
 * defaults. Pass several patches to apply them in order (later patches see
 * earlier results).
 */
export function renderBiomeConfig(
    replacements: Replacements = {},
    overrides: Record<string, unknown> | Record<string, unknown>[] = {}
): Record<string, unknown> {
    let out = applyReplacementsDeep(
        withoutUnscopedGroups(biomeConfig, replacements) as Record<string, unknown>,
        replacements
    ) as Record<string, unknown>;
    const patches = Array.isArray(overrides) ? overrides : [overrides];
    for (const patch of patches) {
        const resolved = applyReplacementsDeep(
            withoutUnscopedGroups(patch, replacements) as Record<string, unknown>,
            replacements
        ) as Record<string, unknown>;
        out = mergeBiomeConfig(out, resolved) as Record<string, unknown>;
    }
    return out;
}

/** Serialize the rendered Biome config to JSON text. */
export function renderBiomeJson(
    replacements: Replacements = {},
    overrides: Record<string, unknown> | Record<string, unknown>[] = {},
    indent = 4
): string {
    return `${JSON.stringify(renderBiomeConfig(replacements, overrides), null, indent)}\n`;
}

/** Whether `fmt.biome` is opted in. */
export function biomeFmtEnabled(config: ToolchainConfig): boolean {
    const fmt = sectionEnabled(config.fmt) ? sectionConfig(config.fmt) : undefined;
    return fmt?.biome !== undefined && fmt.biome !== false;
}

/** Whether `fmt.biome` should regenerate managed files. */
export function biomeFmtRegenerate(config: ToolchainConfig): boolean {
    return (
        sectionEnabled(config.fmt) &&
        regenerateEnabled(config.fmt) &&
        sectionConfig(config.fmt)?.biome !== undefined &&
        sectionConfig(config.fmt)?.biome !== false
    );
}

/** The `fmt.biome` override patch, when configured. */
export function biomeFmtOverrides(config: ToolchainConfig): Record<string, unknown>[] {
    const fmt = sectionEnabled(config.fmt) ? sectionConfig(config.fmt)?.biome : undefined;
    return isPlainObject(fmt) ? [fmt] : [];
}

/** Collect `fmt.biome` / `lint.biome` as an ordered patch list. */
function biomeOverrides(config: ToolchainConfig): Record<string, unknown>[] {
    return [...biomeFmtOverrides(config), ...biomeLintOverrides(config)];
}

/**
 * The biome sync task: writes `biome.json` from the generic config, resolving
 * the `{{name}}` / `{{scope}}` tokens and merging `fmt.biome` / `lint.biome`.
 *
 * Biome is managed through the nested `fmt.biome` / `lint.biome` options only;
 * v3 removed the standalone top-level `biome` section.
 */
export function biomeSyncTask(): SyncTask {
    const enabledOptions = (config: ToolchainConfig): boolean =>
        biomeFmtEnabled(config) || biomeLintEnabled(config);
    return {
        name: 'biome',
        projectTypes: ['monorepo-root', 'monorepo-workspace', 'project'],
        enabled: enabledOptions,
        regenerate: config => biomeFmtRegenerate(config) || biomeLintRegenerate(config),
        run: ctx => {
            if (!enabledOptions(ctx.config)) return [];
            return [
                {
                    path: 'biome.json',
                    content: mergeManagedJsonConfig(
                        ctx,
                        'biome.json',
                        renderBiomeConfig(ctx.tokens, biomeOverrides(ctx.config))
                    ),
                },
            ];
        },
    };
}
