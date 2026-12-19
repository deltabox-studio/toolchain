import type { PackageJson } from 'type-fest';
import { z } from 'zod';

import { externalConfigSchema } from './external.js';
import { configJsonValueSchema } from './json.js';
import { section, withEnabled } from './meta.js';
import {
    azureWorkflowSettingSchema,
    githubWorkflowSettingSchema,
    gitlabWorkflowSettingSchema,
    workflowOptionsSchema,
} from './workflow.js';

/** Branch globs the generated changelog/CI workflows target. */
export const changelogBranchesConfigSchema = z
    .object({
        main: z
            .union([z.string(), z.array(z.string())])
            .describe('Branch glob(s) the CI + release workflows run on, and the release PR base.')
            .default(['main'])
            .optional(),
        dev: z
            .union([z.string(), z.array(z.string())])
            .describe(
                'Branch glob(s) the changelog/version workflow runs on. No default: ' +
                    'when omitted it reuses `main` (so a single-branch repo needs no `dev`).'
            )
            .optional(),
    })
    .describe('Branches the generated workflows target.')
    .meta({ id: 'ChangelogBranchesConfig' });

/** Shared target selector for scoped changelog options and text entries. */
export const changelogTargetSelectorSchema = z
    .object({
        target: z
            .string()
            .describe(
                'A workspace path relative to the repository root (`.` for the root), or ' +
                    'a glob such as `apps/*`. When omitted the entry applies to every target.'
            )
            .optional(),
        include: z
            .union([z.string(), z.array(z.string())])
            .describe(
                'Only apply to workspaces whose repo-relative directory matches one of ' +
                    'these globs (tsconfig-style include).'
            )
            .optional(),
        exclude: z
            .union([z.string(), z.array(z.string())])
            .describe('Skip workspaces whose repo-relative directory matches these globs.')
            .optional(),
    })
    .describe('Selects the workspace/root a changelog option or text entry applies to.')
    .meta({ id: 'ChangelogTargetSelector' });

const changelogTargetSelectorShape = {
    target: changelogTargetSelectorSchema.shape.target,
    include: changelogTargetSelectorSchema.shape.include,
    exclude: changelogTargetSelectorSchema.shape.exclude,
};

/** A plain string intro/outro entry. */
const changelogTextContentEntrySchema = z
    .object({
        enabled: z.boolean().describe('Set false to skip this entry.').default(true).optional(),
        ...changelogTargetSelectorShape,
        content: z.string().describe('The text inserted into the changelog entry.'),
        file: z.never().optional().describe('Not allowed with `content`.'),
    })
    .meta({ id: 'ChangelogTextContentEntry' });

/** A file-backed intro/outro entry. */
const changelogTextFileEntrySchema = z
    .object({
        enabled: z.boolean().describe('Set false to skip this entry.').default(true).optional(),
        ...changelogTargetSelectorShape,
        content: z.never().optional().describe('Not allowed with `file`.'),
        file: z
            .string()
            .describe(
                'Path to a file containing the text (relative to the repository root or ' +
                    'absolute). It is read at changelog-generation time.'
            ),
    })
    .meta({ id: 'ChangelogTextFileEntry' });

/** One intro/outro entry. */
export const changelogTextEntrySchema = z
    .union([changelogTextContentEntrySchema, changelogTextFileEntrySchema])
    .describe('A changelog intro/outro entry (`content` or `file`, plus the target selector).')
    .meta({ id: 'ChangelogTextEntry' });

/** An intro/outro setting: one entry or an array (`Arrayable`). */
export const changelogTextSettingSchema = z
    .union([changelogTextEntrySchema, z.array(changelogTextEntrySchema)])
    .describe('A changelog intro/outro entry or an array of entries (`Arrayable`).')
    .meta({ id: 'ChangelogTextSetting' });

/**
 * A scoped option: the base value, or `{ target?, ...selector, options }`.
 * `id` names the scoped object so generated types reference it instead of
 * repeating the same inline object for every use.
 */
function changelogTargetedOption<T extends z.ZodTypeAny>(base: T, id: string) {
    const scoped = z
        .object({
            ...changelogTargetSelectorShape,
            options: base,
        })
        .describe('The option value plus the targets it applies to.')
        .meta({ id });
    // The scoped form comes first: the base may be an all-optional object
    // (bump matchers / commit formatting), which would otherwise match
    // `{ target, options }` first and strip the two scoped keys. Arrays keep
    // the same per-entry order so a mixed `['feat', { target, options }]`
    // preserves the scoped entry instead of falling into the base array branch.
    return z.union([scoped, z.array(z.union([scoped, base])), base]);
}

