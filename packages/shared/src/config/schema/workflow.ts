import type { JsonObject } from 'type-fest';
import { z } from 'zod';

import type { AzurePipelines } from '../../types/vendor/azure-pipelines.js';
import type { GitHubWorkflow } from '../../types/vendor/github-workflow.js';
import type { GitLabCi } from '../../types/vendor/gitlab-ci.js';
import { dependabotConfigSchema } from './dependabot.js';
import { externalConfigSchema } from './external.js';
import { configJsonValueSchema } from './json.js';
import { section, withEnabled } from './meta.js';

const jsonObjectSchema = (description: string) =>
    externalConfigSchema<JsonObject>(description, 'JsonObject');

/** The full workflow shapes generated from the vendored vendor schemas. */
const githubWorkflowSchema = externalConfigSchema<GitHubWorkflow>(
    'A complete GitHub Actions workflow.',
    'GitHubWorkflow',
    'https://docs.github.com/en/actions/writing-workflows/workflow-syntax-for-github-actions'
);
const gitlabWorkflowSchema = externalConfigSchema<GitLabCi>(
    'A complete GitLab CI pipeline.',
    'GitLabCi',
    'https://docs.gitlab.com/ee/ci/yaml/'
);
const azureWorkflowSchema = externalConfigSchema<AzurePipelines>(
    'A complete Azure Pipelines pipeline.',
    'AzurePipelines',
    'https://learn.microsoft.com/en-us/azure/devops/pipelines/yaml-schema/'
);

/** A GitHub Actions step (the subset the workflow builder understands). */
export const workflowStepSchema = z
    .object({
        name: z.string().describe('Step display name.').optional(),
        id: z.string().describe('Step id (for `steps.<id>` outputs).').optional(),
        if: z.string().describe('Conditional expression (`if:`).').optional(),
        uses: z.string().describe('Action to run (`uses:`), eg. `actions/checkout@v4`.').optional(),
        run: z.string().describe('Shell command(s) to run (`run:`).').optional(),
        shell: z.string().describe('Shell to run `run` in, eg. `bash`.').optional(),
        'working-directory': z.string().describe('Directory the step runs in.').optional(),
        with: z
            .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
            .describe('Inputs for a `uses` action.')
            .optional(),
        env: z
            .record(z.string(), z.string())
            .describe('Environment variables for the step.')
            .optional(),
    })
    .describe('A GitHub Actions workflow step.')
    .meta({ id: 'WorkflowStep' });

/** Extra steps to inject into a workflow's job(s). */
export const workflowStepsConfigSchema = z
    .object({
        job: z.string().describe('Target job id (defaults to the primary/first job).').optional(),
        before: z
            .array(workflowStepSchema)
            .describe('Steps inserted at the start of the job, before checkout.')
            .optional(),
        afterCheckout: z
            .array(workflowStepSchema)
            .describe(
                "Steps inserted right after the job's first `actions/checkout` step (at the start when the job has no checkout)."
            )
            .optional(),
        after: z.array(workflowStepSchema).describe('Steps appended at the end.').optional(),
    })
    .describe('Extra steps to inject into a workflow job.')
    .meta({ id: 'WorkflowStepsConfig' });

/** A complete GitHub Actions job (the subset the workflow builder understands). */
export const workflowJobSchema = z
    .object({
        name: z.string().describe('Job display name.').optional(),
        'runs-on': z.string().describe('The runner label or expression.'),
        if: z.string().describe('Conditional expression (`if:`).').optional(),
        needs: z
            .union([z.string(), z.array(z.string())])
            .describe('Job id(s) this job depends on.')
            .optional(),
        environment: z.string().describe('A GitHub environment name.').optional(),
        permissions: z.record(z.string(), z.string()).describe('Job permissions.').optional(),
        env: z.record(z.string(), z.string()).describe('Environment variables.').optional(),
        outputs: z.record(z.string(), z.string()).describe('Job outputs.').optional(),
        concurrency: jsonObjectSchema('Job concurrency settings.').optional(),
        'timeout-minutes': z.number().describe('The job timeout in minutes.').optional(),
        strategy: jsonObjectSchema('A build matrix / strategy.').optional(),
        services: jsonObjectSchema('Service containers.').optional(),
        steps: z.array(workflowStepSchema).describe('The job steps.'),
    })
    // Extra job keys (eg. `container`, `defaults`) pass through as JSON values.
    // There is no canonical GitHub Actions workflow typings package; the
    // generated interface keeps an `unknown` index signature (see
    // `generators/types.ts`).
    .catchall(configJsonValueSchema)
    .describe('A complete GitHub Actions workflow job.')
    .meta({ id: 'WorkflowJob' });

