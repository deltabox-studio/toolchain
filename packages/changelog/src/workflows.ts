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
    type CiCommandsOptions,
    type CiWorkflowOptions,
    type CustomWorkflowSettings,
    type IssuesRulesOptions,
    type IssuesWorkflowOptions,
    type ReleaseGithubPublishOptions,
    type ReleaseNpmPublishOptions,
    type ReleasePrOptions,
    type ReleasePublishOptions,
    type ReleaseVscodePublishOptions,
    type ReleaseWorkflowOptions,
    type VendorWorkflowConfig,
    type WorkflowJobOverride,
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
    // GitHub Actions secret names used by generated workflows.
    githubTokenSecret: 'GITHUB_TOKEN',
    adminTokenSecret: 'DBX_GITHUB_TOKEN',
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

/** Resolve a configured secret name token, falling back to the default. */
function secretName(tokens: Replacements, key: string, fallback: string): string {
    const value = String(tokens[key] ?? '')
        .trim()
        .replace(/[^A-Za-z0-9_]/g, '_');
    return value || fallback;
}

/** The `${{ secrets.<name> }}` expression for the configured checkout/push token. */
function githubToken(tokens: Replacements): string {
    return `\${{ secrets.${secretName(tokens, 'githubTokenSecret', 'GITHUB_TOKEN')} }}`;
}

/** The checkout + package-manager setup/install steps shared by every job. */
function setupSteps(
    tokens: Replacements,
    options: { registryUrl?: string; install?: string | false } = {}
): WorkflowStep[] {
    const packageManager = String(tokens.packageManager ?? 'yarn');
    const version = packageManagerVersion(tokens);
    const checkoutVersion = actionVersion(tokens, 'checkoutVersion', DEFAULT_CHECKOUT_VERSION);
    const setupNodeVersion = actionVersion(tokens, 'setupNodeVersion', DEFAULT_SETUP_NODE_VERSION);
    const setupBunVersion = actionVersion(tokens, 'setupBunVersion', DEFAULT_SETUP_BUN_VERSION);
    const checkout: WorkflowStep = {
        name: 'Checkout',
        uses: `actions/checkout@${checkoutVersion}`,
        with: { 'fetch-depth': 0, token: githubToken(tokens) },
    };
    const nodeWith = {
        'node-version': String(tokens.nodeVersion),
        // setup-node v5+ auto-caches from `packageManager` before
        // Corepack is enabled, so `yarn cache dir` fails on a Yarn 1
        // runner.
        'package-manager-cache': false,
        ...(options.registryUrl ? { 'registry-url': options.registryUrl } : {}),
    };
    const installSteps = (defaultRun: string): WorkflowStep[] => {
        if (options.install === false) return [];
        return [
            {
                name: 'Install dependencies',
                run: typeof options.install === 'string' ? options.install : defaultRun,
            },
        ];
    };
    const customInstall = typeof options.install === 'string';
    // Vite+ ships `setup-vp`, which installs Vite+, the project's Node.js
    // version and the package manager, then runs `vp install` (and caches).
    if (tokens.vitePlus) {
        return [
            checkout,
            {
                name: 'Setup Vite+',
                uses: `voidzero-dev/setup-vp@${setupVpVersion(tokens)}`,
                with: {
                    'node-version': String(tokens.nodeVersion),
                    cache: true,
                    ...(options.install === false || customInstall ? { 'run-install': false } : {}),
                },
            },
            ...(options.registryUrl
                ? [
                      {
                          name: 'Setup Node registry',
                          uses: `actions/setup-node@${setupNodeVersion}`,
                          with: nodeWith,
                      } satisfies WorkflowStep,
                  ]
                : []),
            ...(customInstall ? installSteps('') : []),
        ];
    }
    const setup: WorkflowStep[] = [
        checkout,
        {
            name: 'Setup Node',
            uses: `actions/setup-node@${setupNodeVersion}`,
            with: nodeWith,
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
            ...installSteps('bun install --frozen-lockfile'),
        ];
    }
    if (packageManager === 'npm') {
        return [...setup, ...installSteps(`npm install -g npm@${version}\nnpm ci`)];
    }
    return [
        ...setup,
        {
            name: 'Enable Corepack',
            run: `corepack enable\ncorepack prepare ${packageManager}@${version} --activate`,
        },
        ...installSteps(
            packageManager === 'pnpm'
                ? 'pnpm install --frozen-lockfile'
                : 'yarn install --immutable'
        ),
    ];
}