/** commitlint output location plus the Conventional-Commits allow-lists. */
export const changelogCommitlintConfigSchema = withEnabled(
    z.object({
        dir: z
            .string()
            .describe(
                'Directory the generated `commitlint.config.mjs` is written to ' +
                    '(default: the project root). The generated commit hook and CI use ' +
                    '`--config` to point at it.'
            )
            .optional(),
        types: z.array(z.string()).describe('Allowed commit types (commitlint).').optional(),
        scopes: z.array(z.string()).describe('Allowed commit scopes (commitlint).').optional(),
        extends: z
            .union([z.string(), z.array(z.string())])
            .describe(
                'Additional commitlint configs to extend after `@commitlint/config-conventional`.'
            )
            .optional(),
        rules: z
            .record(z.string(), configJsonValueSchema)
            .describe('Additional/overriding commitlint rules merged over the generated rules.')
            .optional(),
    }),
    'Enable commitlint (default true when the changelog is enabled). Set false to ' +
        'generate changelogs without the Conventional-Commits pipeline.'
)
    .describe('commitlint config, output location and allow-lists.')
    .meta({ id: 'ChangelogCommitlintConfig' });

/** Which `package.json` versions a changelog run bumps. */
export const changelogVersioningTargetSchema = z
    .enum(['uniform', 'root-only', 'individual'])
    .describe('Where the changelog version bump is applied.')
    .meta({ id: 'ChangelogVersioningTarget' });

/** A Conventional-Commits commit passed to changelog callbacks. */
const changelogCommitRecordSchema = z.object({
    hash: z.string().describe('The full commit hash.'),
    subject: z.string().describe('The commit subject line.'),
    body: z.string().describe('The commit body (including any footers).'),
    author: z.string().describe('The commit author name.'),
    authorEmail: z.string().describe('The commit author email.'),
});

/** A resolved commit author passed to commit-format callbacks. */
const changelogAuthorInfoSchema = z.object({
    name: z.string().describe('The author display name.'),
    url: z.string().describe('The author profile URL.').optional(),
});

/** A resolved issue reference passed to commit-format callbacks. */
const changelogIssueInfoSchema = z.object({
    number: z.number().describe('The issue number.'),
    title: z.string().describe('The issue title.').optional(),
    url: z.string().describe('The issue URL.').optional(),
});

/** The non-callback commit formatting/credit options. */
const changelogCommitFormatShape = {
    author: z.boolean().describe('Include the `by <author>` credit.').default(true).optional(),
    commitSha: z.boolean().describe('Include the commit hash link.').default(true).optional(),
    issues: z.boolean().describe('Include issue/fixes links.').default(true).optional(),
    authorAvatar: z
        .boolean()
        .describe('Prefix the author with their GitHub avatar.')
        .default(false)
        .optional(),
};

/** The context handed to a custom commit line formatter. */
const changelogCommitFormatContextSchema = z.object({
    commit: changelogCommitRecordSchema,
    repo: z.string().describe('The GitHub `owner/repo` slug.').optional(),
    author: changelogAuthorInfoSchema,
    issues: z.array(changelogIssueInfoSchema),
    options: z.object(changelogCommitFormatShape),
});

/** A custom commit line formatter (TS/JS configs only). */
const changelogCommitFormatCallbackSchema = z
    .function({
        input: [changelogCommitFormatContextSchema],
        output: z.string(),
    })
    .describe('Fully custom commit line formatter (TS/JS configs only; return the bullet body).')
    .meta({ tsType: '((ctx: ChangelogCommitFormatContext) => string)' });

/** The `<summary>` presentation shared by every details toggle and matcher. */
const changelogDetailsOptionsShape = {
    title: z.string().describe('Custom `<summary>` text.').optional(),
    expanded: z.boolean().describe('Render the collapsible open by default.').optional(),
    minCommits: z
        .number()
        .int()
        .nonnegative()
        .describe(
            'Minimum entries in the section before wrapping (nested overrides the top-level default).'
        )
        .optional(),
};