/** Partial fields merged over an existing workflow job. */
export const workflowJobOverrideSchema = workflowJobSchema
    .partial()
    .describe(
        'Partial job fields merged over an existing job (`runs-on`, timeout, env, permissions, ' +
            'strategy, ...). Writing `steps` replaces the job steps.'
    )
    .meta({ id: 'WorkflowJobOverride' });

/** Extra `on.*` triggers, with the common events suggested. */
export const workflowTriggersSchema = z
    .object({
        push: jsonObjectSchema('Push trigger (`on.push`).').optional(),
        pull_request: jsonObjectSchema('Pull-request trigger (`on.pull_request`).').optional(),
        pull_request_target: jsonObjectSchema(
            'Pull-request-target trigger (`on.pull_request_target`).'
        ).optional(),
        workflow_dispatch: jsonObjectSchema('Manual trigger (`on.workflow_dispatch`).').optional(),
        workflow_call: jsonObjectSchema(
            'Reusable workflow trigger (`on.workflow_call`).'
        ).optional(),
        workflow_run: jsonObjectSchema(
            'Triggered by another workflow (`on.workflow_run`).'
        ).optional(),
        schedule: z
            .array(jsonObjectSchema('Scheduled trigger (`on.schedule`).'))
            .describe('Scheduled trigger list (`on.schedule`).')
            .optional(),
        release: jsonObjectSchema('Release trigger (`on.release`).').optional(),
    })
    .catchall(configJsonValueSchema)
    .describe('Extra `on.*` workflow triggers.')
    .meta({ id: 'WorkflowTriggers' });

/** Extra top-level workflow keys, with the common ones suggested. */
export const workflowExtraSchema = z
    .object({
        permissions: z.record(z.string(), z.string()).describe('Workflow permissions.').optional(),
        concurrency: z
            .union([
                z.string(),
                z
                    .object({
                        group: z.string().describe('Concurrency group.'),
                        'cancel-in-progress': z
                            .union([z.boolean(), z.string()])
                            .describe('Cancel in-progress runs (boolean or expression).')
                            .optional(),
                    })
                    .catchall(configJsonValueSchema),
            ])
            .describe('Workflow concurrency.')
            .optional(),
        env: z
            .record(z.string(), z.string())
            .describe('Workflow environment variables.')
            .optional(),
        defaults: z
            .object({
                run: z
                    .object({
                        shell: z.string().describe('Default shell.').optional(),
                        'working-directory': z
                            .string()
                            .describe('Default working directory.')
                            .optional(),
                    })
                    .catchall(configJsonValueSchema)
                    .optional(),
            })
            .catchall(configJsonValueSchema)
            .describe('Default settings for `run` steps.')
            .optional(),
        name: z.string().describe('Workflow name.').optional(),
        'run-name': z.string().describe('Workflow run name.').optional(),
        'timeout-minutes': z.number().describe('Job timeout in minutes.').optional(),
        container: jsonObjectSchema('Container for the job.').optional(),
        strategy: jsonObjectSchema('Build matrix / strategy.').optional(),
    })
    .catchall(configJsonValueSchema)
    .describe('Extra top-level workflow keys (`permissions`, `concurrency`, `env`, ...).')
    .meta({ id: 'WorkflowExtra' });