/** Escape a value for a shell double-quoted string. */
function shellDouble(value: string): string {
    return value
        .replace(/\\/g, '\\\\')
        .replace(/"/g, '\\"')
        .replace(/\$/g, '\\$')
        .replace(/`/g, '\\`');
}

/** Escape a value for a shell single-quoted string. */
function shellSingle(value: string): string {
    return `'${value.replace(/'/g, "'\\''")}'`;
}

/** Interpolate a `{version}` template into a double-quoted shell expression. */
function shellVersionTemplate(template: string, variable = '$version'): string {
    return template
        .split('{version}')
        .map(part => shellDouble(part))
        .join(variable);
}

/** Indent a multi-line shell block. */
function indentShell(value: string): string {
    return value
        .split('\n')
        .map(line => `  ${line}`)
        .join('\n');
}

/** Sanitize a secret name from config (or fall back). */
function configSecret(value: string | undefined, fallback: string): string {
    const name = String(value ?? '')
        .trim()
        .replace(/[^A-Za-z0-9_]/g, '_');
    return name || fallback;
}

/**
 * Node script (stdin) that prints the npm packages the release covers, one
 * `dir<TAB>name<TAB>version` line each. `DBX_NPM_PACKAGES` selects them: `root`
 * (the root package), `all` (the root plus every workspace) or a JSON array of
 * package names (`*` matches any characters). Private packages and packages
 * without a name/version are left out. Workspaces come from `package.json`
 * `workspaces` (array or `{ packages }`) or `pnpm-workspace.yaml` `packages`,
 * with `*`, `**` and `!` patterns.
 */
export const NPM_PACKAGES_SCRIPT = String.raw`const fs = require('fs');
const path = require('path');
const read = file => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return undefined; } };
const root = read('package.json') || {};
const mode = process.env.DBX_NPM_PACKAGES || 'root';
const patterns = [];
const ws = root.workspaces;
patterns.push(...(Array.isArray(ws) ? ws : (ws && Array.isArray(ws.packages) ? ws.packages : [])));
if (fs.existsSync('pnpm-workspace.yaml')) {
  let inPackages = false;
  for (const line of fs.readFileSync('pnpm-workspace.yaml', 'utf8').split(/\r?\n/)) {
    if (/^\S/.test(line)) { inPackages = /^packages\s*:/.test(line); continue; }
    const item = inPackages && /^\s*-\s*(['"]?)(.+?)\1\s*(#.*)?$/.exec(line);
    if (item) patterns.push(item[2]);
  }
}
const subdirs = dir => { try { return fs.readdirSync(dir, { withFileTypes: true }).filter(e => e.isDirectory() && e.name !== 'node_modules' && !e.name.startsWith('.')).map(e => path.posix.join(dir, e.name)); } catch { return []; } };
const expand = pattern => {
  let dirs = ['.'];
  for (const part of pattern.replace(/^\.\//, '').replace(/\/+$/, '').split('/')) {
    if (part === '**') {
      const all = []; const walk = dir => { all.push(dir); subdirs(dir).forEach(walk); }; dirs.forEach(walk); dirs = all;
    } else if (part.includes('*')) {
      const re = new RegExp('^' + part.replace(/[.+?^\${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$');
      dirs = dirs.flatMap(subdirs).filter(dir => re.test(path.posix.basename(dir)));
    } else {
      dirs = dirs.map(dir => path.posix.join(dir, part));
    }
  }
  return dirs.map(dir => path.posix.normalize(dir));
};
const excluded = new Set(patterns.filter(p => p.startsWith('!')).flatMap(p => expand(p.slice(1))));
const dirs = ['.', ...patterns.filter(p => !p.startsWith('!')).flatMap(expand)];
const names = mode === 'root' || mode === 'all' ? undefined : JSON.parse(mode);
const wanted = name => !names || names.some(n => new RegExp('^' + n.replace(/[.+?^\${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$').test(name));
const seen = new Set();
for (const dir of dirs) {
  if (seen.has(dir) || excluded.has(dir) || (mode === 'root' && dir !== '.')) continue;
  seen.add(dir);
  const pkg = read(path.join(dir, 'package.json'));
  if (!pkg || pkg.private || !pkg.name || !pkg.version || !wanted(pkg.name)) continue;
  console.log(dir + '\t' + pkg.name + '\t' + pkg.version);
}`;

/** Pack the current workspace into the `dest` directory (a shell expression). */
function packCommand(packageManager: string, dest: string): string {
    switch (packageManager) {
        case 'yarn':
            return `yarn pack --out ${dest}/package.tgz`;
        case 'pnpm':
            return `pnpm pack --pack-destination ${dest}`;
        case 'bun':
            return `bun pm pack --destination ${dest}`;
        default:
            return `npm pack --pack-destination ${dest}`;
    }
}

/** The `DBX_NPM_PACKAGES` selection for the npm preset's `workspaces` option. */
function npmPackagesMode(npm: ReleaseNpmPublishOptions): string {
    if (Array.isArray(npm.workspaces)) return JSON.stringify(npm.workspaces);
    return npm.workspaces ? 'all' : 'root';
}

/**
 * Shell lines that fill the `pending` array with the directories of the npm
 * packages whose `name@version` is not on the registry yet (each package keeps
 * its own version), printing the ones already published.
 */
function npmPendingLines(npm: ReleaseNpmPublishOptions, indent = ''): string[] {
    return [
        'packages="$(mktemp)"',
        `DBX_NPM_PACKAGES=${shellSingle(npmPackagesMode(npm))} node > "$packages" <<'DBX_NPM_PACKAGES_JS'`,
        // The heredoc body stays unindented (the terminator must start a line).
        ...NPM_PACKAGES_SCRIPT.split('\n').map(line => `\u0000${line}`),
        '\u0000DBX_NPM_PACKAGES_JS',
        'pending=()',
        "while IFS=$'\\t' read -r pkg_dir pkg_name pkg_version; do",
        '  if npm view "$pkg_name@$pkg_version" version >/dev/null 2>&1; then',
        '    echo "$pkg_name@$pkg_version is already published; skipping it."',
        '  else',
        '    echo "$pkg_name@$pkg_version will be published."',
        '    pending+=("$pkg_dir")',
        '  fi',
        'done < "$packages"',
    ].map(line => (line.startsWith('\u0000') ? line.slice(1) : `${indent}${line}`));
}

/**
 * Shell lines that exit the release-PR step when `$version` was already
 * released, so a merge without a version bump (eg. docs only) publishes nothing.
 * They check the GitHub Release tag when that preset is on, else the npm
 * registry when the npm preset is on (released once every selected package is
 * published).
 */
function releasedCheck(publish: ReleasePublishOptions | undefined): string[] {
    const github = normalizePreset<ReleaseGithubPublishOptions>(publish?.githubRelease);
    if (github) {
        return [
            `  tag="${shellVersionTemplate(github.tag ?? 'v{version}')}"`,
            '  if git rev-parse -q --verify "refs/tags/$tag" >/dev/null; then',
            '    echo "$tag is already released; nothing to publish."; exit 0',
            '  fi',
        ];
    }
    const npm = normalizePreset<ReleaseNpmPublishOptions>(publish?.npm);
    if (npm) {
        return [
            ...npmPendingLines(npm, '  '),
            '  if [ -s "$packages" ] && [ "${#pending[@]}" -eq 0 ]; then',
            '    echo "Every npm package is already published; nothing to publish."; exit 0',
            '  fi',
        ];
    }
    return [];
}

/**
 * Build the release-PR step script from `ci.release.pr`.
 *
 * The version is normally bumped on the dev branch (`chore: version packages`),
 * so a dev -> main merge (squash or merge commit, whose message no longer
 * carries that subject) arrives on main already versioned. There is nothing to
 * put in a release PR then: the step skips the PR, removes a leftover release
 * branch that main already contains, and sets the `publish` output so the
 * `publish` job releases the version.
 */
function releasePrScript(
    tokens: Replacements,
    main: string,
    pr: ReleasePrOptions = {},
    publish?: ReleasePublishOptions
): string[] {
    const branchPrefix = pr.branchPrefix ?? 'release/';
    const title = shellVersionTemplate(pr.title ?? 'release: {version}');
    const base = pr.base ? `"${shellDouble(pr.base)}"` : main;
    const args = [
        `--base ${base}`,
        '--head "$branch"',
        `--title "${title}"`,
        '--body "$notes"',
        ...(pr.labels ?? []).map(label => `--label ${shellSingle(label)}`),
        ...(pr.reviewers ?? []).map(reviewer => `--reviewer ${shellSingle(reviewer)}`),
        ...(pr.assignees ?? []).map(assignee => `--assignee ${shellSingle(assignee)}`),
        ...(pr.draft ? ['--draft'] : []),
    ];
    return [
        'set -euo pipefail',
        'version="$(node -p "require(\'./package.json\').version")"',
        `branch="${shellDouble(branchPrefix)}$version"`,
        'git add -A',
        'if git diff --cached --quiet; then',
        '  echo "$version is already versioned on this branch; no release PR needed."',
        '  if git ls-remote --exit-code --heads origin "$branch" >/dev/null 2>&1; then',
        '    git fetch --quiet origin "$branch"',
        '    if git merge-base --is-ancestor FETCH_HEAD HEAD; then',
        '      git push origin --delete "$branch" || true',
        '    fi',
        '  fi',
        ...releasedCheck(publish),
        '  echo "publish=true" >> "$GITHUB_OUTPUT"',
        '  exit 0',
        'fi',
        'if git ls-remote --exit-code --heads origin "$branch" >/dev/null 2>&1; then',
        '  echo "Release PR already open for $version."; exit 0',
        'fi',
        'git config user.name "github-actions[bot]"',
        'git config user.email "41898282+github-actions[bot]@users.noreply.github.com"',
        'git checkout -b "$branch"',
        'git commit -m "chore: version packages ($version)"',
        'git push origin "$branch"',
        `notes="$(${cli(tokens)} changelog --release-body "$version")"`,
        '[ -n "$notes" ] || notes="Release $version"',
        `gh pr create ${args.join(' ')}`,
    ];
}

/** Normalize a boolean/object preset setting into its object form. */
function normalizePreset<T extends object>(value: boolean | T | undefined): T | undefined {
    if (value === undefined || value === false) return undefined;
    return value === true ? ({} as T) : value;
}

/** Build the opt-in `publish` job appended to the release workflow. */
function releasePublishJob(
    tokens: Replacements,
    publish: ReleasePublishOptions | undefined
): WorkflowJob | undefined {
    const npm = normalizePreset<ReleaseNpmPublishOptions>(publish?.npm);
    const github = normalizePreset<ReleaseGithubPublishOptions>(publish?.githubRelease);
    const vscode = publish?.vscode as ReleaseVscodePublishOptions | undefined;
    if (!npm && !github && !vscode) return undefined;

    const engine = cli(tokens);
    const packageManager = String(tokens.packageManager ?? 'yarn');
    const steps: WorkflowStep[] = [
        ...setupSteps(tokens, npm ? { registryUrl: 'https://registry.npmjs.org' } : {}),
        {
            name: 'Resolve release version',
            id: 'release',
            run: [
                'set -euo pipefail',
                'version="$(node -p "require(\'./package.json\').version")"',
                'echo "version=$version" >> "$GITHUB_OUTPUT"',
                'if [[ "$version" == *-* ]]; then',
                '  echo "prerelease=true" >> "$GITHUB_OUTPUT"',
                'else',
                '  echo "prerelease=false" >> "$GITHUB_OUTPUT"',
                'fi',
            ].join('\n'),
        },
    ];
    if (npm || vscode) steps.push({ name: 'Build', run: `${packageManager} build` });

    if (npm) {
        const access = npm.access ?? 'public';
        const provenance = npm.provenance !== false;
        const tokenSecret = npm.tokenSecret === undefined ? 'NPM_TOKEN' : npm.tokenSecret;
        // Each selected package is checked on its own: the step only skips when
        // every one is already published, so one published package never
        // blocks the others (or a rerun after a partial failure).
        const lines = [
            'set -euo pipefail',
            'version="${{ steps.release.outputs.version }}"',
            ...npmPendingLines(npm),
            'if [ ! -s "$packages" ]; then',
            '  echo "::warning::No npm package to publish (private, or no name/version). Set ci.release.publish.npm.workspaces to publish workspaces."',
            '  exit 0',
            'fi',
            'if [ "${#pending[@]}" -eq 0 ]; then',
            '  echo "Every npm package is already published; skipping."',
            '  exit 0',
            'fi',
            // The unpublished package directories, for a custom `command`.
            'DBX_NPM_PENDING="$(printf \'%s\\n\' "${pending[@]}")"',
            'export DBX_NPM_PENDING',
            'if [[ "$version" == *-* ]]; then',
            '  tag="${version#*-}"; tag="${tag%%.*}"',
            'else',
            '  tag="latest"',
            'fi',
        ];
        if (npm.command) {
            lines.push(...npm.command.split('\n'));
        } else {
            const args = [`--access ${access}`];
            if (provenance) args.push('--provenance');
            lines.push(`args=(${args.join(' ')})`);
            lines.push(
                'for pkg_dir in "${pending[@]}"; do',
                '  pkg_version="$(node -p "require(\'./$pkg_dir/package.json\').version")"',
                ...(npm.tag
                    ? [`  pkg_tag=${shellSingle(npm.tag)}`]
                    : [
                          '  if [[ "$pkg_version" == *-* ]]; then',
                          '    pkg_tag="${pkg_version#*-}"; pkg_tag="${pkg_tag%%.*}"',
                          '  else',
                          '    pkg_tag="latest"',
                          '  fi',
                      ]),
                '  if [ "$pkg_dir" = "." ]; then',
                '    npm publish "${args[@]}" --tag "$pkg_tag"',
                '  else',
                // Pack with the package manager so `workspace:` ranges are
                // rewritten, then publish the tarball with npm (same auth and
                // provenance as the root package).
                '    out="$(mktemp -d)"',
                `    (cd "$pkg_dir" && ${packCommand(packageManager, '"$out"')})`,
                '    npm publish "$out"/*.tgz "${args[@]}" --tag "$pkg_tag"',
                '  fi',
                'done'
            );
        }
        const secret = tokenSecret ? configSecret(tokenSecret, 'NPM_TOKEN') : '';
        steps.push({
            name: 'Publish to npm',
            ...(secret ? { env: { NODE_AUTH_TOKEN: `\${{ secrets.${secret} }}` } } : {}),
            run: lines.join('\n'),
        });
    }

    if (vscode) {
        steps.push({ name: 'Package VS Code extension', run: vscode.packageCommand });
        if (vscode.publishCommand || vscode.publishPrereleaseCommand) {
            let run: string;
            if (vscode.publishCommand && vscode.publishPrereleaseCommand) {
                run = [
                    'set -euo pipefail',
                    'if [[ "${{ steps.release.outputs.prerelease }}" == "true" ]]; then',
                    indentShell(vscode.publishPrereleaseCommand),
                    'else',
                    indentShell(vscode.publishCommand),
                    'fi',
                ].join('\n');
            } else {
                run = (vscode.publishCommand ?? vscode.publishPrereleaseCommand)!;
            }
            steps.push({ name: 'Publish VS Code extension', run });
        }
    }

    if (github) {
        const tokenSecret = github.tokenSecret
            ? configSecret(github.tokenSecret, 'GITHUB_TOKEN')
            : secretName(tokens, 'githubTokenSecret', 'GITHUB_TOKEN');
        const tag = shellVersionTemplate(github.tag ?? 'v{version}');
        const title = shellVersionTemplate(github.title ?? 'v{version}');
        const assets = [...(github.assets ?? [])];
        if (vscode?.asset) assets.push(vscode.asset);
        const lines = [
            'set -euo pipefail',
            'version="${{ steps.release.outputs.version }}"',
            `tag="${tag}"`,
            `title="${title}"`,
            'if gh release view "$tag" >/dev/null 2>&1; then',
            '  echo "GitHub Release $tag already exists; skipping."',
            '  exit 0',
            'fi',
        ];
        if (github.generateNotes) {
            lines.push('args=(--title "$title" --generate-notes)');
        } else {
            lines.push(
                `notes="$(${engine} changelog --release-body "$version")"`,
                '[ -n "$notes" ] || notes="Release $version"',
                'printf \'%s\\n\' "$notes" > RELEASE_NOTES.md',
                'args=(--title "$title" --notes-file RELEASE_NOTES.md)'
            );
        }
        lines.push(
            'prerelease="{{releasePrerelease}}"',
            'if [ "$prerelease" = "true" ] || { [ "$prerelease" = "auto" ] && [[ "$version" == *-* ]]; }; then',
            '  args+=(--prerelease)',
            'fi'
        );
        if (github.draft) lines.push('args+=(--draft)');
        lines.push(
            'if ! git rev-parse "$tag" >/dev/null 2>&1; then',
            '  git tag "$tag"',
            'fi',
            'git push origin "$tag" || true'
        );
        const assetArgs = assets.map(asset => `"${shellVersionTemplate(asset)}"`).join(' ');
        lines.push('gh release create "$tag" "${args[@]}"' + (assetArgs ? ` ${assetArgs}` : ''));
        steps.push({
            name: 'Create the GitHub Release',
            env: { GH_TOKEN: `\${{ secrets.${tokenSecret} }}` },
            run: lines.join('\n'),
        });
    }

    const environment = npm?.environment ?? github?.environment ?? vscode?.environment;
    return {
        name: 'publish',
        'runs-on': 'ubuntu-latest',
        // Also runs when `create-release-pr` found main already versioned (a
        // squash/merge-commit merge from dev drops the `chore: version packages`
        // subject). `!cancelled()` lets it run when that job is skipped on a
        // release commit.
        needs: 'create-release-pr',
        if: "!cancelled() && needs.create-release-pr.result != 'failure' && (github.event_name == 'workflow_dispatch' || contains(github.event.head_commit.message, 'chore: version packages') || contains(github.event.head_commit.message, 'release:') || needs.create-release-pr.outputs.publish == 'true')",
        ...(environment ? { environment } : {}),
        steps,
    };
}

/** Escape a plain string for use inside a regular expression. */
function escapeRegExp(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Build the issue-title normalization script from `ci.issues.rules`. */
function issueTitleScript(rules: IssuesRulesOptions | undefined): string[] {
    if (!rules) {
        return [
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
        ];
    }
    const mapping = rules.labels ?? {
        '*bug*': '[bug]',
        '*enhancement*': '[feat]',
        '*feature*': '[feat]',
        '*feat*': '[feat]',
    };
    const entries = Object.entries(mapping);
    const ignore = rules.ignoreLabels ?? [];
    const prefixes = [...new Set(entries.map(([, prefix]) => prefix))];
    const lines = [
        'set -euo pipefail',
        'shopt -s nocasematch',
        'labels=$(gh issue view "$ISSUE_NUMBER" --json labels -q \'.labels[].name\' || true)',
        'title=$(gh issue view "$ISSUE_NUMBER" --json title -q \'.title\')',
    ];
    if (ignore.length > 0) {
        lines.push(
            `ignore_patterns=(${ignore.map(value => shellSingle(value)).join(' ')})`,
            'for label in $labels; do',
            '  for pattern in "${ignore_patterns[@]}"; do',
            '    if [[ "$label" == $pattern ]]; then',
            '      echo "Issue #$ISSUE_NUMBER has an ignored label; skipping."; exit 0',
            '    fi',
            '  done',
            'done'
        );
    }
    lines.push(
        `label_patterns=(${entries.map(([pattern]) => shellSingle(pattern)).join(' ')})`,
        `label_prefixes=(${entries.map(([, prefix]) => shellSingle(prefix)).join(' ')})`,
        'prefix=""',
        'for label in $labels; do',
        '  for i in "${!label_patterns[@]}"; do',
        '    if [[ "$label" == ${label_patterns[$i]} ]]; then',
        '      prefix="${label_prefixes[$i]}"',
        '      break 2',
        '    fi',
        '  done',
        'done',
        'if [ -z "$prefix" ]; then echo "No matching label on issue #$ISSUE_NUMBER; skipping."; exit 0; fi'
    );
    if (prefixes.length > 0) {
        const alternation = prefixes.map(prefix => escapeRegExp(prefix)).join('|');
        lines.push(
            `stripped=$(printf '%s' "$title" | sed -E ${shellSingle(`s/^(${alternation}) *//I`)})`
        );
    } else {
        lines.push('stripped="$title"');
    }
    const template = rules.title ?? '{prefix} {title}';
    const expression =
        '"' +
        template
            .split(/(\{prefix\}|\{title\})/)
            .map(part => {
                if (part === '{prefix}') return '${prefix}';
                if (part === '{title}') return '${stripped}';
                return shellDouble(part);
            })
            .join('') +
        '"';
    lines.push(
        `new_title=${expression}`,
        'if [ "$new_title" = "$title" ]; then echo "Issue #$ISSUE_NUMBER title already conforms."; exit 0; fi',
        'gh issue edit "$ISSUE_NUMBER" --title "$new_title"'
    );
    return lines;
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
    /** Shared partial job overrides keyed by job id. */
    jobOverrides?: Record<string, WorkflowJobOverride>;
    /** Config-defined workflows (enabled by presence; no boolean form). */
    custom?: Record<string, CustomWorkflowSettings>;
    /** Release PR options (`ci.release.pr`). */
    releasePr?: ReleasePrOptions;
    /** Publishing presets (`ci.release.publish`). */
    releasePublish?: ReleasePublishOptions;
    /** Issue-title normalization rules (`ci.issues.rules`). */
    issuesRules?: IssuesRulesOptions;
    /** Built-in CI commands to swap or disable (`ci.ci.build` / `ci.ci.commands`). */
    ciCommands?: CiCommandsOptions;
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
    const tokenExpression = githubToken(tokens);
    const publishJob = releasePublishJob(tokens, options.releasePublish);
    const publishNpm = normalizePreset<ReleaseNpmPublishOptions>(options.releasePublish?.npm);
    const publishNeedsIdToken = Boolean(
        (publishNpm && publishNpm.provenance !== false) || options.releasePublish?.vscode
    );
    const ciCommands = options.ciCommands ?? {};
    const ciCommitlintRun =
        typeof ciCommands.commitlint === 'string'
            ? ciCommands.commitlint
            : `set -euo pipefail\nbase="\${{ github.event.pull_request.base.sha || github.event.before }}"\nhead="\${{ github.event.pull_request.head.sha || github.event.after }}"\n${cli(tokens, 'commitlint')} --from "$base" --to "$head" --config "${tokens.commitlintConfig}"`;
    const ciSyncRun =
        typeof ciCommands.sync === 'string'
            ? ciCommands.sync
            : `${engine} sync --check --recursive`;
    const ciBuildRun =
        typeof ciCommands.build === 'string' ? ciCommands.build : `${tokens.packageManager} build`;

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
                        ...setupSteps(
                            tokens,
                            ciCommands.install !== undefined ? { install: ciCommands.install } : {}
                        ),
                        ...(commitlint && ciCommands.commitlint !== false
                            ? [
                                  {
                                      name: 'Commitlint (Conventional Commits)',
                                      if: "${{ github.event_name == 'pull_request' || github.event.before != '0000000000000000000000000000000000000000' }}",
                                      run: ciCommitlintRun,
                                  } satisfies WorkflowStep,
                              ]
                            : []),
                        ...(ciCommands.sync === false
                            ? []
                            : [
                                  {
                                      name: 'Verify generated files are in sync',
                                      run: ciSyncRun,
                                  },
                              ]),
                        ...(ciCommands.build === false ? [] : [{ name: 'Build', run: ciBuildRun }]),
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
                    env: { GITHUB_TOKEN: tokenExpression },
                    steps: [
                        ...setupSteps(tokens),
                        {
                            name: 'Generate changelog + bump versions',
                            env: { GITHUB_TOKEN: tokenExpression },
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
                            env: { GITHUB_TOKEN: tokenExpression },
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
            permissions: {
                contents: 'write',
                'pull-requests': 'write',
                ...(publishNeedsIdToken ? { 'id-token': 'write' } : {}),
            },
            concurrency: { group: 'release', 'cancel-in-progress': false },
            // The default job opens a release PR. A custom job that creates the
            // GitHub Release can use `{{releasePrerelease}}` (from
            // `ci.release.prerelease`) to decide whether to pass `--prerelease`.
            jobs: {
                'create-release-pr': {
                    'runs-on': 'ubuntu-latest',
                    if: "(github.event_name == 'push' || github.event_name == 'workflow_dispatch') && !startsWith(github.event.head_commit.message, 'chore: version packages ') && !startsWith(github.event.head_commit.message, 'release: ')",
                    env: { GITHUB_TOKEN: tokenExpression },
                    outputs: { publish: '${{ steps.release_pr.outputs.publish }}' },
                    steps: [
                        ...setupSteps(tokens),
                        {
                            name: 'Open release PR',
                            id: 'release_pr',
                            env: { GITHUB_TOKEN: tokenExpression },
                            run: releasePrScript(
                                tokens,
                                main,
                                options.releasePr,
                                options.releasePublish
                            ).join('\n'),
                        },
                    ],
                },
                ...(publishJob ? { publish: publishJob } : {}),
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
                            run: issueTitleScript(options.issuesRules).join('\n'),
                        },
                    ],
                },
            },
        },
    };
}

