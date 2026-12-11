import { execSync } from 'node:child_process';
import { rmSync } from 'node:fs';

import { defineConfig } from 'vite-plus';

import { dbx } from '@deltabox/toolchain/vite';

import { rootPackConfig } from './scripts/root-pack.js';
import { htmlAsTextPlugin } from './scripts/workspace-vite.js';

/**
 * The toolchain dogfoods itself through the `dbx()` Vite/Vite+ plugin.
 *
 * The whole toolchain config lives in the plugin's `toolchain` option, so this
 * repo has no `dbx.config.*`: `dbx sync` reads the plugin back from this file.
 * Vite+ options (Vitest, `pack`, the task runner) live in the normal top-level
 * fields, so there is no `vitest.config.*` and no `tsdown.config.*` either.
 *
 * Changelog automation follows the `dev` -> `main` flow: pushes to `dev` generate
 * the changelog (and version bumps), and pushes to `main` run the release job
 * (tag + GitHub Release with the VSIX, npm publish, Marketplace). The generated
 * `release` workflow is disabled in favour of that custom one.
 */
export default defineConfig({
    plugins: [
        htmlAsTextPlugin(),
        dbx({
            // `vite` is intentionally absent: this file *is* the Vite config.
            toolchain: {
                project: {
                    type: 'monorepo-root',
                    name: 'toolchain',
                    scope: '@deltabox',
                    author: 'Victor Sango <victor@dbx.studio>',
                    license: 'MPL-2.0',
                    homepage: 'https://toolchain.dbx.studio',
                    repo: 'https://github.com/deltabox-studio/toolchain',
                    description:
                        'A superset of Vite+ with rich extras: project synchronization, config generator, tsconfig management, MCP server, CI and changelog automation, providers, catalogs and a VS Code extension. Use it as a Vite plugin or standalone.',
                    nodeVersion: '22',
                    packageManager: 'yarn',
                    packageManagerVersion: '4.17.1',
                },
                hooks: {
                    // The dev shell is generated from the stable extension
                    // manifest, including its version. Regenerate it after a
                    // changelog bump so the version commit includes the dev
                    // package.json instead of leaving `sync --check` to fail on
                    // the next CI run.
                    afterVersion: ({ cwd }) => {
                        execSync('yarn apply:manifest:dev:sync', {
                            cwd,
                            stdio: 'inherit',
                            windowsHide: true,
                        });
                        // The intro is baked into CHANGELOG.md by the changelog
                        // run; the version commit must not keep the one-time
                        // source file on dev/main.
                        if (process.env.CI) {
                            rmSync(new URL('CHANGELOG.v3-intro.md', import.meta.url), {
                                force: true,
                            });
                        }
                    },
                },
                // Generate each workspace `tsconfig.json` from its
                // `tsconfig.default.json`, wiring the shared `paths` from
                // `tsconfig.workspaces.json`. The template fixtures under
                // `packages/tsconfig/src/templates` are excluded.
                tsconfig: {
                    exclude: ['**/src/templates/**'],
                    // Auto-wire the aliases and rewrite the private workspaces onto
                    // the published `@deltabox/toolchain/<name>` subpaths (eg.
                    // `@deltabox/toolchain-shared` -> `@deltabox/toolchain/shared`).
                    auto: {
                        rewriteAlias: {
                            '^@deltabox/toolchain-(.+)$': '@deltabox/toolchain/$1',
                        },
                    },
                    // Keep the hand-written references: the typecheck task uses
                    // `tsc -p --noEmit` (not `tsc -b`), and `tsc -p` does not follow
                    // project references. Keep them in sync manually when exports change.
                    refsAuto: false,
                },
                // Shared formatting/linting lives at the top level so every workspace
                // (even one with a hand-written `vite.config.*`) inherits it.
                fmt: {
                    // The toolchain defaults (DEFAULT_FMT_RULES) already cover the
                    // formatter style, import sorting and default ignores; only the
                    // repo's 4-space convention and its extra ignore globs differ.
                    oxc: {
                        tabWidth: 4,
                        ignorePatterns: [
                            '**/node_modules/**',
                            '**/dist/**',
                            '**/.turbo/**',
                            '**/.generated/**',
                            '**/.vite-hooks/_/**',
                            '*.json',
                            'packages/*/*.json',
                            '**/tsconfig*.json',
                            'biome.json',
                            '**/*.yml',
                            '**/*.yaml',
                            // The changelog pipeline owns its own markdown format.
                            '**/CHANGELOG.md',
                            'CHANGELOG.proposed.md',
                            // Generated by `dbx sync` for each workspace; keep them
                            // byte-stable for `sync --check`. This root file is
                            // hand-written in plugin mode, so it is formatted.
                            'packages/**/vite.config.ts',
                            // Generated at a wider width from a vendor schema; formatting
                            // them at 100 columns would more than double their size. Use
                            // `**/` so the patterns also match from each workspace root.
                            '**/types/vendor/biome-config.ts',
                            '**/types/vendor/azure-pipelines.ts',
                            '**/types/vendor/oxlint-config.ts',
                        ],
                    },
                },
                lint: {
                    // Same idea: the default Oxlint rules apply untouched; the repo
                    // only adds its generated-output ignores.
                    oxc: {
                        ignorePatterns: [
                            '**/node_modules/**',
                            '**/dist/**',
                            '**/.turbo/**',
                            '**/.generated/**',
                            '**/.vite-hooks/_/**',
                        ],
                    },
                },
                ci: {
                    changelog: {
                        vscode: true,
                        // One-time v3 intro for the stable changelog entry and
                        // the GitHub Release body.
                        intro: { file: 'CHANGELOG.v3-intro.md', target: '.' },
                        // Publishable workspaces are versioned individually: only a
                        // package with commits gets a bump + changelog entry.
                        versioning: {
                            target: 'individual',
                        },
                        // A stable release groups every beta since the last stable
                        // release into one body; each beta still gets its own delta.
                        release: { group: true },
                        // `dev` has no default: preset it to keep the `dev` -> `main`
                        // flow (pushes to `dev` generate the changelog; `main` releases).
                        branches: { dev: 'dev' },
                        // The workspace names double as commitlint scopes.
                        commitlint: {
                            scopes: [
                                'shared',
                                'config',
                                'core',
                                'project',
                                'tsconfig',
                                'pack',
                                'vite',
                                'docker',
                                'template',
                                'migrate',
                                'changelog',
                                'vscode',
                                'mcp',
                                'cli',
                                'ci',
                                'release',
                                'deps',
                            ],
                        },
                    },
                    // Release on every push to `main`: tag + GitHub Release (notes
                    // from CHANGELOG.md + the packaged VS Code extension), publish to
                    // npm and publish the extension to the VS Code Marketplace. The
                    // whole flow is managed here - no hand-written workflow file.
                    release: {
                        // Mark beta versions as GitHub prereleases from their
                        // semver suffix. Set false to publish every version as a
                        // normal release, or true to always mark them.
                        prerelease: 'auto',
                        extra: {
                            permissions: { contents: 'write', 'id-token': 'write' },
                            concurrency: { group: 'release', 'cancel-in-progress': false },
                        },
                        jobs: {
                            'create-release-pr': {
                                name: 'release',
                                'runs-on': 'ubuntu-latest',
                                // The npm OIDC trusted publisher is bound to this GitHub
                                // environment, so the job must declare it for the OIDC
                                // `environment` claim to match. It is also what exposes
                                // the environment's `NPM_TOKEN` secret to the job.
                                environment: 'toolchain / release',
                                steps: [
                                    {
                                        name: 'Checkout',
                                        uses: 'actions/checkout@v5',
                                        with: {
                                            'fetch-depth': 0,
                                            token: '${{ secrets.GITHUB_TOKEN }}',
                                        },
                                    },
                                    {
                                        name: 'Setup Node',
                                        uses: 'actions/setup-node@v5',
                                        with: {
                                            'node-version': '{{nodeVersion}}',
                                            'registry-url': 'https://registry.npmjs.org',
                                            // v5 auto-caches before Corepack is enabled.
                                            'package-manager-cache': false,
                                        },
                                    },
                                    {
                                        name: 'Enable Corepack',
                                        run: 'corepack enable\ncorepack prepare {{packageManager}}@{{yarnVersion}} --activate',
                                    },
                                    {
                                        name: 'Install dependencies',
                                        run: '{{packageManager}} install --immutable',
                                    },
                                    { name: 'Build', run: '{{packageManager}} build' },
                                    {
                                        name: 'Resolve version + release state',
                                        id: 'release',
                                        run: [
                                            'version="$(node -p "require(\'./package.json\').version")"',
                                            'echo "version=$version" >> "$GITHUB_OUTPUT"',
                                            'if [[ "$version" == *-* ]]; then',
                                            '  echo "prerelease=true" >> "$GITHUB_OUTPUT"',
                                            '  echo "versionClean=${version%%-*}" >> "$GITHUB_OUTPUT"',
                                            'else',
                                            '  echo "prerelease=false" >> "$GITHUB_OUTPUT"',
                                            '  echo "versionClean=$version" >> "$GITHUB_OUTPUT"',
                                            'fi',
                                            // Tags are not a release-state check: a
                                            // previous run may have pushed the tag before
                                            // GitHub rejected the release. The tag step is
                                            // idempotent and the release step fails if the
                                            // GitHub Release itself already exists.
                                            'name="$(node -p "require(\'./package.json\').name")"',
                                            'if npm view "$name@$version" version >/dev/null 2>&1; then',
                                            '  echo "$name@$version is already published."',
                                            '  echo "npmPublished=true" >> "$GITHUB_OUTPUT"',
                                            'else',
                                            '  echo "npmPublished=false" >> "$GITHUB_OUTPUT"',
                                            'fi',
                                        ].join('\n'),
                                    },
                                    {
                                        name: 'Resolve VS Code extension version',
                                        id: 'release_vsix',
                                        run: [
                                            'name="$({{packageManager}} workspace toolchain-vscode node -p "require(\'./package.json\').name")"',
                                            'extensionId="deltabox.$name"',
                                            'version="$({{packageManager}} workspace toolchain-vscode node -p "require(\'./package.json\').version")"',
                                            'echo "name=$name" >> "$GITHUB_OUTPUT"',
                                            'echo "extensionId=$extensionId" >> "$GITHUB_OUTPUT"',
                                            'echo "version=$version" >> "$GITHUB_OUTPUT"',
                                            'if [[ "$version" == *-* ]]; then',
                                            '  echo "prerelease=true" >> "$GITHUB_OUTPUT"',
                                            'else',
                                            '  echo "prerelease=false" >> "$GITHUB_OUTPUT"',
                                            'fi',
                                            'extensionFileName="$name-v$version.vsix"',
                                            'echo "extensionFileName=$extensionFileName" >> "$GITHUB_OUTPUT"',
                                        ].join('\n'),
                                    },
                                    {
                                        name: 'Package the VS Code extension',
                                        run: [
                                            'if [[ "${{ steps.release_vsix.outputs.prerelease }}" == "true" ]]; then',
                                            '  {{packageManager}} workspace toolchain-vscode build:vsix:prerelease --out "${{ steps.release_vsix.outputs.extensionFileName }}"',
                                            'else',
                                            '  {{packageManager}} workspace toolchain-vscode build:vsix:marketplace --out "${{ steps.release_vsix.outputs.extensionFileName }}"',
                                            'fi',
                                        ].join('\n'),
                                    },
                                    {
                                        name: 'Publish the VS Code extension to the Marketplace',
                                        // The release job already runs in the
                                        // `toolchain / release` environment, which
                                        // trusts this repository's GitHub OIDC token.
                                        run: [
                                            'if [[ "${{ steps.release_vsix.outputs.prerelease }}" == "true" ]]; then',
                                            '  {{packageManager}} workspace toolchain-vscode publish:vsix --out "${{ steps.release_vsix.outputs.extensionFileName }}" --pre-release',
                                            'else',
                                            '  {{packageManager}} workspace toolchain-vscode publish:vsix --out "${{ steps.release_vsix.outputs.extensionFileName }}"',
                                            'fi',
                                        ].join('\n'),
                                    },
                                    {
                                        name: 'Extract release notes',
                                        // Published-release discovery uses `gh release list`.
                                        env: { GH_TOKEN: '${{ secrets.GITHUB_TOKEN }}' },
                                        run: [
                                            // Aggregate every changelog entry since the last
                                            // released version. The CLI helper only considers
                                            // tags whose versions exist in CHANGELOG.md, so
                                            // calendar/CI tags cannot leak the whole file.
                                            // `ci.changelog.release.group` rolls every beta
                                            // since the last stable release into one body.
                                            'notes="$({{packageManager}} dbx changelog --release-body "${{ steps.release.outputs.version }}")"',
                                            '[ -n "$notes" ] || notes="Release v${{ steps.release.outputs.version }}"',
                                            'printf \'%s\\n\' "$notes" > RELEASE_NOTES.md',
                                            // GitHub rejects release bodies over 125k
                                            // characters. Keep the full history in
                                            // CHANGELOG.md and truncate the release body.
                                            'node scripts/truncate-release-notes.mjs',
                                        ].join('\n'),
                                    },
                                    {
                                        name: 'Create the GitHub Release',
                                        env: { GH_TOKEN: '${{ secrets.GITHUB_TOKEN }}' },
                                        run: [
                                            'version="${{ steps.release.outputs.version }}"',
                                            // A missing release is recoverable after a
                                            // tag push; an existing release is a real
                                            // duplicate and must fail loudly.
                                            'if gh release view "v$version" >/dev/null 2>&1; then',
                                            '  echo "::error::GitHub Release v$version already exists."',
                                            '  exit 1',
                                            'fi',
                                            'args=(--title "v$version" --notes-file RELEASE_NOTES.md)',
                                            // `releasePrerelease` comes from
                                            // `ci.release.prerelease` (`auto` by default).
                                            'prerelease="{{releasePrerelease}}"',
                                            'if [ "$prerelease" = "true" ] || { [ "$prerelease" = "auto" ] && [[ "$version" == *-* ]]; }; then',
                                            '  args+=(--prerelease)',
                                            'fi',
                                            // Reuse an existing tag (a failed release can
                                            // leave the tag behind) and push it so tag
                                            // consumers receive a real push event.
                                            'if ! git rev-parse "v$version" >/dev/null 2>&1; then',
                                            '  git tag "v$version"',
                                            'fi',
                                            'git push origin "v$version" || true',
                                            'gh release create "v$version" "${args[@]}" "packages/vscode/${{ steps.release_vsix.outputs.extensionFileName }}"',
                                        ].join('\n'),
                                    },
                                    {
                                        // Trusted publishing (OIDC) needs npm >= 11.5.1
                                        // (and >= 11.15.0 for `npm stage`), but Node 22
                                        // bundles npm 10 — without the upgrade the publish
                                        // silently falls back to token auth and fails.
                                        name: 'Upgrade npm for trusted publishing',
                                        if: "steps.release.outputs.npmPublished == 'false'",
                                        run: 'npm install -g npm@^11.15.1',
                                    },
                                    {
                                        // Try a direct publish first; if the trusted
                                        // publisher isn't allowed to `npm publish`, fall
                                        // back to a **staged** publish (which is always
                                        // permitted for a trusted publisher and defers
                                        // the maintainer's 2FA approval). npm exchanges
                                        // the GitHub OIDC token for a short-lived registry
                                        // token and adds provenance automatically. `yarn
                                        // pack` resolves `catalog:`/`workspace:` first.
                                        //
                                        // A prerelease must be published under an npm
                                        // dist-tag (`3.0.0-beta.1` -> `beta`), otherwise
                                        // npm refuses it; stable releases keep `latest`.
                                        name: 'Publish to npm (fallback: staged)',
                                        if: "steps.release.outputs.npmPublished == 'false'",
                                        run: [
                                            'version="${{ steps.release.outputs.version }}"',
                                            'if [[ "$version" == *-* ]]; then',
                                            '  npm_tag="${version#*-}"',
                                            '  npm_tag="${npm_tag%%[.+]*}"',
                                            'else',
                                            '  npm_tag="latest"',
                                            'fi',
                                            '{{packageManager}} pack --out toolchain.tgz',
                                            'if npm publish toolchain.tgz --access public --tag "$npm_tag"; then',
                                            '  echo "Published to npm (tag: $npm_tag)."',
                                            'else',
                                            '  echo "::warning::Direct publish failed; falling back to a staged publish."',
                                            '  npm stage publish toolchain.tgz --access public --tag "$npm_tag"',
                                            'fi',
                                        ].join('\n'),
                                    },
                                    // {
                                    //     // Publish every public `packages/*` workspace
                                    //     // whose version is not on the registry yet.
                                    //     // Private packages (and already-published
                                    //     // versions) are skipped by the script.
                                    //     name: 'Publish stale workspace packages',
                                    //     if: "steps.release.outputs.skip == 'false' || steps.release.outputs.npmPublished == 'false'",
                                    //     run: 'node scripts/publish-workspaces.mjs',
                                    // },
                                ],
                            },
                        },
                    },
                    // Dependabot keeps the actions (incl. `setup-vp`) and npm
                    // dependencies up to date. Opt-in like every workflow.
                    // Group the routine minor/patch npm updates, but keep Vite+
                    // (the toolchain's core peer) as its own reviewable PR.
                    dependabot: {
                        schedule: 'weekly',
                        labels: ['deps'],
                        openPullRequestsLimit: 10,
                        // Allow every package so security updates are not
                        // restricted; the ignore rules only keep automatic
                        // version updates out of major bumps. Vite/Vite+ stay
                        // separate reviewable PRs via the group exclusions.
                        allow: {
                            npm: [{ 'dependency-name': '*' }],
                            'github-actions': [{ 'dependency-name': '*' }],
                        },
                        ignore: {
                            npm: [
                                {
                                    'dependency-name': '*',
                                    'update-types': ['version-update:semver-major'],
                                },
                            ],
                            'github-actions': [
                                {
                                    'dependency-name': '*',
                                    'update-types': ['version-update:semver-major'],
                                },
                            ],
                        },
                        groups: {
                            'minor-and-patch': {
                                'exclude-patterns': ['vite', 'vite-plus'],
                                'update-types': ['minor', 'patch'],
                            },
                        },
                        // Open PRs for vulnerable dependencies (grouped per
                        // ecosystem). The generated workflow enables GitHub's
                        // security updates; set DBX_GITHUB_TOKEN with admin
                        // access for the setting to be applied.
                        security: true,
                    },
                    // Keep the hand-written CI checks on top of the generated
                    // workflow (commitlint + `sync --check --recursive` + build come first).
                    ci: {
                        pullRequestBranches: [
                            'main',
                            'dev',
                            'release/**',
                            'feat/**',
                            'feature/**',
                            'fix/**',
                            'chore/**',
                            'dependabot/**',
                        ],
                        steps: {
                            after: [
                                // Auto-fix formatting + lint instead of failing the
                                // build on drift.
                                { name: 'Format + lint (auto-fix)', run: 'yarn check:fix' },
                                { name: 'Test', run: 'yarn test' },
                                { name: 'Typecheck', run: 'yarn typecheck' },
                                {
                                    name: 'Generate config docs + schema',
                                    run: 'yarn config:generate',
                                },
                                {
                                    name: 'Verify generated config artifacts are up to date',
                                    run: [
                                        'yarn fmt',
                                        'git diff --exit-code -- apps/docs/config/reference.md apps/docs/config/index.md apps/docs/config/cli.md apps/docs/config/env.md config.schema.json packages/shared/src/types/config.ts packages/shared/src/types/vendor/biome-config.ts',
                                    ].join('\n'),
                                },
                                {
                                    name: 'Build docs',
                                    run: 'yarn docs build',
                                },
                            ],
                        },
                        // The extension host tests need a display on Linux, so they run
                        // in their own job under Xvfb after the regular checks pass.
                        jobs: {
                            'vscode-integration': {
                                name: 'VS Code integration',
                                'runs-on': 'ubuntu-latest',
                                needs: 'ci',
                                steps: [
                                    {
                                        name: 'Checkout',
                                        uses: 'actions/checkout@v5',
                                        with: {
                                            'fetch-depth': 0,
                                            token: '${{ secrets.GITHUB_TOKEN }}',
                                        },
                                    },
                                    {
                                        name: 'Setup Node',
                                        uses: 'actions/setup-node@v5',
                                        with: {
                                            'node-version': '{{nodeVersion}}',
                                            // v5 auto-caches before Corepack is enabled.
                                            'package-manager-cache': false,
                                        },
                                    },
                                    {
                                        name: 'Enable Corepack',
                                        run: 'corepack enable\ncorepack prepare {{packageManager}}@{{yarnVersion}} --activate',
                                    },
                                    {
                                        name: 'Install dependencies',
                                        run: '{{packageManager}} install --immutable',
                                    },
                                    {
                                        // Cache the VS Code download by the exact stable
                                        // version, so a new release is fetched and saved
                                        // under a fresh key instead of reused.
                                        name: 'Resolve VS Code version',
                                        id: 'vscode',
                                        run: 'version="$(curl -fsSL "https://update.code.visualstudio.com/api/releases/stable?released=true" | jq -r \'.[0]\' || true)"\necho "version=${version:-unknown}" >> "$GITHUB_OUTPUT"',
                                    },
                                    {
                                        name: 'Cache VS Code',
                                        uses: 'actions/cache@v6',
                                        with: {
                                            path: 'packages/vscode/.vscode-test/vscode-linux-x64-${{ steps.vscode.outputs.version }}',
                                            key: '${{ runner.os }}-vscode-${{ steps.vscode.outputs.version }}',
                                        },
                                    },
                                    {
                                        name: 'Run VS Code extension integration tests',
                                        run: 'xvfb-run -a {{packageManager}} workspace toolchain-vscode test:integration',
                                    },
                                ],
                            },
                        },
                    },
                    issues: true,
                    sync: true,
                },
            },
        }),
    ],
    // Resolve workspace imports through the tsconfig `paths` in Vite.
    resolve: {
        tsconfigPaths: true,
    },
    // Vitest: every package's tests + the root CLI tests.
    test: {
        include: ['packages/**/tests/**/*.test.ts', 'tests/**/*.test.ts'],
        environment: 'node',
        // The changelog/CLI end-to-end tests spawn git and child processes.
        // Under the full parallel run a setup hook can exceed Vitest's 10s
        // default, so keep generous headroom for hooks and tests alike.
        testTimeout: 60_000,
        hookTimeout: 60_000,
        exclude: ['**/node_modules/**', '**/dist/**'],
    },
    // Vite+ staged checks: `.vite-hooks/pre-commit` runs `vp staged`, which
    // applies this to the files in the commit.
    staged: {
        '*': 'vp check --fix',
    },
    // Each package declares its own
    // build/typecheck/test tasks (with cache input/output) in its vite.config.ts;
    // here we define the workspace-root umbrella tasks.
    run: {
        tasks: {
            'build:root': {
                // `vp pack` reads the root `pack` config below.
                command: 'vp pack',
                cache: {
                    input: [{ auto: true }, '!dist/**', '!**/*.tsbuildinfo'],
                    output: ['dist/**'],
                },
            },
            'typecheck:root': {
                command: 'tsc -p tsconfig.json --noEmit',
                cache: { input: [{ auto: true }, '!**/*.tsbuildinfo'], output: [] },
            },
            'test:root': {
                command: "vp test run --exclude 'packages/**'",
                cache: { input: [{ auto: true }, '!**/*.tsbuildinfo'], output: [] },
            },
            'fmt:root': {
                command: 'vp fmt',
                cache: { input: [{ auto: true }], output: [] },
            },
            'fmt:check:root': {
                command: 'vp fmt --check',
                cache: { input: [{ auto: true }], output: [] },
            },
            'lint:root': {
                command: 'vp lint --fix',
                cache: { input: [{ auto: true }], output: [] },
            },
            'lint:check:root': {
                command: 'vp lint',
                cache: { input: [{ auto: true }], output: [] },
            },
            'check:root': {
                command: 'vp check',
                cache: { input: [{ auto: true }], output: [] },
            },
            'check:fix:root': {
                command: 'vp check --fix',
                cache: { input: [{ auto: true }], output: [] },
            },
        },
    },
    // The root pack config, shared with the checkout bootstrap. See
    // `scripts/root-pack.ts` for the details.
    pack: rootPackConfig,
});