/** Per-workflow token overrides, with the known tokens suggested. */
export const workflowTokensSchema = z
    .object({
        name: z.string().describe('Project name (`{{ name }}`).').optional(),
        scope: z.string().describe('Package scope (`{{ scope }}`).').optional(),
        author: z.string().describe('Author (`{{ author }}`).').optional(),
        license: z.string().describe('License (`{{ license }}`).').optional(),
        homepage: z.string().describe('Homepage (`{{ homepage }}`).').optional(),
        repo: z.string().describe('Repository URL (`{{ repo }}`).').optional(),
        description: z.string().describe('Description (`{{ description }}`).').optional(),
        nodeVersion: z.string().describe('Node version (`{{ nodeVersion }}`).').optional(),
        packageManager: z.string().describe('Package manager (`{{ packageManager }}`).').optional(),
        yarnVersion: z.string().describe('Yarn version (`{{ yarnVersion }}`).').optional(),
        packageManagerVersion: z
            .string()
            .describe('Package manager version (`{{ packageManagerVersion }}`).')
            .optional(),
        mainBranch: z.string().describe('Main branch (`{{ mainBranch }}`).').optional(),
        devBranch: z.string().describe('Dev branch (`{{ devBranch }}`).').optional(),
        vitePlus: z
            .boolean()
            .describe(
                'Use `voidzero-dev/setup-vp` for this workflow (default: detected from the project).'
            )
            .optional(),
        releasePrerelease: z
            .union([z.boolean(), z.literal('auto')])
            .describe(
                'Whether a version with a prerelease suffix (eg. `3.0.0-beta.2`) should be ' +
                    'marked as a GitHub prerelease (`{{ releasePrerelease }}`). `auto` detects ' +
                    'the suffix, `true` always marks and `false` never marks.'
            )
            .optional(),
        setupVpVersion: z
            .string()
            .describe('Exact `voidzero-dev/setup-vp` version or commit SHA to pin.')
            .optional(),
        checkoutVersion: z
            .string()
            .describe('Exact `actions/checkout` version to pin (default `v7`).')
            .optional(),
        setupNodeVersion: z
            .string()
            .describe('Exact `actions/setup-node` version to pin (default `v7`).')
            .optional(),
        setupBunVersion: z
            .string()
            .describe('Exact `oven-sh/setup-bun` version to pin (default `v2`).')
            .optional(),
        githubTokenSecret: z
            .string()
            .describe(
                'GitHub Actions secret name used for checkout/push/release tokens ' +
                    '(default `GITHUB_TOKEN`).'
            )
            .optional(),
        adminTokenSecret: z
            .string()
            .describe(
                'GitHub Actions secret name used for admin actions such as Dependabot security ' +
                    'updates (default `DBX_GITHUB_TOKEN`).'
            )
            .optional(),
    })
    .catchall(z.union([z.string(), z.number(), z.boolean()]))
    .describe('Per-workflow token overrides (`nodeVersion`, `packageManager`, ...).')
    .meta({ id: 'WorkflowTokens' });

/** Per-workflow overrides merged over the default workflow. */
export const workflowOptionsSchema = withEnabled(
    z.object({
        provider: z
            .literal('github')
            .describe('Workflow vendor for a full `workflow` object.')
            .default('github')
            .optional(),
        pushBranches: z.array(z.string()).describe('Replace `on.push.branches`.').optional(),
        pullRequestBranches: z
            .array(z.string())
            .describe('Replace `on.pull_request.branches`.')
            .optional(),
        triggers: workflowTriggersSchema.optional(),
        extra: workflowExtraSchema.optional(),
        steps: z
            .union([workflowStepsConfigSchema, z.array(workflowStepsConfigSchema)])
            .describe('Extra steps for a job (one group, or per-job groups).')
            .optional(),
        jobs: z
            .record(z.string(), workflowJobSchema)
            .describe('Extra complete jobs merged in.')
            .optional(),
        jobOverrides: z
            .record(z.string(), workflowJobOverrideSchema)
            .describe(
                'Partial job overrides keyed by existing job id (runner, timeout, env, ' +
                    'permissions, strategy, ...).'
            )
            .optional(),
        tokens: workflowTokensSchema.optional(),
        filename: z
            .string()
            .describe('Override the generated workflow file name (eg. `deploy.yml`).')
            .optional(),
        dir: z
            .string()
            .describe('Directory for the workflow file.')
            .default('.github/workflows')
            .optional(),
        setup: z
            .boolean()
            .describe(
                'Inject the shared checkout/Node/Corepack/install steps into custom workflow ' +
                    'jobs; built-in workflows already include them.'
            )
            .default(false)
            .optional(),
        commitlint: z
            .boolean()
            .describe(
                'Include the commitlint check in the `ci` workflow. Defaults to the ' +
                    '`ci.changelog.commitlint` setting.'
            )
            .optional(),
    }),
    'Enable/disable this workflow (default: enabled when present).'
)
    .describe('Per-workflow overrides merged over the generated default.')
    .meta({ id: 'WorkflowOptions' });

