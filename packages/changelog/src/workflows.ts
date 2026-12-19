/**
 * Data-driven GitHub Actions workflow builder.
 *
 * Each default workflow is a plain object; a consumer's `ci.<id>` config is
 * merged over it (branches, triggers, extra top-level keys, extra steps/jobs,
 * token overrides) and the result is serialized to YAML by the shared emitter.
 * This keeps every option configurable and extensible without editing the
 * workflow text.
 */

import {
    defaultPackageManagerVersion,
    isVendorWorkflowConfig,
} from '@deltabox/toolchain/shared/config';
import {
    type CustomWorkflowSettings,
    type VendorWorkflowConfig,
    type WorkflowOptions,
    type WorkflowSetting,
    type WorkflowStep,
} from '@deltabox/toolchain/shared/types';
import {
    applyReplacementsDeep,
    isPlainObject,
    type Replacements,
    toYaml,
    type YamlValue,
} from '@deltabox/toolchain/shared/utils';

export interface WorkflowJob {
    name?: string;
    'runs-on': string;
    if?: string;
    needs?: string | string[];
    /** A GitHub environment name (matched by the OIDC trusted publisher). */
    environment?: string;
    permissions?: Record<string, string>;
    env?: Record<string, string>;
    outputs?: Record<string, string>;
    steps: WorkflowStep[];
}

export interface Workflow {
    name: string;
    on: Record<string, unknown>;
    permissions?: Record<string, string>;
    concurrency?: unknown;
    env?: Record<string, string>;
    jobs: Record<string, WorkflowJob>;
    [key: string & {}]: unknown;
}

/**
 * The exact `voidzero-dev/setup-vp` release used for Vite+ projects. `setup-vp`
 * does not publish a moving tag, so a workflow must pin an exact version (or a
 * commit SHA); consumers can override it with the `setupVpVersion` token.
 */
export const DEFAULT_SETUP_VP_VERSION = 'v1.22.0';

/** Default action versions used by generated GitHub workflows. */
export const DEFAULT_CHECKOUT_VERSION = 'v7';
export const DEFAULT_SETUP_NODE_VERSION = 'v7';
export const DEFAULT_SETUP_BUN_VERSION = 'v2';

/** The default replacement values for the workflow templates. */
export const DEFAULT_WORKFLOW_TOKENS = {
    nodeVersion: '22',
    yarnVersion: '4.17.1',
    packageManager: 'yarn',
    mainBranch: 'main',
    // `dev` has no default: it reuses `main` unless a consumer sets it.
    devBranch: 'main',
    tooling: 'dbx',
    commitlintConfig: 'commitlint.config.mjs',
    checkoutVersion: DEFAULT_CHECKOUT_VERSION,
    setupNodeVersion: DEFAULT_SETUP_NODE_VERSION,
    setupBunVersion: DEFAULT_SETUP_BUN_VERSION,
    setupVpVersion: DEFAULT_SETUP_VP_VERSION,
    // Whether the project is a Vite/Vite+ project; the changelog sync task sets
    // this from the project files (and a consumer can override it per workflow).
    vitePlus: false,
    // Whether the changelog pipeline uses the changesets provider. The
    // changelog sync task sets this from the config so the commit step stages
    // the consumed `.changeset` files.
    changesets: false,
    // Whether a release job should mark a prerelease version as a GitHub
    // prerelease. The changelog sync task sets this from `ci.release.prerelease`.
    releasePrerelease: 'auto',
} as const;

/** Default file name per workflow id. */
export const WORKFLOW_FILENAMES = {
    ci: 'ci.yml',
    changelog: 'changelog.yml',
    release: 'release.yml',
    sync: 'sync.yml',
    issues: 'issues.yml',
} as const;

/** The workflow ids the builder knows about. */
export type WorkflowId = keyof typeof WORKFLOW_FILENAMES;

/** The default directory for generated workflows. */
export const DEFAULT_WORKFLOW_DIR = '.github/workflows';

/** A complete vendor workflow (GitHub, GitLab or Azure), written as-is. */
export type VendorWorkflowSetting = VendorWorkflowConfig;

/** Whether a setting carries a complete vendor workflow. */
export const isVendorWorkflowSetting = isVendorWorkflowConfig;