/** Normalize a `steps` config into a list of per-job step groups. */
function stepGroups(config: WorkflowOptions): {
    job?: string;
    before?: WorkflowStep[];
    afterCheckout?: WorkflowStep[];
    after?: WorkflowStep[];
}[] {
    if (!config.steps) return [];
    return Array.isArray(config.steps) ? config.steps : [config.steps];
}

/** Merge partial job overrides into existing jobs (steps replace, objects shallow-merge). */
function applyJobOverrides(
    workflow: Workflow,
    overrides: Record<string, WorkflowJobOverride> | undefined
): void {
    if (!overrides) return;
    for (const [jobId, override] of Object.entries(overrides)) {
        const job = workflow.jobs[jobId];
        if (!job || !override) continue;
        const merged: WorkflowJob = { ...job };
        for (const [key, value] of Object.entries(override)) {
            if (value === undefined) continue;
            if (key === 'steps') {
                merged.steps = value as WorkflowStep[];
                continue;
            }
            const record = merged as unknown as Record<string, unknown>;
            const current = record[key];
            record[key] =
                isPlainObject(current) && isPlainObject(value) ? { ...current, ...value } : value;
        }
        workflow.jobs[jobId] = merged;
    }
}

/** Merge a consumer's {@link WorkflowOptions} over a default workflow. */
export function applyWorkflowConfig(
    workflow: Workflow,
    config: WorkflowOptions = {},
    sharedJobOverrides?: Record<string, WorkflowJobOverride>
): Workflow {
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
    applyJobOverrides(next, sharedJobOverrides);
    applyJobOverrides(next, config.jobOverrides as Record<string, WorkflowJobOverride> | undefined);

    const jobIds = Object.keys(next.jobs);
    const defaultJob = jobIds[0];
    for (const group of stepGroups(config)) {
        const jobId = group.job ?? defaultJob;
        if (!jobId) continue;
        const job = next.jobs[jobId];
        if (!job) continue;
        // `afterCheckout` goes right after the first checkout step, so it can
        // use the repository files; without a checkout it starts the job.
        const checkout = job.steps.findIndex(step => usesAction(step, 'actions/checkout'));
        const split = checkout + 1;
        job.steps = [
            ...(group.before ?? []),
            ...job.steps.slice(0, split),
            ...(group.afterCheckout ?? []),
            ...job.steps.slice(split),
            ...(group.after ?? []),
        ];
    }

    return next;
}