/** Shared details presentation: custom title, expanded state and minimum count. */
export const changelogDetailsOptionsSchema = z
    .object(changelogDetailsOptionsShape)
    .describe('Collapsible presentation: summary text, expanded state and minimum entry count.')
    .meta({ id: 'ChangelogDetailsOptions' });

/** One details toggle: `true`/`false` or custom presentation options. */
export const changelogDetailsToggleSchema = z
    .union([z.boolean(), changelogDetailsOptionsSchema])
    .describe('Enable/disable this collapsible, optionally with a title/expanded state.');

/** A regex/string matcher used by `details.custom`. */
const changelogDetailsPatternSchema = z
    .custom<RegExp | string>(value => typeof value === 'string' || value instanceof RegExp)
    .describe('A string or regular expression (TS/JS configs only for RegExp).')
    .meta({ tsType: 'RegExp | string' });

/** A custom details matcher: a regex/string, or a start/end marker pair. */
const changelogDetailsCustomSchema = z
    .union([
        changelogDetailsPatternSchema,
        changelogDetailsOptionsSchema
            .extend({
                start: changelogDetailsPatternSchema.describe('The opening marker.').optional(),
                end: changelogDetailsPatternSchema.describe('The closing marker.').optional(),
            })
            .describe('A start/end marker pair with optional presentation options.'),
    ])
    .describe('A custom collapsible matcher.')
    .meta({ id: 'ChangelogDetailsCustom' });

/** Markdown `<details>` wrapping for changelog sections and text. */
export const changelogDetailsConfigSchema = z
    .union([
        z.boolean(),
        z.object({
            enabled: z
                .boolean()
                .describe('Enable/disable details wrapping.')
                .default(true)
                .optional(),
            lifecycle: z
                .enum(['after', 'before'])
                .describe(
                    'Apply details after the changelog formatting pipeline (default `after`, so ' +
                        'custom searches regex-match the formatted text) or before it (`before`).'
                )
                .default('after')
                .optional(),
            minCommits: z
                .number()
                .int()
                .nonnegative()
                .describe(
                    'Default minimum entries for every details section (a nested minCommits wins; the body defaults to 10).'
                )
                .optional(),
            descriptions: changelogDetailsToggleSchema
                .describe(
                    'Wrap a commit with a description in a collapsible whose summary is the commit line (the `title` option is ignored).'
                )
                .default(true)
                .optional(),
            body: changelogDetailsToggleSchema
                .describe(
                    'Wrap the version body in a collapsible titled Release notes (default false; enabled by default with release body wrapping; requires 10 commits by default).'
                )
                .optional(),
            releaseNotes: changelogDetailsToggleSchema
                .describe('Wrap the release body entry in a collapsible titled Release notes.')
                .optional(),
            intro: changelogDetailsToggleSchema
                .describe('Wrap the intro text in a collapsible.')
                .optional(),
            outro: changelogDetailsToggleSchema
                .describe('Wrap the outro text in a collapsible.')
                .optional(),
            footer: changelogDetailsToggleSchema
                .describe('Wrap the package-changes footer in a collapsible.')
                .optional(),
            breaking: changelogDetailsToggleSchema
                .describe('Wrap the breaking-changes section in a collapsible.')
                .optional(),
            types: z
                .union([changelogDetailsToggleSchema, z.array(z.string())])
                .describe(
                    'Wrap these CC type sections (all types when `true`; enabled by default).'
                )
                .optional(),
            custom: z
                .union([changelogDetailsCustomSchema, z.array(changelogDetailsCustomSchema)])
                .describe('Wrap matching text (the match or `start` match becomes the summary).')
                .optional(),
        }),
    ])
    .describe(
        'Wrap changelog sections/text in markdown `<details>` collapsibles. `true` enables ' +
            'descriptions, release notes, breaking changes and type sections; use an object or ' +
            '`false` to opt out.'
    )
    .meta({ id: 'ChangelogDetailsConfig' });

/** Commit message formatting/credit options (or a custom formatter callback). */
export const changelogCommitFormatConfigSchema = z
    .object({
        ...changelogCommitFormatShape,
        format: changelogCommitFormatCallbackSchema.optional(),
        details: changelogDetailsConfigSchema.optional(),
    })
    .describe('Commit message formatting/credit options.')
    .meta({ id: 'ChangelogCommitFormatConfig' });