/** File-name/dir/toggle fields shared by the full vendor workflow settings. */
const vendorWorkflowFields = {
    filename: z.string().describe('Override the generated file name.').optional(),
    dir: z.string().describe('Directory for the generated file.').optional(),
    setup: z
        .boolean()
        .describe(
            'Inject the provider-specific checkout/Node/Corepack/install setup ' +
                '(default false = the workflow is written as-is).'
        )
        .default(false)
        .optional(),
    enabled: z
        .boolean()
        .describe('Enable/disable this workflow (default: enabled when present).')
        .optional(),
};

import type { VendorWorkflowConfig } from '../../types/workflow-vendor.js';

/** Whether a config value is a complete vendor workflow setting. */
export function isVendorWorkflowConfig(value: unknown): value is VendorWorkflowConfig {
    if (!value || typeof value !== 'object') return false;
    const provider = (value as { provider?: unknown }).provider;
    const workflow = (value as { workflow?: unknown }).workflow;
    return (
        (provider === 'github' || provider === 'gitlab' || provider === 'azure') &&
        typeof workflow === 'object' &&
        workflow !== null
    );
}

/** A complete GitHub Actions workflow, written as-is. */
export const githubWorkflowSettingSchema = z
    .object({
        provider: z.literal('github').describe('Use a complete GitHub Actions workflow.'),
        workflow: githubWorkflowSchema.describe('The complete workflow object.'),
        ...vendorWorkflowFields,
    })
    .describe(
        'A complete GitHub Actions workflow written to `.github/workflows/<id>.yml` ' +
            '(or `filename`/`dir`).'
    )
    .meta({ id: 'GitHubWorkflowSetting' });

/** A complete GitLab CI pipeline, written as-is. */
export const gitlabWorkflowSettingSchema = z
    .object({
        provider: z.literal('gitlab').describe('Use a GitLab CI pipeline.'),
        workflow: gitlabWorkflowSchema.describe('The complete pipeline object.'),
        ...vendorWorkflowFields,
    })
    .describe('A complete GitLab CI pipeline written to `.gitlab-ci.yml` (or `filename`/`dir`).')
    .meta({ id: 'GitLabWorkflowSetting' });

/** A complete Azure Pipelines pipeline, written as-is. */
export const azureWorkflowSettingSchema = z
    .object({
        provider: z.literal('azure').describe('Use an Azure Pipelines pipeline.'),
        workflow: azureWorkflowSchema.describe('The complete pipeline object.'),
        ...vendorWorkflowFields,
    })
    .describe(
        'A complete Azure Pipelines pipeline written to `azure-pipelines.yml` ' +
            '(or `filename`/`dir`).'
    )
    .meta({ id: 'AzureWorkflowSetting' });

const workflowVendorSchemas = [
    githubWorkflowSettingSchema,
    gitlabWorkflowSettingSchema,
    azureWorkflowSettingSchema,
] as const;

/**
 * A workflow can be toggled with a boolean, configured with a partial GitHub
 * override, set to a complete GitHub/GitLab/Azure workflow, or set to a raw YAML
 * string (written verbatim as the workflow file).
 */
export const workflowSettingSchema = z
    .union([z.boolean(), z.string(), ...workflowVendorSchemas, workflowOptionsSchema])
    .describe(
        '`true`/`false` to enable/disable, an object to override parts of the default, a ' +
            'complete GitHub/GitLab/Azure workflow (with `provider`), or a raw YAML string ' +
            'written verbatim as the workflow file.'
    )
    .meta({ id: 'WorkflowSetting' });

