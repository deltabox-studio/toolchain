import { z } from 'zod';

import { configJsonValueSchema } from './json.js';
import { withEnabled } from './meta.js';

/** A single Dependabot group (eg. all patch/minor updates together). */
const dependabotGroupSchema = z.object({
    'applies-to': z
        .enum(['version-updates', 'security-updates'])
        .describe('Which update kind this group applies to.')
        .default('version-updates')
        .optional(),
    patterns: z.array(z.string()).describe('Package name patterns.').default(['*']).optional(),
    'exclude-patterns': z
        .array(z.string())
        .describe('Package name patterns to exclude.')
        .optional(),
    'update-types': z
        .array(z.string())
        .describe('Update types to group (eg. `["minor", "patch"]`).')
        .optional(),
});

/** A Dependabot allow/ignore rule. */
const dependabotRuleSchema = z.object({
    'dependency-name': z.string().describe('Dependency name or `*` pattern.'),
    'dependency-type': z
        .enum(['direct', 'indirect', 'production', 'development'])
        .describe('Restrict the rule to a dependency type.')
        .optional(),
    'update-types': z
        .array(z.string())
        .describe('Update types (eg. `version-update:semver-major`).')
        .optional(),
    versions: z.array(z.string()).describe('Version ranges to allow/ignore.').optional(),
});

/** Allow/ignore rules applied to every ecosystem, or keyed by ecosystem. */
const dependabotRulesSchema = z
    .union([z.array(dependabotRuleSchema), z.record(z.string(), z.array(dependabotRuleSchema))])
    .describe(
        'Rules for every ecosystem (an array) or keyed by package ecosystem (eg. `{ npm: [...] }`; `*` is the fallback).'
    );

/** Per-update schedule: interval shorthand or full schedule object. */
const dependabotScheduleSchema = z
    .union([
        z
            .enum(['daily', 'weekly', 'monthly'])
            .describe('Update interval shorthand (`daily`, `weekly` or `monthly`).'),
        z
            .object({
                interval: z
                    .string()
                    .describe(
                        'Update interval (`daily`, `weekly`, `monthly`, `quarterly`, `semiannually`, `yearly` or `cron`).'
                    ),
                day: z
                    .string()
                    .describe('Day of week for weekly updates (eg. `monday`).')
                    .optional(),
                time: z.string().describe('Time of day in `HH:MM` format.').optional(),
                timezone: z.string().describe('IANA timezone (eg. `America/New_York`).').optional(),
            })
            .catchall(configJsonValueSchema)
            .describe('Full Dependabot schedule object.'),
    ])
    .describe('Update schedule.');

/** Commit-message options for one update entry. */
const dependabotCommitMessageSchema = z
    .object({
        prefix: z.string().describe('Prefix added to version-update commit messages.').optional(),
        prefixDevelopment: z
            .string()
            .describe('Prefix added to development-dependency commit messages.')
            .optional(),
        includeScope: z
            .boolean()
            .describe('Include the dependency scope in commit messages (`include: scope`).')
            .optional(),
    })
    .describe('Dependabot commit-message options.');

/** One explicit Dependabot update entry (per ecosystem/directory). */
const dependabotUpdateSchema = z
    .object({
        ecosystem: z
            .string()
            .describe('Package ecosystem (eg. `npm`, `github-actions`, `docker`, `uv`).'),
        directory: z.string().describe('Directory to scan (default `/`).').optional(),
        directories: z
            .array(z.string())
            .describe('Multiple directories to scan (alternative to `directory`).')
            .optional(),
        schedule: dependabotScheduleSchema.optional(),
        labels: z.array(z.string()).describe('Labels added to the update PRs.').optional(),
        openPullRequestsLimit: z
            .number()
            .int()
            .min(1)
            .max(100)
            .describe('Maximum open update PRs for this entry.')
            .optional(),
        groups: z
            .record(z.string(), dependabotGroupSchema)
            .describe('Update groups for this entry.')
            .optional(),
        allow: z.array(dependabotRuleSchema).describe('Allow rules for this entry.').optional(),
        ignore: z.array(dependabotRuleSchema).describe('Ignore rules for this entry.').optional(),
        reviewers: z.array(z.string()).describe('Reviewers requested on update PRs.').optional(),
        assignees: z.array(z.string()).describe('Assignees added to update PRs.').optional(),
        milestone: z.number().int().describe('Milestone id applied to update PRs.').optional(),
        targetBranch: z
            .string()
            .describe('Branch update PRs target (default: default branch).')
            .optional(),
        versioningStrategy: z
            .string()
            .describe(
                'Versioning strategy (eg. `increase`, `increase-if-necessary`, `lockfile-only`, `widen`).'
            )
            .optional(),
        rebaseStrategy: z
            .enum(['auto', 'disabled'])
            .describe('Rebase strategy for update PRs.')
            .optional(),
        commitMessage: dependabotCommitMessageSchema.optional(),
        registries: z
            .array(z.string())
            .describe(
                'Named registries (defined in the top-level `registries` list) used for this entry.'
            )
            .optional(),
    })
    .catchall(configJsonValueSchema)
    .describe('One explicit Dependabot update entry.')
    .meta({ id: 'ToolchainDependabotUpdateConfig' });