/** The context handed to a custom changelog provider. */
const changelogProviderContextSchema = z.object({
    cwd: z.string().describe('The repository root.'),
    changelog: externalConfigSchema<Record<string, unknown>>(
        'The resolved changelog config.',
        'ChangelogConfig'
    ).optional(),
    records: z.array(changelogCommitRecordSchema).describe('The commits in the scanned range.'),
});

/** A custom changelog provider callback (TS/JS configs only). */
const changelogProviderCallbackSchema = z
    .function({
        input: [changelogProviderContextSchema],
        output: z.union([z.string(), z.void()]),
    })
    .describe('A custom provider callback returning the changelog body (TS/JS configs only).')
    .meta({ tsType: '((ctx: ChangelogProviderContext) => string | void)' });

/** A custom changelog provider object. */
export const changelogProviderConfigSchema = z
    .object({
        id: z.string().describe('The provider id.'),
        run: changelogProviderCallbackSchema,
    })
    .describe('A custom changelog provider object.')
    .meta({ id: 'ChangelogProviderConfig' });

/** `default`, `changesets`, a provider id, a custom provider, or a callback. */
export const changelogProviderSettingSchema = z
    .union([z.string(), changelogProviderConfigSchema, changelogProviderCallbackSchema])
    .describe(
        '`default`, `changesets`, a built-in provider id, a custom provider object, or a ' +
            'callback (TS/JS configs only). An unknown string id fails the run.'
    );

/** The context handed to custom bump-rule callbacks. */
const changelogBumpRuleContextSchema = z.object({
    env: z.record(z.string(), z.string()).describe('The process environment.'),
    logger: z.any().describe('The toolchain logger (runtime-only).'),
    packageJson: externalConfigSchema<PackageJson>(
        'The package.json content.',
        'PackageJson'
    ).optional(),
    breaking: z
        .boolean()
        .or(z.enum(['conventional', 'any']))
        .describe('How breaking changes are detected.')
        .optional(),
    commit: changelogCommitRecordSchema,
    level: z.enum(['major', 'minor', 'patch']).describe('The bump level being evaluated.'),
});

/** A custom bump-rule callback (TS/JS configs only). */
const changelogBumpRuleCallbackSchema = z
    .function({
        input: [changelogBumpRuleContextSchema],
        output: z.union([z.boolean(), z.enum(['major', 'minor', 'patch'])]),
    })
    .describe('A custom bump matcher (TS/JS configs only).')
    .meta({
        tsType: '((ctx: ChangelogBumpRuleCallbackContext) => boolean | "major" | "minor" | "patch")',
    });

/** A declarative bump matcher (type/scope/pattern/breaking). */
export const changelogBumpRuleMatchSchema = z
    .object({
        breaking: z
            .boolean()
            .describe('Match only commits whose breaking state equals this value.')
            .optional(),
        type: z.string().describe('Match this Conventional-Commits type.').optional(),
        types: z.array(z.string()).describe('Match any of these CC types.').optional(),
        scope: z.string().describe('Match this Conventional-Commits scope.').optional(),
        scopes: z.array(z.string()).describe('Match any of these CC scopes.').optional(),
        pattern: z.string().describe('Match this regular expression.').optional(),
        match: z.string().describe('Match this substring.').optional(),
    })
    .describe('A declarative bump matcher.')
    .meta({ id: 'ChangelogBumpRuleMatch' });

/** A bump rule value: a boolean, substring/regex, matcher, or callback. */
const changelogBumpRuleValueSchema = z.union([
    z.boolean(),
    z.string(),
    changelogBumpRuleMatchSchema,
    changelogBumpRuleCallbackSchema,
]);

/** A bump rule: a value or a list of values (any match wins). */
export const changelogBumpRuleSchema = z
    .union([changelogBumpRuleValueSchema, z.array(changelogBumpRuleValueSchema)])
    .describe('A bump rule: a matcher/callback or a list of matchers/callbacks.')
    .meta({ id: 'ChangelogBumpRule' });

/** A bump rule scoped to a target (`{ target?, include?, exclude?, options }`). */
const changelogTargetedBumpSchema = changelogTargetedOption(
    changelogBumpRuleSchema,
    'ChangelogTargetedBump'
).describe('A bump rule globally, or per-target via `{ target, include, exclude, options }`.');