export interface RenderWorkflowOptions {
    /** Base replacement tokens (merged with the workflow's own `tokens`). */
    tokens: Replacements;
    /** The consumer's per-workflow config. */
    config?: WorkflowOptions | ReleaseWorkflowOptions | IssuesWorkflowOptions | CiWorkflowOptions;
    /** Shared partial job overrides keyed by job id. */
    jobOverrides?: Record<string, WorkflowJobOverride>;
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
    const includeCommitlint = config.commitlint ?? options.commitlint !== false;
    const releaseConfig = id === 'release' ? (config as ReleaseWorkflowOptions) : undefined;
    const issuesConfig = id === 'issues' ? (config as IssuesWorkflowOptions) : undefined;
    const ciConfig = id === 'ci' ? (config as CiWorkflowOptions) : undefined;
    const ciCommands: CiCommandsOptions = { ...ciConfig?.commands };
    if (ciConfig?.build !== undefined && ciCommands.build === undefined) {
        ciCommands.build = ciConfig.build;
    }
    const base = defaultWorkflows(tokens, {
        commitlint: includeCommitlint !== false,
        ...(releaseConfig?.pr ? { releasePr: releaseConfig.pr } : {}),
        ...(releaseConfig?.publish ? { releasePublish: releaseConfig.publish } : {}),
        ...(issuesConfig?.rules ? { issuesRules: issuesConfig.rules } : {}),
        ...(Object.keys(ciCommands).length > 0 ? { ciCommands } : {}),
    })[id];
    // Resolve any `{{ }}` tokens that survived into the object (eg. extra steps).
    const resolved = applyReplacementsDeep(
        applyWorkflowConfig(base, config, options.jobOverrides),
        tokens
    );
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
    const merged = applyWorkflowConfig(base, config, options.jobOverrides);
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