/** Options for the release PR opened by the default release job. */
const releasePrOptionsSchema = z
    .object({
        labels: z.array(z.string()).describe('Labels added to the release PR.').optional(),
        reviewers: z
            .array(z.string())
            .describe('Reviewers requested on the release PR.')
            .optional(),
        assignees: z.array(z.string()).describe('Assignees added to the release PR.').optional(),
        draft: z.boolean().describe('Open the release PR as a draft.').optional(),
        base: z
            .string()
            .describe('Base branch of the release PR (default: `ci.changelog.branches.main`).')
            .optional(),
        branchPrefix: z
            .string()
            .describe('Prefix for the release branch name (default `release/`).')
            .optional(),
        title: z
            .string()
            .describe(
                'Title of the release PR; `{version}` is replaced with the version ' +
                    '(default `release: {version}`).'
            )
            .optional(),
    })
    .describe('Release PR options.')
    .meta({ id: 'ReleasePrOptions' });

/** Options for the generated npm publish step in the release workflow. */
const releaseNpmPublishSchema = z
    .object({
        access: z
            .enum(['public', 'restricted'])
            .describe('npm publish access (default `public`).')
            .optional(),
        provenance: z
            .boolean()
            .describe('Pass `--provenance` to npm publish (default true).')
            .optional(),
        tag: z
            .string()
            .describe(
                'npm dist-tag (default: the prerelease identifier for prerelease versions, ' +
                    "otherwise npm's default `latest`)."
            )
            .optional(),
        workspaces: z
            .union([z.boolean(), z.array(z.string())])
            .describe(
                'Also publish workspace packages: `true` for every non-private workspace, or a ' +
                    'list of package names (`*` wildcards). Each package is checked on its own and ' +
                    'only unpublished ones are published (default: only the root package).'
            )
            .optional(),
        command: z
            .string()
            .describe(
                'Override the publish command. It runs when any selected package is unpublished, ' +
                    'with `$version`, `$tag` and `$DBX_NPM_PENDING` (the unpublished package ' +
                    'directories, one per line) available; it should tolerate already-published ' +
                    'versions (eg. `--tolerate-republish`).'
            )
            .optional(),
        tokenSecret: z
            .string()
            .describe(
                'Secret name exposed as `NODE_AUTH_TOKEN` (default `NPM_TOKEN`; set an empty ' +
                    'string when using npm trusted publishing without a token).'
            )
            .optional(),
        environment: z.string().describe('GitHub environment for the publish job.').optional(),
    })
    .describe('npm publish settings.')
    .meta({ id: 'ReleaseNpmPublishOptions' });

/** Options for the generated GitHub Release step in the release workflow. */
const releaseGithubPublishSchema = z
    .object({
        draft: z.boolean().describe('Create the GitHub Release as a draft.').optional(),
        generateNotes: z
            .boolean()
            .describe(
                'Use GitHub auto-generated notes (`--generate-notes`) instead of ' +
                    '`dbx changelog --release-body`.'
            )
            .optional(),
        assets: z
            .array(z.string())
            .describe('Files/globs to attach to the GitHub Release. Supports `{version}` in paths.')
            .optional(),
        environment: z.string().describe('GitHub environment for the publish job.').optional(),
        title: z
            .string()
            .describe('Release title; supports `{version}` (default `v{version}`).')
            .optional(),
        tag: z
            .string()
            .describe('Release tag; supports `{version}` (default `v{version}`).')
            .optional(),
        tokenSecret: z
            .string()
            .describe(
                'Secret name for `GH_TOKEN` (default: the configured `githubTokenSecret`, ' +
                    'ie. `GITHUB_TOKEN`).'
            )
            .optional(),
    })
    .describe('GitHub Release settings.')
    .meta({ id: 'ReleaseGithubPublishOptions' });

/** Options for the VS Code extension package/publish preset. */
const releaseVscodePublishSchema = z
    .object({
        packageCommand: z
            .string()
            .describe(
                'Command that packages the extension (eg. `yarn workspace my-ext run build:vsix`).'
            ),
        publishCommand: z
            .string()
            .describe('Command that publishes the extension (eg. to the VS Code Marketplace).')
            .optional(),
        publishPrereleaseCommand: z
            .string()
            .describe('Command used instead of `publishCommand` for prerelease versions.')
            .optional(),
        asset: z
            .string()
            .describe(
                'Packaged extension file/glob attached to the GitHub Release. Supports `{version}`.'
            )
            .optional(),
        environment: z.string().describe('GitHub environment for the publish job.').optional(),
    })
    .describe('VS Code extension packaging/publishing.')
    .meta({ id: 'ReleaseVscodePublishOptions' });