/** A version matcher used by `versioning.skip`. */
const changelogSkipPatternSchema = z.object({
    pattern: z
        .string()
        .describe('A regular expression matched against the version that would be written.')
        .optional(),
    match: z.string().describe('A substring of the version that would be written.').optional(),
});

/** The context handed to a custom version-skip predicate. */
const changelogSkipContextSchema = z.object({
    version: z.string().describe('The version that would be written next.'),
    current: z.string().describe('The version the bump started from.'),
    level: z.enum(['major', 'minor', 'patch']).describe('The semver bump being applied.'),
});

/** A custom version-skip predicate (TS/JS configs only). */
const changelogSkipCallbackSchema = z
    .function({
        input: [changelogSkipContextSchema],
        output: z.boolean(),
    })
    .describe('Return true to skip the candidate version (TS/JS configs only).')
    .meta({ tsType: '((ctx: ChangelogSkipContext) => boolean)' });

/** One `versioning.skip` value: an exact version, false, a matcher or a callback. */
const changelogSkipValueSchema = z.union([
    z.literal(false),
    z.string().describe('Skip this exact version (eg. `2.1.4`).'),
    changelogSkipPatternSchema,
    changelogSkipCallbackSchema,
]);

/** Skip one or more candidate versions (a value or a list of values). */
export const changelogSkipSettingSchema = z
    .union([changelogSkipValueSchema, z.array(changelogSkipValueSchema)])
    .describe(
        'Skip one or more candidate versions: an exact version string such as `2.1.4`, ' +
            '`false` (disabled), `{ pattern }` / `{ match }` against the candidate version, ' +
            'or a callback (TS/JS configs only). A list skips any matching version.'
    )
    .meta({ id: 'ChangelogSkipSetting' });

/** Options for `ci.changelog.versioning` when configured as an object. */
export const changelogVersioningConfigSchema = z
    .object({
        target: changelogVersioningTargetSchema
            .describe(
                '`uniform` bumps the root and every workspace to one shared version; ' +
                    '`root-only` bumps the root only; `individual` bumps each changed ' +
                    'workspace independently.'
            )
            .default('uniform')
            .optional(),
        workspaces: z
            .array(z.string())
            .describe(
                'Glob patterns selecting the workspaces to version (relative to the ' +
                    'root). Defaults to the root `package.json` `workspaces` field; when ' +
                    'there is none the root `package.json` is used on its own.'
            )
            .optional(),
        prerelease: changelogTargetedOption(
            z
                .string()
                .regex(/^[0-9A-Za-z-]+$/)
                .describe(
                    'Opt into a prerelease cycle (eg. `beta`, `rc`). Stable versions bump ' +
                        'their core and start at `<tag>.0`; existing prereleases keep their ' +
                        'core and increment the counter for the same tag, so the suffix is ' +
                        'never appended twice.'
                ),
            'ChangelogTargetedPrerelease'
        )
            .describe('The prerelease tag globally, or per-target via `{ target, options }`.')
            .optional(),
        bump: z
            .object({
                major: changelogTargetedBumpSchema.optional(),
                minor: changelogTargetedBumpSchema.optional(),
                patch: changelogTargetedBumpSchema.optional(),
            })
            .describe(
                'Custom bump rules for major/minor/patch (matchers or callbacks), globally ' +
                    'or per-target via `{ target, options }`. Configuring any level replaces ' +
                    'Conventional-Commits detection for that target; the result is at least a ' +
                    'patch bump.'
            )
            .optional(),
        allowOverBump: changelogTargetedOption(
            z
                .boolean()
                .describe('Apply a bump once per matching change instead of once per run.')
                .default(false),
            'ChangelogTargetedAllowOverBump'
        )
            .describe('Enable over-bumping globally, or per-target via `{ target, options }`.')
            .optional(),
        skip: changelogTargetedOption(changelogSkipSettingSchema, 'ChangelogTargetedSkip')
            .describe(
                'Skip one or more candidate versions globally, or per-target via ' +
                    '`{ target, options }`. A skipped bump advances the constrained semver ' +
                    'index (odd majors move the major; a skipped minor or patch advances that ' +
                    'index) until it produces a version that no skip matcher matches.'
            )
            .optional(),
        commit: changelogTargetedOption(
            changelogCommitFormatConfigSchema.describe(
                'Commit message formatting/credit options (with an optional formatter callback).'
            ),
            'ChangelogTargetedCommit'
        )
            .describe('Commit formatting globally, or per-target via `{ target, options }`.')
            .optional(),
        provider: changelogTargetedOption(
            changelogProviderSettingSchema.describe(
                '`default`, `changesets`, a built-in provider id, or a custom provider/callback.'
            ),
            'ChangelogTargetedProvider'
        )
            .describe(
                'The provider globally, or per-target via `{ target, options }`. The ' +
                    '`changesets` provider is repository-wide and runs once when any versioned ' +
                    'target selects it.'
            )
            .optional(),
    })
    .describe('Automatic version bumping options.')
    .meta({ id: 'ChangelogVersioningConfig' });