/** Severities accepted by the security triage (GitHub uses `medium`; `moderate` is an alias). */
const dependabotSeveritySchema = z.enum(['low', 'moderate', 'medium', 'high', 'critical', 'all']);

/** Vulnerability PR options: severity threshold or an explicit severity list. */
const dependabotVulnerabilitiesSchema = z.union([
    z.boolean(),
    z
        .object({
            severity: z
                .union([dependabotSeveritySchema, z.array(dependabotSeveritySchema).min(1)])
                .describe(
                    'Only keep vulnerability PRs at or above this severity (or exactly the listed severities). ' +
                        "`all` keeps every alert. `moderate` is accepted as an alias for GitHub's `medium`."
                )
                .default('all')
                .optional(),
        })
        .describe('Narrow vulnerability PRs to a severity threshold.'),
]);

/** Dependabot security-update automation (repository setting + grouped PRs). */
const dependabotSecuritySchema = z
    .object({
        enabled: z
            .boolean()
            .describe('Enable or disable the security-update automation.')
            .optional(),
        vulnerabilities: dependabotVulnerabilitiesSchema
            .describe(
                'Open PRs for vulnerable dependencies. Enabled by default when `security` is set; ' +
                    'set false to disable Dependabot security updates.'
            )
            .optional(),
        pr: z
            .object({
                strategy: z
                    .enum(['grouped', 'individual'])
                    .describe(
                        'Group security updates into one PR per ecosystem (default) or one PR per update.'
                    )
                    .default('grouped')
                    .optional(),
            })
            .describe('Pull-request strategy for security updates.')
            .optional(),
        workflow: z
            .boolean()
            .describe(
                'Generate the workflow that enables Dependabot security updates, applies the severity threshold and fails on open critical alerts. ' +
                    'Default true.'
            )
            .default(true)
            .optional(),
    })
    .describe('Dependabot security-update automation.')
    .meta({ id: 'ToolchainDependabotSecurityConfig' });

/**
 * `.github/dependabot.yml` version-update automation. Enabled by presence; like
 * every other CI workflow it is opt-in.
 */
export const dependabotConfigSchema = withEnabled(
    z.object({
        updates: z
            .array(dependabotUpdateSchema)
            .describe(
                'Explicit per-ecosystem/per-directory update entries. When set, replaces the ' +
                    '`ecosystems` x `directories` shorthand (global schedule/labels/groups/allow/ignore ' +
                    'still act as defaults for entries that omit them).'
            )
            .optional(),
        schedule: z
            .enum(['daily', 'weekly', 'monthly'])
            .describe('Dependabot update interval.')
            .default('weekly')
            .optional(),
        directories: z.array(z.string()).describe('Directories to scan.').default(['/']).optional(),
        ecosystems: z
            .array(z.string())
            .describe(
                'Package ecosystems. `github-actions` keeps `voidzero-dev/setup-vp` and the ' +
                    'other actions up to date.'
            )
            .default(['github-actions', 'npm'])
            .optional(),
        labels: z.array(z.string()).describe('Labels added to the update PRs.').optional(),
        openPullRequestsLimit: z
            .number()
            .int()
            .min(1)
            .max(100)
            .describe('Maximum open update PRs per entry.')
            .default(5)
            .optional(),
        groups: z
            .record(z.string(), dependabotGroupSchema)
            .describe('Dependabot update groups, keyed by group name.')
            .optional(),
        security: z
            .union([z.boolean(), dependabotSecuritySchema])
            .describe(
                'Security updates: enable Dependabot security updates, group vulnerability PRs, apply a severity threshold and fail on open critical alerts. ' +
                    'Requires a repository admin token for the generated workflow.'
            )
            .optional(),
        allow: dependabotRulesSchema.optional(),
        ignore: dependabotRulesSchema.optional(),
        filename: z
            .string()
            .describe('Override the generated file name.')
            .default('dependabot.yml')
            .optional(),
        dir: z.string().describe('Directory for the config.').default('.github').optional(),
    })
)
    .describe(
        'Dependabot automation (`.github/dependabot.yml`, plus optional security updates). Opt-in by presence.'
    )
    .meta({
        id: 'ToolchainDependabotConfig',
        see: 'https://docs.github.com/en/code-security/dependabot/dependabot-version-updates/configuration-options-for-the-dependabot.yml-file',
    });