/** Normalize a workflow directory (no leading `./`, no trailing `/`). */
function normalizeWorkflowDir(dir: string | undefined, fallback = DEFAULT_WORKFLOW_DIR): string {
    const value = (dir ?? fallback)
        .replace(/\\/g, '/')
        .replace(/^\.?\//, '')
        .replace(/\/+$/, '');
    if (/^[a-zA-Z]:/.test(value) || value.split('/').includes('..')) {
        throw new Error(`invalid workflow directory "${dir}" (must stay inside the project).`);
    }
    return value;
}

/** Validate a workflow file name (no separators, no parent traversal). */
function workflowFilename(value: string | undefined, fallback: string): string {
    const filename = (value ?? fallback).trim();
    if (!filename || /[\\/]/.test(filename) || filename === '.' || filename === '..') {
        throw new Error(`invalid workflow filename "${value}" (expected a file name).`);
    }
    return filename;
}

/** The default directory/file for a vendor's workflow. */
function vendorWorkflowDefaults(
    provider: VendorWorkflowSetting['provider'],
    id: string,
    defaultFilename: string
): { dir: string; filename: string } {
    switch (provider) {
        case 'gitlab':
            return { dir: '', filename: '.gitlab-ci.yml' };
        case 'azure':
            return { dir: '', filename: 'azure-pipelines.yml' };
        default:
            return { dir: DEFAULT_WORKFLOW_DIR, filename: defaultFilename ?? `${id}.yml` };
    }
}

/**
 * The path a workflow is written to. A setting may override the directory
 * (`dir`) and file name (`filename`); custom ids default to `<id>.yml`, while
 * GitLab/Azure default to their conventional root files.
 */
export function workflowFilePath(
    id: string,
    setting: WorkflowSetting | undefined,
    defaultFilename: string = `${id}.yml`
): string {
    const options = setting && typeof setting === 'object' ? setting : undefined;
    const provider = isVendorWorkflowSetting(options) ? options.provider : 'github';
    const defaults = vendorWorkflowDefaults(provider, id, defaultFilename);
    const dir = normalizeWorkflowDir(options?.dir, defaults.dir);
    const filename = workflowFilename(options?.filename, defaults.filename);
    return dir ? `${dir}/${filename}` : filename;
}

/** Whether a workflow setting enables the workflow (opt-in: absent is disabled). */
export function isEnabled(setting: WorkflowSetting | undefined): boolean {
    if (setting === undefined) return false;
    if (typeof setting === 'boolean') return setting;
    // A raw string is enabled when it has content (an empty string disables it).
    if (typeof setting === 'string') return setting.trim().length > 0;
    return setting.enabled !== false;
}

function packageManagerVersion(tokens: Replacements): string {
    const packageManager = String(tokens.packageManager ?? 'yarn');
    return String(
        tokens.packageManagerVersion ??
            tokens.yarnVersion ??
            defaultPackageManagerVersion(packageManager) ??
            '4.17.1'
    );
}

/**
 * Merge the default, base and per-workflow tokens. A workflow that switches
 * `packageManager` without a matching version must not keep the inherited
 * manager's version (eg. `pnpm` with yarn's `4.17.1`), so the stale version
 * tokens are dropped and the new manager's default applies.
 */
function workflowTokens(options: RenderWorkflowOptions): Replacements {
    const configTokens = options.config?.tokens ?? {};
    const tokens: Replacements = {
        ...DEFAULT_WORKFLOW_TOKENS,
        ...options.tokens,
        ...configTokens,
    };
    const manager = configTokens.packageManager;
    if (manager !== undefined && manager !== options.tokens.packageManager) {
        if (
            configTokens.packageManagerVersion === undefined &&
            configTokens.yarnVersion === undefined
        ) {
            delete tokens.packageManagerVersion;
            delete tokens.yarnVersion;
        }
    }
    if (
        configTokens.packageManagerVersion === undefined &&
        configTokens.yarnVersion !== undefined
    ) {
        tokens.packageManagerVersion = configTokens.yarnVersion;
    }
    return tokens;
}

/** The command that runs a binary under the configured package manager. */
function cli(tokens: Replacements, bin?: string): string {
    const tooling = bin ?? String(tokens.tooling ?? 'dbx');
    switch (String(tokens.packageManager ?? 'yarn')) {
        case 'pnpm':
            return `pnpm exec ${tooling}`;
        case 'npm':
            return `npx ${tooling}`;
        case 'bun':
            return `bunx ${tooling}`;
        default:
            return `${tokens.packageManager ?? 'yarn'} ${tooling}`;
    }
}

/** The pinned `setup-vp` version (or commit SHA) for a workflow. */
function setupVpVersion(tokens: Replacements): string {
    return String(tokens.setupVpVersion ?? DEFAULT_SETUP_VP_VERSION);
}

/** Resolve a configured action version token, falling back to the default. */
function actionVersion(tokens: Replacements, key: string, fallback: string): string {
    const value = String(tokens[key] ?? '')
        .trim()
        .replace(/^@/, '');
    return value || fallback;
}

/** The checkout + package-manager setup/install steps shared by every job. */
function setupSteps(tokens: Replacements): WorkflowStep[] {
    const packageManager = String(tokens.packageManager ?? 'yarn');
    const version = packageManagerVersion(tokens);
    const checkoutVersion = actionVersion(tokens, 'checkoutVersion', DEFAULT_CHECKOUT_VERSION);
    const setupNodeVersion = actionVersion(tokens, 'setupNodeVersion', DEFAULT_SETUP_NODE_VERSION);
    const setupBunVersion = actionVersion(tokens, 'setupBunVersion', DEFAULT_SETUP_BUN_VERSION);
    const checkout: WorkflowStep = {
        name: 'Checkout',
        uses: `actions/checkout@${checkoutVersion}`,
        with: { 'fetch-depth': 0, token: '${{ secrets.GITHUB_TOKEN }}' },
    };
    // Vite+ ships `setup-vp`, which installs Vite+, the project's Node.js
    // version and the package manager, then runs `vp install` (and caches).
    if (tokens.vitePlus) {
        return [
            checkout,
            {
                name: 'Setup Vite+',
                uses: `voidzero-dev/setup-vp@${setupVpVersion(tokens)}`,
                with: { 'node-version': String(tokens.nodeVersion), cache: true },
            },
        ];
    }
    const setup: WorkflowStep[] = [
        checkout,
        {
            name: 'Setup Node',
            uses: `actions/setup-node@${setupNodeVersion}`,
            with: {
                'node-version': String(tokens.nodeVersion),
                // setup-node v5+ auto-caches from `packageManager` before
                // Corepack is enabled, so `yarn cache dir` fails on a Yarn 1
                // runner.
                'package-manager-cache': false,
            },
        },
    ];

    if (packageManager === 'bun') {
        return [
            ...setup,
            {
                name: 'Setup Bun',
                uses: `oven-sh/setup-bun@${setupBunVersion}`,
                with: { 'bun-version': version },
            },
            { name: 'Install dependencies', run: 'bun install --frozen-lockfile' },
        ];
    }
    if (packageManager === 'npm') {
        return [
            ...setup,
            {
                name: 'Install dependencies',
                run: `npm install -g npm@${version}\nnpm ci`,
            },
        ];
    }
    return [
        ...setup,
        {
            name: 'Enable Corepack',
            run: `corepack enable\ncorepack prepare ${packageManager}@${version} --activate`,
        },
        {
            name: 'Install dependencies',
            run:
                packageManager === 'pnpm'
                    ? 'pnpm install --frozen-lockfile'
                    : 'yarn install --immutable',
        },
    ];
}

/** Whether a step is an action (`uses`) matching a prefix. */
function usesAction(step: unknown, action: string): boolean {
    return isPlainObject(step) && typeof step.uses === 'string' && step.uses.startsWith(action);
}

/** Whether a step's `run` matches a pattern. */
function runsCommand(step: unknown, pattern: RegExp): boolean {
    return isPlainObject(step) && typeof step.run === 'string' && pattern.test(step.run);
}

/**
 * The setup steps a GitHub job is missing. A job that already checks out, sets
 * up Node or installs dependencies keeps its own steps (no duplicates).
 */
function missingSetupSteps(steps: readonly unknown[], tokens: Replacements): WorkflowStep[] {
    const hasCheckout = steps.some(step => usesAction(step, 'actions/checkout'));
    const hasNode = steps.some(step => usesAction(step, 'actions/setup-node'));
    const hasBun = steps.some(step => usesAction(step, 'oven-sh/setup-bun'));
    const hasPnpm = steps.some(step => usesAction(step, 'pnpm/action-setup'));
    const hasSetupVp = steps.some(step => usesAction(step, 'voidzero-dev/setup-vp'));
    const hasInstall = steps.some(step =>
        runsCommand(
            step,
            /\b(?:corepack|npm\s+(?:ci|install)|yarn\s+install|pnpm\s+install|bun\s+install|vp\s+install)\b/
        )
    );
    return setupSteps(tokens).filter(step => {
        if (usesAction(step, 'actions/checkout')) return !hasCheckout;
        if (usesAction(step, 'actions/setup-node')) return !hasNode;
        if (usesAction(step, 'oven-sh/setup-bun')) return !hasBun;
        if (usesAction(step, 'voidzero-dev/setup-vp')) return !hasSetupVp && !hasInstall;
        if (step.name === 'Enable Corepack') return !hasInstall && !hasPnpm;
        if (step.name === 'Install dependencies') return !hasInstall;
        return true;
    });
}

/** Inject the shared setup into every GitHub job that has steps. */
function injectGithubSetup(workflow: Record<string, unknown>, tokens: Replacements): void {
    const jobs = workflow.jobs;
    if (!isPlainObject(jobs)) return;
    for (const job of Object.values(jobs)) {
        if (!isPlainObject(job) || !Array.isArray(job.steps)) continue;
        const missing = missingSetupSteps(job.steps, tokens);
        if (missing.length > 0) job.steps = [...missing, ...job.steps];
    }
}

/** The provider-agnostic shell setup commands (GitLab/Azure). */
function setupCommands(tokens: Replacements): string[] {
    const packageManager = String(tokens.packageManager ?? 'yarn');
    const version = packageManagerVersion(tokens);
    if (packageManager === 'bun') {
        return [`npm install -g bun@${version}`, 'bun install --frozen-lockfile'];
    }
    if (packageManager === 'npm') {
        return [`npm install -g npm@${version}`, 'npm ci'];
    }
    return [
        'corepack enable',
        `corepack prepare ${packageManager}@${version} --activate`,
        packageManager === 'pnpm' ? 'pnpm install --frozen-lockfile' : 'yarn install --immutable',
    ];
}

/** Append an entry to a GitLab `include` (a string, array or object). */
function addGitlabInclude(workflow: Record<string, unknown>, entry: Record<string, unknown>): void {
    const current = workflow.include;
    if (current === undefined) workflow.include = [entry];
    else if (Array.isArray(current)) workflow.include = [...current, entry];
    else workflow.include = [current, entry];
}

/** Add a base template to a GitLab job's `extends` (string or array). */
function addGitlabExtends(job: Record<string, unknown>, name: string): void {
    const current = job.extends;
    if (current === undefined) {
        job.extends = name;
        return;
    }
    if (typeof current === 'string') {
        if (current !== name) job.extends = [current, name];
        return;
    }
    if (Array.isArray(current) && !current.includes(name)) {
        job.extends = [...current, name];
    }
}

/** Top-level GitLab keys that are not jobs (so `extends` must not be added). */
const GITLAB_NON_JOB_KEYS = new Set([
    'stages',
    'variables',
    'workflow',
    'include',
    'default',
    'image',
    'services',
    'cache',
    'before_script',
    'after_script',
    'spec',
]);

/** Inject a Node image + `before_script` into a GitLab pipeline. */
function injectGitlabSetup(workflow: Record<string, unknown>, tokens: Replacements): void {
    const defaults = isPlainObject(workflow.default) ? workflow.default : undefined;
    if (tokens.vitePlus) {
        const version = setupVpVersion(tokens);
        // The remote template installs Vite+ + dependencies (but not Node, so
        // keep a Node image) and is opted into per job with `extends`.
        addGitlabInclude(workflow, {
            remote: `https://raw.githubusercontent.com/voidzero-dev/setup-vp/${version}/gitlab/setup-vp.yml`,
            inputs: { 'setup-ref': version },
        });
        if (workflow.image === undefined && defaults?.image === undefined) {
            workflow.image = `node:${String(tokens.nodeVersion)}`;
        }
        for (const [id, job] of Object.entries(workflow)) {
            if (id.startsWith('.') || GITLAB_NON_JOB_KEYS.has(id) || !isPlainObject(job)) continue;
            addGitlabExtends(job, '.setup-vp');
        }
        return;
    }
    const hasBefore =
        Array.isArray(workflow.before_script) ||
        (defaults !== undefined && Array.isArray(defaults.before_script));
    if (!hasBefore) workflow.before_script = setupCommands(tokens);
    if (workflow.image === undefined && defaults?.image === undefined) {
        workflow.image = `node:${String(tokens.nodeVersion)}`;
    }
}

/** Add a `setup-vp` repository resource to an Azure pipeline (once). */
function addAzureResource(workflow: Record<string, unknown>, version: string): void {
    const entry = {
        repository: 'setupVp',
        type: 'github',
        endpoint: 'github',
        name: 'voidzero-dev/setup-vp',
        ref: `refs/tags/${version}`,
    };
    const resources = isPlainObject(workflow.resources) ? workflow.resources : undefined;
    if (!resources) {
        workflow.resources = { repositories: [entry] };
        return;
    }
    const repositories = resources.repositories;
    if (Array.isArray(repositories)) {
        if (!repositories.some(repo => isPlainObject(repo) && repo.repository === 'setupVp')) {
            resources.repositories = [...repositories, entry];
        }
        return;
    }
    resources.repositories = [entry];
}

/** The Node version format the `setup-vp` Azure template expects (`22` -> `22.x`). */
function azureNodeVersion(tokens: Replacements): string {
    const value = String(tokens.nodeVersion);
    return /^\d+$/.test(value) ? `${value}.x` : value;
}

/** The Azure `setup-vp` template step (plus an explicit checkout). */
function azureVitePlusSteps(tokens: Replacements): Record<string, unknown>[] {
    const version = setupVpVersion(tokens);
    return [
        { checkout: 'self' },
        {
            template: 'azure/setup-vp.yml@setupVp',
            parameters: {
                setupRef: version,
                nodeVersion: azureNodeVersion(tokens),
                cache: true,
                runInstall: true,
            },
        },
    ];
}

/** The Azure `UseNode` + install steps. */
function azureSetupSteps(tokens: Replacements): Record<string, unknown>[] {
    return [
        { task: 'UseNode@1', inputs: { version: String(tokens.nodeVersion) } },
        { script: setupCommands(tokens).join('\n') },
    ];
}

/** The Azure steps to prepend to a job (skipping any it already defines). */
function missingAzureSteps(
    steps: readonly unknown[],
    tokens: Replacements
): Record<string, unknown>[] {
    if (!tokens.vitePlus) {
        const hasNode = steps.some(step => isPlainObject(step) && step.task === 'UseNode@1');
        const hasInstall = steps.some(
            step =>
                isPlainObject(step) &&
                typeof step.script === 'string' &&
                /\b(?:corepack|npm\s+(?:ci|install)|yarn\s+install|pnpm\s+install|bun\s+install|vp\s+install)\b/.test(
                    step.script
                )
        );
        return azureSetupSteps(tokens).filter(step => {
            if (isPlainObject(step) && step.task === 'UseNode@1') return !hasNode;
            if (isPlainObject(step) && typeof step.script === 'string') return !hasInstall;
            return true;
        });
    }
    const hasCheckout = steps.some(step => isPlainObject(step) && step.checkout !== undefined);
    const hasSetupVp = steps.some(
        step =>
            isPlainObject(step) &&
            typeof step.template === 'string' &&
            step.template.includes('setup-vp')
    );
    return azureVitePlusSteps(tokens).filter(step => {
        if (isPlainObject(step) && step.checkout !== undefined) return !hasCheckout;
        return !hasSetupVp;
    });
}

/** Inject the Node + install steps into an Azure pipeline (or each job). */
function injectAzureSetup(workflow: Record<string, unknown>, tokens: Replacements): void {
    if (tokens.vitePlus) addAzureResource(workflow, setupVpVersion(tokens));
    const jobs = workflow.jobs;
    if (isPlainObject(jobs) || Array.isArray(jobs)) {
        for (const job of Object.values(jobs)) {
            if (!isPlainObject(job) || !Array.isArray(job.steps)) continue;
            const steps = missingAzureSteps(job.steps, tokens);
            if (steps.length > 0) job.steps = [...steps, ...job.steps];
        }
        return;
    }
    if (Array.isArray(workflow.steps)) {
        const steps = missingAzureSteps(workflow.steps, tokens);
        if (steps.length > 0) workflow.steps = [...steps, ...workflow.steps];
    }
}

/** Inject the provider-specific setup into a complete vendor workflow. */
function injectProviderSetup(
    provider: VendorWorkflowSetting['provider'],
    workflow: Record<string, unknown>,
    tokens: Replacements
): void {
    if (provider === 'github') injectGithubSetup(workflow, tokens);
    else if (provider === 'gitlab') injectGitlabSetup(workflow, tokens);
    else injectAzureSetup(workflow, tokens);
}

export interface DefaultWorkflowOptions {
    /** Include commitlint in the CI workflow. @default `true` */
    commitlint?: boolean;
    /** Config-defined workflows (enabled by presence; no boolean form). */
    custom?: Record<string, CustomWorkflowSettings>;
}

/** Build all default workflows for a set of tokens. */
export function defaultWorkflows(
    tokens: Replacements,
    options: DefaultWorkflowOptions = {}
): Record<WorkflowId, Workflow> {
    const engine = cli(tokens);
    const main = String(tokens.mainBranch);
    const dev = String(tokens.devBranch);
    const changelogName = dev === main ? 'Changelog' : `Changelog (${dev})`;
    const commitlint = options.commitlint !== false;

    return {
        ci: {
            name: 'CI',
            on: {
                push: { branches: [main] },
                pull_request: {
                    branches: ['release/**', 'feat/**', 'feature/**', 'fix/**', 'chore/**'],
                },
            },
            jobs: {
                ci: {
                    'runs-on': 'ubuntu-latest',
                    steps: [
                        ...setupSteps(tokens),
                        ...(commitlint
                            ? [
                                  {
                                      name: 'Commitlint (Conventional Commits)',
                                      if: "${{ github.event_name == 'pull_request' || github.event.before != '0000000000000000000000000000000000000000' }}",
                                      run: `set -euo pipefail\nbase="\${{ github.event.pull_request.base.sha || github.event.before }}"\nhead="\${{ github.event.pull_request.head.sha || github.event.after }}"\n${cli(tokens, 'commitlint')} --from "$base" --to "$head" --config "${tokens.commitlintConfig}"`,
                                  } satisfies WorkflowStep,
                              ]
                            : []),
                        {
                            name: 'Verify generated files are in sync',
                            run: `${engine} sync --check --recursive`,
                        },
                        { name: 'Build', run: `${tokens.packageManager} build` },
                    ],
                },
            },
        },
        changelog: {
            name: changelogName,
            on: { push: { branches: [dev] } },
            permissions: { contents: 'write' },
            concurrency: { group: `changelog-${dev}`, 'cancel-in-progress': false },
            jobs: {
                'generate-changelog': {
                    'runs-on': 'ubuntu-latest',
                    if: "!startsWith(github.event.head_commit.message, 'chore: version packages ') && !startsWith(github.event.head_commit.message, 'release: ')",
                    env: { GITHUB_TOKEN: '${{ secrets.GITHUB_TOKEN }}' },
                    steps: [
                        ...setupSteps(tokens),
                        {
                            name: 'Generate changelog + bump versions',
                            env: { GITHUB_TOKEN: '${{ secrets.GITHUB_TOKEN }}' },
                            run: [
                                'set -euo pipefail',
                                'after="${{ github.event.after }}"; [ -n "$after" ] || after="HEAD"',
                                'boundary="$(git log --format=%H --grep=\'^chore: version packages \' -1 || true)"',
                                'if [ -n "$boundary" ]; then range="$boundary..$after"; else range="$after"; fi',
                                `${engine} changelog --range "$range"`,
                            ].join('\n'),
                        },
                        {
                            name: 'Commit + push changelog updates',
                            env: { GITHUB_TOKEN: '${{ secrets.GITHUB_TOKEN }}' },
                            run: [
                                'set -euo pipefail',
                                'git diff --quiet && { echo "No changelog changes."; exit 0; }',
                                'git config user.name "github-actions[bot]"',
                                'git config user.email "41898282+github-actions[bot]@users.noreply.github.com"',
                                // Stage only the files this pipeline owns, so a
                                // stray working-tree change is never committed.
                                'git add -- "*package.json" "*CHANGELOG.md"',
                                // One-time changelog intro/source files are removed
                                // by the afterVersion hook after being baked into
                                // CHANGELOG.md; stage their deletion too. Skip the
                                // pathspec when none exist: `git add` fails on an
                                // unmatched glob under `set -e`.
                                'if compgen -G "CHANGELOG.*.md" >/dev/null; then git add -A -- CHANGELOG.*.md; fi',
                                // The changelog run also refreshes the toolchain
                                // versions recorded in every workspace manifest.
                                // Stage only manifests that exist: `git add` fails
                                // on an unmatched pathspec under `set -e`.
                                'if [ -f .dbx/toolchain/manifest.json ]; then git add -- .dbx/toolchain/manifest.json; fi',
                                "find . -name node_modules -prune -o -name .git -prune -o -path '*/.dbx/toolchain/manifest.json' -not -path './.dbx/toolchain/manifest.json' -exec git add -- {} +",
                                // The changesets provider consumes changeset
                                // files; stage their deletions/edits too.
                                ...(tokens.changesets
                                    ? ['if [ -d .changeset ]; then git add -A -- .changeset; fi']
                                    : []),
                                // The `afterVersion` hook may update the scaffold
                                // catalog in `.yarnrc.yml`.
                                'if [ -f .yarnrc.yml ]; then git add .yarnrc.yml; fi',
                                'git commit -m "chore: version packages ($(node -p "require(\'./package.json\').version"))"',
                                `git push origin ${dev}`,
                            ].join('\n'),
                        },
                    ],
                },
            },
        },
        release: {
            name: 'Release',
            on: { push: { branches: [main] }, workflow_dispatch: null },
            permissions: { contents: 'write', 'pull-requests': 'write' },
            concurrency: { group: 'release', 'cancel-in-progress': false },
            // The default job opens a release PR. A custom job that creates the
            // GitHub Release can use `{{releasePrerelease}}` (from
            // `ci.release.prerelease`) to decide whether to pass `--prerelease`.
            jobs: {
                'create-release-pr': {
                    'runs-on': 'ubuntu-latest',
                    if: "(github.event_name == 'push' || github.event_name == 'workflow_dispatch') && !startsWith(github.event.head_commit.message, 'chore: version packages ') && !startsWith(github.event.head_commit.message, 'release: ')",
                    env: { GITHUB_TOKEN: '${{ secrets.GITHUB_TOKEN }}' },
                    steps: [
                        ...setupSteps(tokens),
                        {
                            name: 'Open release PR',
                            env: { GITHUB_TOKEN: '${{ secrets.GITHUB_TOKEN }}' },
                            run: [
                                'set -euo pipefail',
                                'version="$(node -p "require(\'./package.json\').version")"',
                                'branch="release/$version"',
                                'if git ls-remote --exit-code --heads origin "$branch" >/dev/null 2>&1; then',
                                '  echo "Release PR already open for $version."; exit 0',
                                'fi',
                                'git config user.name "github-actions[bot]"',
                                'git config user.email "41898282+github-actions[bot]@users.noreply.github.com"',
                                'git checkout -b "$branch"',
                                'git add -A',
                                'git commit -m "chore: version packages ($version)" || true',
                                'git push origin "$branch"',
                                // The CLI extracts entries since the last published
                                // release and falls back to the newest entry on a
                                // first release, so unrelated tags cannot leak the
                                // whole changelog into the PR body. Grouping is
                                // opt-in through `changelog.release.group`.
                                `notes="$(${engine} changelog --release-body "$version")"`,
                                '[ -n "$notes" ] || notes="Release $version"',
                                `gh pr create --base ${main} --head "$branch" --title "release: $version" --body "$notes"`,
                            ].join('\n'),
                        },
                    ],
                },
            },
        },
        sync: {
            name: 'Toolchain sync',
            on: { push: { branches: [...new Set([main, dev])] }, pull_request: null },
            jobs: {
                sync: {
                    'runs-on': 'ubuntu-latest',
                    steps: [
                        ...setupSteps(tokens),
                        {
                            name: 'Verify generated files are in sync',
                            run: `${engine} sync --check --recursive`,
                        },
                    ],
                },
            },
        },
        issues: {
            name: 'Issues',
            on: { issues: { types: ['opened'] } },
            permissions: { issues: 'write' },
            jobs: {
                'enforce-title': {
                    'runs-on': 'ubuntu-latest',
                    steps: [
                        {
                            name: 'Check and rename issue title',
                            env: {
                                GH_TOKEN: '${{ github.token }}',
                                ISSUE_NUMBER: '${{ github.event.issue.number }}',
                            },
                            run: [
                                'set -euo pipefail',
                                'labels=$(gh issue view "$ISSUE_NUMBER" --json labels -q \'.labels[].name\' || true)',
                                'title=$(gh issue view "$ISSUE_NUMBER" --json title -q \'.title\')',
                                'type=""',
                                'for label in $labels; do case "$label" in *bug*) type="bug" ;; esac; done',
                                'if [ -z "$type" ]; then for label in $labels; do case "$label" in *enhancement*|*feature*|*feat*) type="feat" ;; esac; done; fi',
                                'if [ -z "$type" ]; then echo "No bug/enhancement label on issue #$ISSUE_NUMBER; skipping."; exit 0; fi',
                                'prefix="[bug]"; [ "$type" = "feat" ] && prefix="[feat]"',
                                "stripped=$(printf '%s' \"$title\" | sed -E 's/^\\[(bug|feat)\\] *//i')",
                                'new_title="$prefix $stripped"',
                                'if [ "$new_title" = "$title" ]; then echo "Issue #$ISSUE_NUMBER title already conforms."; exit 0; fi',
                                'gh issue edit "$ISSUE_NUMBER" --title "$new_title"',
                            ].join('\n'),
                        },
                    ],
                },
            },
        },
    };
}

/** Normalize a `steps` config into a list of per-job step groups. */
function stepGroups(
    config: WorkflowOptions
): { job?: string; before?: WorkflowStep[]; after?: WorkflowStep[] }[] {
    if (!config.steps) return [];
    return Array.isArray(config.steps) ? config.steps : [config.steps];
}

/** Merge a consumer's {@link WorkflowOptions} over a default workflow. */
export function applyWorkflowConfig(workflow: Workflow, config: WorkflowOptions = {}): Workflow {
    const next: Workflow = structuredClone(workflow);

    if (config.pushBranches) {
        const push = (next.on.push as Record<string, unknown> | undefined) ?? {};
        next.on.push = { ...push, branches: config.pushBranches };
    }
    if (config.pullRequestBranches) {
        const pr = (next.on.pull_request as Record<string, unknown> | undefined) ?? {};
        next.on.pull_request = { ...pr, branches: config.pullRequestBranches };
    }
    if (config.triggers) {
        next.on = { ...next.on, ...config.triggers };
    }
    if (config.extra) {
        Object.assign(next, config.extra);
    }
    if (config.jobs) {
        next.jobs = { ...next.jobs, ...(config.jobs as Record<string, WorkflowJob>) };
    }

    const jobIds = Object.keys(next.jobs);
    const defaultJob = jobIds[0];
    for (const group of stepGroups(config)) {
        const jobId = group.job ?? defaultJob;
        if (!jobId) continue;
        const job = next.jobs[jobId];
        if (!job) continue;
        job.steps = [...(group.before ?? []), ...job.steps, ...(group.after ?? [])];
    }

    return next;
}

export interface RenderWorkflowOptions {
    /** Base replacement tokens (merged with the workflow's own `tokens`). */
    tokens: Replacements;
    /** The consumer's per-workflow config. */
    config?: WorkflowOptions;
    /** Include commitlint in the CI workflow. @default `true` */
    commitlint?: boolean;
}

/**
 * Build one workflow as a YAML string, applying the consumer's config. Returns
 * `undefined` when the workflow is disabled.
 */
export function renderWorkflow(id: WorkflowId, options: RenderWorkflowOptions): string | undefined {
    const config = options.config ?? {};
    if (config.enabled === false) return undefined;
    const tokens = workflowTokens(options);
    const base = defaultWorkflows(tokens, { commitlint: options.commitlint !== false })[id];
    // Resolve any `{{ }}` tokens that survived into the object (eg. extra steps).
    const resolved = applyReplacementsDeep(applyWorkflowConfig(base, config), tokens);
    return toYaml(resolved as unknown as Record<string, YamlValue>);
}

/**
 * Build a custom workflow from an empty skeleton, merging the consumer's
 * settings over it (`triggers` -> `on`, `jobs` -> jobs, `extra` -> top-level).
 */
export function renderCustomWorkflow(
    id: string,
    options: RenderWorkflowOptions
): string | undefined {
    const config = options.config ?? {};
    if (config.enabled === false) return undefined;
    const tokens = workflowTokens(options);
    const base: Workflow = { name: id, on: {}, jobs: {} };
    const merged = applyWorkflowConfig(base, config);
    if (config.setup === true) injectGithubSetup(merged, tokens);
    const resolved = applyReplacementsDeep(merged, tokens);
    const hasTriggers =
        resolved.on && typeof resolved.on === 'object' && Object.keys(resolved.on).length > 0;
    const hasJobs =
        resolved.jobs && typeof resolved.jobs === 'object' && Object.keys(resolved.jobs).length > 0;
    if (!hasTriggers || !hasJobs) {
        throw new Error(
            `custom workflow "${id}" must define at least one trigger and one job ` +
                '(use `triggers` and `jobs`, or `extra`).'
        );
    }
    return toYaml(resolved as unknown as Record<string, YamlValue>);
}

/** Render a complete vendor workflow (GitHub/GitLab/Azure) as YAML. */
export function renderVendorWorkflow(setting: VendorWorkflowSetting, tokens: Replacements): string {
    const resolvedTokens = workflowTokens({ tokens });
    const resolved = applyReplacementsDeep(setting.workflow, resolvedTokens) as Record<
        string,
        unknown
    >;
    if (setting.setup === true) injectProviderSetup(setting.provider, resolved, resolvedTokens);
    return toYaml(resolved as unknown as Record<string, YamlValue>);
}

/**
 * Render every workflow, keyed by file name (disabled ones are omitted). A raw
 * string setting is used verbatim as the workflow content (no default merge and
 * no token replacement).
 */
export function renderWorkflows(
    tokens: Replacements,
    workflows: Partial<Record<WorkflowId, WorkflowSetting>> = {},
    options: DefaultWorkflowOptions = {}
): Record<string, string> {
    const out: Record<string, string> = {};
    for (const id of Object.keys(WORKFLOW_FILENAMES) as WorkflowId[]) {
        const setting = workflows[id];
        if (!isEnabled(setting)) continue;
        const file = workflowFilePath(id, setting, WORKFLOW_FILENAMES[id]);
        const name = file.split('/').pop() ?? file;
        if (typeof setting === 'string') {
            out[name] = setting;
            continue;
        }
        if (isVendorWorkflowSetting(setting)) {
            out[name] = renderVendorWorkflow(setting, tokens);
            continue;
        }
        const config = typeof setting === 'object' ? (setting as WorkflowOptions) : {};
        const yaml = renderWorkflow(id, { tokens, config, ...options });
        if (yaml) out[name] = yaml;
    }
    for (const [id, setting] of Object.entries(options.custom ?? {})) {
        if (!isEnabled(setting)) continue;
        const file = workflowFilePath(id, setting);
        const name = file.split('/').pop() ?? file;
        if (typeof setting === 'string') {
            out[name] = setting;
            continue;
        }
        if (isVendorWorkflowSetting(setting)) {
            out[name] = renderVendorWorkflow(setting, tokens);
            continue;
        }
        const yaml = renderCustomWorkflow(id, {
            tokens,
            config: setting as WorkflowOptions,
            ...options,
        });
        if (yaml) out[name] = yaml;
    }
    return out;
}