/** Automatic version bumping: `true`, `false`, or a set of options. */
export const changelogVersioningSchema = z
    .union([z.boolean(), changelogVersioningConfigSchema])
    .describe('Automatic version bumping when a changelog entry is generated.')
    .default(true)
    .meta({ id: 'ChangelogVersioning' });

/** The subset of a grouped changelog item exposed to group callbacks. */
const changelogGroupItemSchema = z.object({
    parsed: z.object({
        type: z.string().describe('The Conventional-Commits type.'),
        scope: z.string().describe('The Conventional-Commits scope.').optional(),
        breaking: z.boolean().describe('Whether the commit is a breaking change.'),
        rest: z.string().describe('The subject after the CC type/scope prefix.'),
    }),
    text: z.string().describe('The rendered commit bullet.'),
    bodyParagraphs: z
        .array(z.array(z.string()))
        .describe('The commit description split into paragraphs of lines.'),
});

/** The context passed to the whole `groups` callback. */
const changelogGroupsContextSchema = z.object({
    types: z.array(z.string()).describe('The CC types present in the current changelog.'),
    items: z.array(changelogGroupItemSchema).describe('Every item being grouped.'),
});

/** The context passed to a per-group title/order/hidden callback. */
const changelogGroupContextSchema = changelogGroupsContextSchema.extend({
    type: z.string().describe('The CC type of this group.'),
    defaultTitle: z.string().describe('The built-in title for this type.'),
    index: z.number().describe('The group position in the configured/default order.'),
    groupItems: z.array(changelogGroupItemSchema).describe('The items in this group.'),
});

const changelogGroupTitleCallbackSchema = z
    .function({ input: [changelogGroupContextSchema], output: z.string() })
    .describe('A custom group title callback (TS/JS configs only).')
    .meta({ tsType: '((ctx: ChangelogGroupContext) => string)' });

const changelogGroupOrderCallbackSchema = z
    .function({ input: [changelogGroupContextSchema], output: z.number() })
    .describe('A custom group order callback (TS/JS configs only).')
    .meta({ tsType: '((ctx: ChangelogGroupContext) => number)' });

const changelogGroupHiddenCallbackSchema = z
    .function({ input: [changelogGroupContextSchema], output: z.boolean() })
    .describe('A custom group hidden callback (TS/JS configs only).')
    .meta({ tsType: '((ctx: ChangelogGroupContext) => boolean)' });

/** One group entry: a CC type, or its type + custom presentation. */
export const changelogGroupConfigSchema = z
    .object({
        type: z
            .string()
            .describe('The CC type (required for object entries in an array).')
            .optional(),
        title: z
            .union([z.string(), changelogGroupTitleCallbackSchema])
            .describe('Custom heading title (or callback; TS/JS configs only).')
            .optional(),
        order: z
            .union([z.number(), changelogGroupOrderCallbackSchema])
            .describe('Sort position; lower comes first (or callback; TS/JS configs only).')
            .optional(),
        hidden: z
            .union([z.boolean(), changelogGroupHiddenCallbackSchema])
            .describe('Omit this group from the rendered changelog (or callback; TS/JS only).')
            .optional(),
    })
    .describe('One Conventional-Commits group.')
    .meta({ id: 'ChangelogGroupOptions' });

const changelogGroupsArraySchema = z
    .array(z.union([z.string(), changelogGroupConfigSchema]))
    .describe('An ordered list of CC types or group objects.');

const changelogGroupsRecordSchema = z
    .record(z.string(), z.union([z.string(), changelogGroupConfigSchema, z.boolean()]))
    .describe('A CC type to title/options/visibility record.');