/** Opt-in publishing presets appended to the release workflow. */
const releasePublishSchema = z
    .object({
        npm: z
            .union([z.boolean(), releaseNpmPublishSchema])
            .describe(
                'Publish the root package to npm after the release PR merges (or on dispatch).'
            )
            .optional(),
        githubRelease: z
            .union([z.boolean(), releaseGithubPublishSchema])
            .describe('Create a GitHub Release for the current version.')
            .optional(),
        vscode: releaseVscodePublishSchema.optional(),
    })
    .describe('Publishing presets appended to the release workflow.')
    .meta({ id: 'ReleasePublishOptions' });

/** A built-in CI command: override with a string, or disable with `false`. */
const ciCommandSchema = z
    .union([z.string(), z.literal(false)])
    .describe('Replacement command (string), or `false` to omit the generated step.');

/** Generated CI job commands that can be swapped or disabled. */
const ciCommandsSchema = z
    .object({
        build: ciCommandSchema
            .describe('Override `"<packageManager> build"` or set `false` to omit the Build step.')
            .optional(),
        sync: ciCommandSchema
            .describe(
                'Override `"dbx sync --check --recursive"` or set `false` to omit the sync-check step.'
            )
            .optional(),
        commitlint: ciCommandSchema
            .describe(
                'Replace the generated commitlint run script or set `false` to omit the step ' +
                    '(keeps the generated `if` condition).'
            )
            .optional(),
        install: ciCommandSchema
            .describe(
                'Replace the setup install command or set `false` to omit dependency installation.'
            )
            .optional(),
    })
    .describe('Built-in CI commands to swap or disable.')
    .meta({ id: 'CiCommandsOptions' });

/** CI workflow overrides: shared workflow options plus command overrides. */
export const ciWorkflowOptionsSchema = workflowOptionsSchema
    .extend({
        build: ciCommandSchema
            .describe(
                'Shorthand for `commands.build`: override the default build command, or set ' +
                    '`false` to omit the Build step.'
            )
            .optional(),
        commands: ciCommandsSchema.optional(),
    })
    .describe('CI workflow overrides, including command overrides and disabling steps.')
    .meta({ id: 'CiWorkflowOptions' });

/** The CI workflow setting (defaults, a full workflow, or raw YAML). */
export const ciWorkflowSettingSchema = z
    .union([z.boolean(), z.string(), ...workflowVendorSchemas, ciWorkflowOptionsSchema])
    .describe(
        '`true`/`false`, a raw YAML string, a complete GitHub/GitLab/Azure workflow, or CI ' +
            'workflow overrides (including `build` and `commands`).'
    )
    .meta({ id: 'CiWorkflowSetting' });

/** Issue-title normalization rules (label mapping, ignored labels, title template). */
const issuesRulesSchema = z
    .object({
        labels: z
            .record(z.string(), z.string())
            .describe(
                'Label pattern (shell glob, eg. `*bug*`) to title prefix (`[bug]`). Checked in assignment order; first match wins.'
            )
            .optional(),
        ignoreLabels: z
            .array(z.string())
            .describe('Label patterns that disable renaming for the issue.')
            .optional(),
        title: z
            .string()
            .describe(
                'Title template with `{prefix}` and `{title}` placeholders (default `{prefix} {title}`).'
            )
            .optional(),
    })
    .describe('Issue-title normalization rules.')
    .meta({ id: 'IssuesRulesOptions' });

/** Issues workflow overrides: shared workflow options plus title rules. */
export const issuesWorkflowOptionsSchema = workflowOptionsSchema
    .extend({
        rules: issuesRulesSchema.optional(),
    })
    .describe('Issues workflow overrides, including label/title rules.')
    .meta({ id: 'IssuesWorkflowOptions' });