const changelogGroupsCallbackSchema = z
    .function({
        input: [changelogGroupsContextSchema],
        output: z.union([changelogGroupsArraySchema, changelogGroupsRecordSchema]),
    })
    .describe('A custom group builder (TS/JS configs only).')
    .meta({ tsType: '((ctx: ChangelogGroupsContext) => ChangelogGroupsSetting)' });

/** The `changelog.groups` setting: an array, a record, or a callback. */
export const changelogGroupsSettingSchema = z
    .union([changelogGroupsArraySchema, changelogGroupsRecordSchema, changelogGroupsCallbackSchema])
    .describe(
        'Conventional-Commits group order/titles: an ordered array of CC types or ' +
            '`{ type, title, order, hidden }`, a type->title/options record, or a ' +
            'callback (TS/JS configs only).'
    );

const changelogBreakingPatternSchema = z.object({
    pattern: z
        .string()
        .describe('A regular expression matched against the subject and body.')
        .optional(),
    match: z.string().describe('A substring matched against the subject and body.').optional(),
});

export const changelogBreakingCallbackSchema = z
    .function({
        input: [
            z.object({
                subject: z.string().describe('The Conventional-Commits subject.'),
                body: z.string().describe('The commit body (including any footers).'),
            }),
        ],
        output: z.boolean(),
    })
    .describe('A custom breaking-change predicate (TS/JS configs only).')
    .meta({ tsType: '((commit: ChangelogBreakingCommit) => boolean)' });

/** How breaking changes are detected. */
export const changelogBreakingSettingSchema = z
    .union([
        // `false` disables detection; `true` keeps the Conventional-Commits
        // default (same as `conventional` / omitted).
        z.boolean(),
        z.enum(['conventional', 'any']),
        changelogBreakingPatternSchema,
        changelogBreakingCallbackSchema,
    ])
    .describe(
        'How breaking changes are detected: `conventional` / `true` (default: a `!` in the ' +
            'CC subject or a `BREAKING CHANGE:` footer), `any` (legacy loose match), ' +
            '`false` (disable), `{ pattern }` / `{ match }`, or a callback (TS/JS ' +
            'configs only).'
    );

/** One commit-display filter (matches when every provided field matches). */
export const changelogCommitFilterSchema = z
    .object({
        type: z
            .union([z.string(), z.array(z.string())])
            .describe('Conventional-Commits type(s) to match (case-insensitive).')
            .optional(),
        scope: z
            .union([z.string(), z.array(z.string())])
            .describe('Conventional-Commits scope(s) to match (case-insensitive).')
            .optional(),
        pattern: z
            .string()
            .describe(
                'Substring or regular expression (`/pattern/flags`) matched against the subject + body.'
            )
            .optional(),
        path: z
            .union([z.string(), z.array(z.string())])
            .describe('Glob(s) matched against the files changed by the commit.')
            .optional(),
    })
    .describe('A commit display filter.')
    .meta({ id: 'ChangelogCommitFilterConfig' });

/** Commit display filters: ignored commits, or an allow-list of included commits. */
export const changelogFiltersConfigSchema = z
    .object({
        include: z
            .array(changelogCommitFilterSchema)
            .describe('Only show commits matching at least one filter (when non-empty).')
            .optional(),
        ignore: z
            .array(changelogCommitFilterSchema)
            .describe('Hide commits matching any filter.')
            .optional(),
    })
    .describe('Commit display filters (they never affect version bumps).')
    .meta({ id: 'ChangelogFiltersConfig' });

/** Release-body aggregation options (used by `--release-body` and the release workflow). */
export const changelogReleaseConfigSchema = z
    .object({
        maxLength: z
            .number()
            .int()
            .positive()
            .describe(
                'Truncate the release body to at most this many characters (eg. 120000 for ' +
                    "GitHub's 125000-character release limit)."
            )
            .optional(),
        group: z
            .boolean()
            .describe(
                'Group every changelog version since the previous published release into one ' +
                    'release body instead of exposing each intermediate version separately. A ' +
                    'stable release skips prerelease versions when it picks that boundary, so ' +
                    'all prereleases since the last stable release are part of the same body; a ' +
                    'prerelease release still stops at the previous prerelease.'
            )
            .default(false)
            .optional(),
        includePrereleases: z
            .boolean()
            .describe(
                'Let a prerelease version bound the grouped body even for a stable release ' +
                    '(so the stable body only covers the changes since the latest prerelease).'
            )
            .default(false)
            .optional(),
        since: z
            .string()
            .describe(
                'Explicit lower boundary for the grouped body: a version or tag (eg. `1.2.0`, ' +
                    '`v1.2.0`, `@scope/pkg@1.2.0`). Overrides the published-release lookup; a ' +
                    'missing version falls back to automatic discovery.'
            )
            .optional(),
    })
    .describe(
        'Release-body aggregation: group every version since the previous published release ' +
            'into one entry.'
    )
    .meta({ id: 'ChangelogReleaseConfig' });

/**
 * The changelog pipeline options shared by `ci.changelog` and the manual
 * `toolchain.changelog` section (the latter omits workflow options and
 * branches).
 */
const changelogPipelineShape = {
    commitlint: section(changelogCommitlintConfigSchema)
        .describe('commitlint config; set `false` to disable the Conventional-Commits pipeline.')
        .optional(),
    versioning: changelogVersioningSchema
        .describe('Automatic version bumping on changelog generation.')
        .default(true)
        .optional(),
    intro: changelogTextSettingSchema
        .describe(
            'Opt-in text inserted at the start of the new changelog entry, globally or for ' +
                'matching targets (workspaces/root).'
        )
        .optional(),
    outro: changelogTextSettingSchema
        .describe(
            'Opt-in text appended to the new changelog entry, globally or for matching ' +
                'targets (workspaces/root).'
        )
        .optional(),
    vscode: z
        .boolean()
        .describe('Write the Conventional-Commits VS Code settings.')
        .default(true)
        .optional(),
    groups: changelogGroupsSettingSchema.optional(),
    filters: changelogFiltersConfigSchema
        .describe(
            'Commit display filters (`include`/`ignore` by type, scope, pattern or changed path). ' +
                'They only filter rendered changelog entries; version bumps still use every commit.'
        )
        .optional(),
    breaking: changelogBreakingSettingSchema.optional(),
    release: changelogReleaseConfigSchema
        .describe(
            'Release-body aggregation options, used by `dbx changelog --release-body` and ' +
                'the generated release workflow.'
        )
        .optional(),
};

/**
 * The changelog pipeline (`ci.changelog`): it configures the changelog workflow
 * and the options the local/CI changelog run uses. The whole section is opt-in
 * by presence; `enabled: false` (or `false`) disables both.
 */
export const ciChangelogConfigSchema = withEnabled(
    workflowOptionsSchema.extend({
        branches: changelogBranchesConfigSchema
            .describe('Branches the generated workflows target.')
            .optional(),
        ...changelogPipelineShape,
    }),
    'Enable/disable the changelog workflow and pipeline (default: enabled when present).'
)
    .describe('Changelog workflow + pipeline: versioning, VS Code settings and commitlint.')
    .meta({ id: 'CiChangelogConfig' });

/**
 * A changelog workflow setting: a toggle, raw YAML, a complete vendor workflow,
 * or the GitHub changelog pipeline config.
 */
export const changelogWorkflowSettingSchema = z
    .union([
        z.boolean(),
        z.string(),
        githubWorkflowSettingSchema,
        gitlabWorkflowSettingSchema,
        azureWorkflowSettingSchema,
        ciChangelogConfigSchema,
    ])
    .describe(
        '`true`/`false` to enable/disable, a complete GitHub/GitLab/Azure workflow ' +
            '(with `provider`), the changelog pipeline config object, or a raw YAML string ' +
            'written verbatim as the changelog workflow file.'
    )
    .meta({ id: 'ChangelogWorkflowSetting' });

/**
 * The manual changelog section. It accepts the same pipeline options as
 * `ci.changelog` (without the CI-only workflow options and branches), so
 * `dbx changelog`, the VS Code actions and the programmatic API can use it.
 * `ci.changelog` inherits these values when it does not override them.
 */
export const changelogConfigSchema = withEnabled(z.object(changelogPipelineShape))
    .describe(
        'Manual `toolchain.changelog` pipeline config for `dbx changelog`, the VS ' +
            'Code actions and the API; `ci.changelog` inherits these options.'
    )
    .meta({ id: 'ChangelogConfig' });