/** The issues workflow setting (defaults, a full workflow, or raw YAML). */
export const issuesWorkflowSettingSchema = z
    .union([z.boolean(), z.string(), ...workflowVendorSchemas, issuesWorkflowOptionsSchema])
    .describe(
        '`true`/`false`, a raw YAML string, a complete GitHub/GitLab/Azure workflow, or ' +
            'issues workflow overrides (including `rules`).'
    )
    .meta({ id: 'IssuesWorkflowSetting' });

/**
 * Release workflow overrides: the shared workflow options plus GitHub
 * prerelease marking, release PR options and opt-in publishing presets.
 */
export const releaseWorkflowOptionsSchema = workflowOptionsSchema
    .extend({
        prerelease: z
            .union([z.boolean(), z.literal('auto')])
            .describe(
                'Mark a version with a prerelease suffix (eg. `3.0.0-beta.2`) as a GitHub ' +
                    'prerelease when a release job creates it. `auto` (default) detects a ' +
                    'semver suffix after `-`; `true` always marks; `false` never marks. Custom ' +
                    'release jobs can read the `{{ releasePrerelease }}` token.'
            )
            .default('auto')
            .optional(),
        pr: releasePrOptionsSchema.optional(),
        publish: releasePublishSchema.optional(),
    })
    .describe(
        'Release workflow overrides, including GitHub prerelease marking, release PR options ' +
            'and opt-in publishing presets.'
    )
    .meta({ id: 'ReleaseWorkflowOptions' });

/** The release workflow setting (defaults, a full workflow, or raw YAML). */
export const releaseWorkflowSettingSchema = z
    .union([z.boolean(), z.string(), ...workflowVendorSchemas, releaseWorkflowOptionsSchema])
    .describe(
        '`true`/`false`, a raw YAML string, a complete GitHub/GitLab/Azure workflow, or ' +
            'release workflow overrides (including `prerelease`, `pr` and `publish`).'
    )
    .meta({ id: 'ReleaseWorkflowSetting' });

/**
 * A custom workflow is enabled by presence (no boolean): a raw YAML string is
 * written verbatim, a complete vendor workflow (with `provider`), or a GitHub
 * options object merged over an empty workflow (`triggers`, `extra`, `jobs`, ...
 * build the workflow).
 */
export const customWorkflowSettingsSchema = z
    .union([z.string(), ...workflowVendorSchemas, workflowOptionsSchema])
    .describe(
        'A custom workflow: a raw YAML string, a complete GitHub/GitLab/Azure workflow ' +
            '(with `provider`), or GitHub settings merged over an empty workflow (use ' +
            '`triggers`, `extra` and `jobs` to define it).'
    )
    .meta({ id: 'CustomWorkflowSettings' });

/**
 * The opt-in CI workflows, keyed by workflow id. Each entry is opt-in: omit it
 * (or set it to `false`) to leave that workflow unmanaged.
 */
export const workflowConfigSchema = z
    .object({
        ci: ciWorkflowSettingSchema
            .describe('The CI checks workflow (`ci.yml`), including command overrides.')
            .optional(),
        changelog: workflowSettingSchema
            .describe('The changelog/version workflow (`changelog.yml`).')
            .optional(),
        release: releaseWorkflowSettingSchema
            .describe('The release workflow (`release.yml`), including prerelease marking.')
            .optional(),
        issues: issuesWorkflowSettingSchema
            .describe('The issue-title workflow (`issues.yml`), including title rules.')
            .optional(),
        sync: workflowSettingSchema
            .describe('The toolchain sync workflow (`sync.yml`).')
            .optional(),
        dependabot: section(dependabotConfigSchema)
            .describe('Dependabot version-update automation (`.github/dependabot.yml`).')
            .optional(),
        custom: z
            .record(z.string(), customWorkflowSettingsSchema)
            .describe(
                'Additional custom workflows, keyed by id (eg. `custom.my-workflow`). ' +
                    'Each id writes `<dir>/<filename ?? id>.yml`.'
            )
            .optional(),
    })
    .describe(
        'The GitHub Actions workflows to generate. Every workflow is opt-in: omit ' +
            'it (or set it to `false`) to leave it unmanaged.'
    )
    .meta({ id: 'WorkflowConfig' });
