import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vite-plus/test';

import {
    DEFAULT_WORKFLOW_DIR,
    DEFAULT_WORKFLOW_TOKENS,
    renderCustomWorkflow,
    renderWorkflow,
    renderWorkflows,
    WORKFLOW_FILENAMES,
    workflowFilePath,
    type WorkflowId,
} from '../src/workflows.js';

const IDS = Object.keys(WORKFLOW_FILENAMES) as WorkflowId[];

describe('default workflows', () => {
    it('match the committed reference files', () => {
        for (const id of IDS) {
            const yaml = renderWorkflow(id, { tokens: DEFAULT_WORKFLOW_TOKENS });
            expect(yaml).toBeDefined();
            const file = fileURLToPath(
                new URL(`../src/ci/github/workflows/${WORKFLOW_FILENAMES[id]}`, import.meta.url)
            );
            expect(readFileSync(file, 'utf-8')).toBe(yaml);
        }
    });

    it('drives the published CLI and drops native builds', () => {
        expect(renderWorkflow('changelog', { tokens: {} })).toContain('yarn dbx changelog');
        const release = renderWorkflow('release', { tokens: {} })!;
        expect(release).toContain('Open release PR');
        expect(release).toContain('gh pr create');
        expect(release).not.toContain('build-native');
        expect(release).not.toContain('binaries');
    });

    it('resolves the releasePrerelease token for custom release jobs', () => {
        const yaml = renderWorkflow('release', {
            tokens: { releasePrerelease: false },
            config: {
                steps: {
                    after: [
                        { name: 'Check prerelease token', run: 'echo token={{releasePrerelease}}' },
                    ],
                },
            },
        })!;

        expect(yaml).toContain('token=false');
    });

    it('aggregates every changelog entry since the last released version', () => {
        const release = renderWorkflow('release', { tokens: {} })!;
        // Not the marker-only extraction (which only ever yields the latest entry).
        expect(release).not.toContain('<!-- release:start -->');
        // The CLI resolves the last released version and guards first releases.
        expect(release).toContain('changelog --release-body');
        expect(release).not.toContain('cat CHANGELOG.md');
    });
});

describe('workflow config', () => {
    it('overrides push branches', () => {
        const yaml = renderWorkflow('ci', {
            tokens: {},
            config: { pushBranches: ['main', 'next', 'v*'] },
        })!;
        expect(yaml).toContain('branches: [main, next, v*]');
    });

    it('overrides pull_request branches', () => {
        const yaml = renderWorkflow('ci', {
            tokens: {},
            config: { pullRequestBranches: ['main'] },
        })!;
        expect(yaml).toContain('pull_request:');
        expect(yaml).toContain('branches: [main]');
    });

    it('merges extra triggers and top-level keys', () => {
        const yaml = renderWorkflow('sync', {
            tokens: {},
            config: {
                triggers: { schedule: [{ cron: '0 6 * * *' }] },
                extra: { permissions: { contents: 'read' } },
            },
        })!;
        expect(yaml).toContain('schedule:');
        expect(yaml).toContain('cron: 0 6 * * *');
        expect(yaml).toContain('permissions:');
        expect(yaml).toContain('contents: read');
    });

    it('injects extra steps before/after a job', () => {
        const yaml = renderWorkflow('ci', {
            tokens: {},
            config: {
                steps: [
                    { job: 'ci', before: [{ name: 'Before', run: 'echo before' }] },
                    { job: 'ci', after: [{ name: 'After', run: 'echo after' }] },
                ],
            },
        })!;
        expect(yaml).toContain('name: Before');
        expect(yaml).toContain('name: After');
        expect(yaml.indexOf('name: Before')).toBeLessThan(yaml.indexOf('name: Checkout'));
    });

    it('injects `afterCheckout` steps right after the checkout step', () => {
        const yaml = renderWorkflow('ci', {
            tokens: {},
            config: {
                steps: {
                    job: 'ci',
                    before: [{ name: 'Before', run: 'echo before' }],
                    afterCheckout: [{ name: 'After checkout', run: 'echo files' }],
                },
            },
        })!;
        const names = [...yaml.matchAll(/^\s*- name: (.+)$/gm)].map(match => match[1]);
        const checkout = names.indexOf('Checkout');
        expect(names.indexOf('Before')).toBeLessThan(checkout);
        expect(names[checkout + 1]).toBe('After checkout');
    });

    it('starts a job without checkout with its `afterCheckout` steps', () => {
        const yaml = renderWorkflow('ci', {
            tokens: {},
            config: {
                jobs: {
                    extra: {
                        'runs-on': 'ubuntu-latest',
                        steps: [{ name: 'Hello', run: 'echo hi' }],
                    },
                },
                steps: {
                    job: 'extra',
                    before: [{ name: 'Before', run: 'echo before' }],
                    afterCheckout: [{ name: 'Early', run: 'echo early' }],
                },
            },
        })!;
        const extra = yaml.slice(yaml.indexOf('extra:'));
        const names = [...extra.matchAll(/^\s*- name: (.+)$/gm)].map(match => match[1]);
        expect(names).toEqual(['Before', 'Early', 'Hello']);
    });

    it('merges extra jobs', () => {
        const yaml = renderWorkflow('ci', {
            tokens: {},
            config: {
                jobs: { extra: { 'runs-on': 'ubuntu-latest', steps: [{ run: 'echo hi' }] } },
            },
        })!;
        expect(yaml).toContain('extra:');
    });

    it('honours disabling a workflow', () => {
        expect(
            renderWorkflow('issues', { tokens: {}, config: { enabled: false } })
        ).toBeUndefined();
    });

    it('uses the overridden package manager version and legacy yarnVersion', () => {
        const pnpm = renderWorkflow('ci', {
            tokens: {
                packageManager: 'yarn',
                packageManagerVersion: '4.17.1',
                yarnVersion: '4.17.1',
            },
            config: { tokens: { packageManager: 'pnpm' } },
        })!;
        expect(pnpm).toContain('corepack prepare pnpm@10.11.1 --activate');
        expect(pnpm).toContain('pnpm install --frozen-lockfile');

        const legacy = renderWorkflow('ci', {
            tokens: {},
            config: { tokens: { yarnVersion: '4.0.0' } },
        })!;
        expect(legacy).toContain('corepack prepare yarn@4.0.0 --activate');
    });

    it('sets up pnpm, npm and bun installs', () => {
        const pnpm = renderWorkflow('ci', {
            tokens: { packageManager: 'pnpm', packageManagerVersion: '10.11.1' },
        })!;
        expect(pnpm).toContain('pnpm install --frozen-lockfile');
        expect(pnpm).toContain('pnpm exec dbx');

        const npm = renderWorkflow('ci', {
            tokens: { packageManager: 'npm', packageManagerVersion: '11.19.0' },
        })!;
        expect(npm).toContain('npm install -g npm@11.19.0');
        expect(npm).toContain('npm ci');
        expect(npm).toContain('npx dbx');

        const bun = renderWorkflow('ci', {
            tokens: { packageManager: 'bun', packageManagerVersion: '1.3.0' },
        })!;
        expect(bun).toContain('oven-sh/setup-bun@v2');
        expect(bun).toContain('bun install --frozen-lockfile');
        expect(bun).toContain('bunx dbx');
    });

    it('uses `voidzero-dev/setup-vp` for Vite+ projects', () => {
        const yaml = renderWorkflow('ci', {
            tokens: { ...DEFAULT_WORKFLOW_TOKENS, vitePlus: true },
        })!;
        expect(yaml).toContain('uses: voidzero-dev/setup-vp@v1.22.0');
        expect(yaml).toContain('node-version: "22"');
        expect(yaml).toContain('cache: true');
        expect(yaml).not.toContain('actions/setup-node');
        expect(yaml).not.toContain('corepack');
    });

    it('pins an overridden setup-vp version and lets a workflow opt out', () => {
        const pinned = renderWorkflow('ci', {
            tokens: { vitePlus: true, setupVpVersion: 'v1.30.0' },
        })!;
        expect(pinned).toContain('uses: voidzero-dev/setup-vp@v1.30.0');

        const optedOut = renderWorkflow('ci', {
            tokens: { vitePlus: true },
            config: { tokens: { vitePlus: false } },
        })!;
        expect(optedOut).toContain('actions/setup-node@v7');
        expect(optedOut).not.toContain('setup-vp');
    });

    it('pins default action versions and allows overriding them with tokens', () => {
        const defaults = renderWorkflow('ci', { tokens: DEFAULT_WORKFLOW_TOKENS })!;
        expect(defaults).toContain('uses: actions/checkout@v7');
        expect(defaults).toContain('uses: actions/setup-node@v7');

        const pinned = renderWorkflow('ci', {
            tokens: DEFAULT_WORKFLOW_TOKENS,
            config: { tokens: { checkoutVersion: 'v7.0.1', setupNodeVersion: 'v7.2.0' } },
        })!;
        expect(pinned).toContain('uses: actions/checkout@v7.0.1');
        expect(pinned).toContain('uses: actions/setup-node@v7.2.0');

        const bun = renderWorkflow('ci', {
            tokens: { packageManager: 'bun', packageManagerVersion: '1.3.0' },
            config: { tokens: { checkoutVersion: 'v8', setupBunVersion: 'v3' } },
        })!;
        expect(bun).toContain('uses: actions/checkout@v8');
        expect(bun).toContain('uses: oven-sh/setup-bun@v3');
    });

    it('overrides built-in job fields without replacing the job', () => {
        const yaml = renderWorkflow('ci', {
            tokens: DEFAULT_WORKFLOW_TOKENS,
            config: {
                jobOverrides: {
                    ci: {
                        'runs-on': 'self-hosted',
                        'timeout-minutes': 20,
                        env: { FOO: 'bar' },
                        permissions: { contents: 'read' },
                    },
                },
            },
        })!;
        expect(yaml).toContain('runs-on: self-hosted');
        expect(yaml).toContain('timeout-minutes: 20');
        expect(yaml).toMatch(/FOO:\s*"?bar"?/);
        expect(yaml).toContain('contents: read');
        expect(yaml).toContain('Verify generated files are in sync');
    });

    it('overrides or disables generated CI commands', () => {
        const custom = renderWorkflow('ci', {
            tokens: DEFAULT_WORKFLOW_TOKENS,
            config: {
                build: 'node scripts/build.mjs',
                commands: {
                    sync: 'yarn dbx sync --check',
                    commitlint: 'echo custom commitlint',
                    install: 'yarn install --immutable --mode=skip-build',
                },
            },
        })!;
        expect(custom).toContain('run: node scripts/build.mjs');
        expect(custom).toContain('run: yarn dbx sync --check');
        expect(custom).toContain('run: echo custom commitlint');
        expect(custom).toContain('run: yarn install --immutable --mode=skip-build');
        expect(custom).toContain('name: Commitlint (Conventional Commits)');
        expect(custom).not.toContain('run: yarn build\n');

        const disabled = renderWorkflow('ci', {
            tokens: DEFAULT_WORKFLOW_TOKENS,
            config: {
                build: false,
                commands: { sync: false, commitlint: false, install: false },
            },
        })!;
        expect(disabled).not.toContain('name: Build');
        expect(disabled).not.toContain('Verify generated files are in sync');
        expect(disabled).not.toContain('Commitlint (Conventional Commits)');
        expect(disabled).not.toContain('Install dependencies');
    });

    it('prefers commands.build over build shorthand and supports Vite+ install overrides', () => {
        const preferred = renderWorkflow('ci', {
            tokens: DEFAULT_WORKFLOW_TOKENS,
            config: {
                build: 'node scripts/a.mjs',
                commands: { build: 'node scripts/b.mjs' },
            },
        })!;
        expect(preferred).toContain('run: node scripts/b.mjs');
        expect(preferred).not.toContain('node scripts/a.mjs');

        const vitePlus = { ...DEFAULT_WORKFLOW_TOKENS, vitePlus: true };
        const disabled = renderWorkflow('ci', {
            tokens: vitePlus,
            config: { commands: { install: false } },
        })!;
        expect(disabled).toContain('run-install: false');
        expect(disabled).not.toContain('Install dependencies');

        const swapped = renderWorkflow('ci', {
            tokens: vitePlus,
            config: { commands: { install: 'vp install --frozen-lockfile' } },
        })!;
        expect(swapped).toContain('run-install: false');
        expect(swapped).toContain('run: vp install --frozen-lockfile');
    });

    it('applies release PR options to the default release job', () => {
        const yaml = renderWorkflow('release', {
            tokens: DEFAULT_WORKFLOW_TOKENS,
            config: {
                pr: {
                    labels: ['release'],
                    reviewers: ['octocat'],
                    assignees: ['hubot'],
                    draft: true,
                    base: 'stable',
                    branchPrefix: 'release/v',
                    title: 'Release {version}',
                },
            },
        })!;
        expect(yaml).toContain('branch="release/v$version"');
        expect(yaml).toContain('--base "stable"');
        expect(yaml).toContain('--title "Release $version"');
        expect(yaml).toContain("--label 'release'");
        expect(yaml).toContain("--reviewer 'octocat'");
        expect(yaml).toContain("--assignee 'hubot'");
        expect(yaml).toContain('--draft');
        // No publish job without presets (the `publish` job output stays).
        expect(yaml).not.toContain('name: publish');
        expect(yaml).not.toContain('needs: create-release-pr');
    });

    it('appends opt-in npm, GitHub Release and VS Code publishing presets', () => {
        const yaml = renderWorkflow('release', {
            tokens: { ...DEFAULT_WORKFLOW_TOKENS, nodeVersion: '24', packageManager: 'yarn' },
            config: {
                prerelease: 'auto',
                publish: {
                    npm: {
                        access: 'public',
                        provenance: true,
                        tokenSecret: 'NPM_TOKEN',
                        environment: 'release',
                    },
                    githubRelease: {
                        draft: true,
                        assets: ['dist/app.tgz', 'dist/v{version}.vsix'],
                    },
                    vscode: {
                        packageCommand: 'yarn ext:package --out ext.vsix',
                        publishCommand: 'yarn ext:publish',
                        publishPrereleaseCommand: 'yarn ext:publish --pre-release',
                        asset: 'ext-{version}.vsix',
                    },
                },
            },
        })!;
        expect(yaml).toContain('  publish:');
        expect(yaml).toContain(
            "contains(github.event.head_commit.message, 'chore: version packages')"
        );
        expect(yaml).toContain('environment: release');
        expect(yaml).toContain('id-token: write');
        expect(yaml).toContain('Publish to npm');
        expect(yaml).toContain('secrets.NPM_TOKEN');
        expect(yaml).toContain('args=(--access public --provenance)');
        expect(yaml).toContain('npm publish "${args[@]}" --tag "$pkg_tag"');
        expect(yaml).toContain('Package VS Code extension');
        expect(yaml).toContain('yarn ext:package --out ext.vsix');
        expect(yaml).toContain('Publish VS Code extension');
        expect(yaml).toContain('yarn ext:publish --pre-release');
        expect(yaml).toContain('Create the GitHub Release');
        expect(yaml).toContain('dist/app.tgz');
        expect(yaml).toContain('dist/v$version.vsix');
        expect(yaml).toContain('ext-$version.vsix');
        expect(yaml).toContain('args=(--title "$title" --notes-file RELEASE_NOTES.md)');
        expect(yaml).toContain('args+=(--draft)');
        expect(yaml).toContain('prerelease="auto"');
        expect(yaml).toContain('gh release create "$tag" "${args[@]}"');
    });

    it('publishes a dev -> main merge that arrives already versioned', () => {
        const yaml = renderWorkflow('release', {
            tokens: DEFAULT_WORKFLOW_TOKENS,
            config: { publish: { npm: true, githubRelease: true } },
        })!;
        // The release-PR step skips an empty PR, drops a merged leftover branch
        // and hands off to `publish` through a job output.
        expect(yaml).toContain('id: release_pr');
        expect(yaml).toContain('publish: "${{ steps.release_pr.outputs.publish }}"');
        expect(yaml).toContain('if git diff --cached --quiet; then');
        expect(yaml).toContain('git merge-base --is-ancestor FETCH_HEAD HEAD');
        expect(yaml).toContain('git push origin --delete "$branch" || true');
        expect(yaml).toContain('echo "publish=true" >> "$GITHUB_OUTPUT"');
        // An already released version (the GitHub Release tag exists) is skipped.
        expect(yaml).toContain('tag="v$version"');
        expect(yaml).toContain('git rev-parse -q --verify "refs/tags/$tag"');
        // The empty-PR check runs before the "already open" early exit.
        expect(yaml.indexOf('git diff --cached --quiet')).toBeLessThan(
            yaml.indexOf('Release PR already open')
        );
        expect(yaml).toContain('needs: create-release-pr');
        expect(yaml).toContain("needs.create-release-pr.outputs.publish == 'true'");
        expect(yaml).toContain("!cancelled() && needs.create-release-pr.result != 'failure'");

        // Without the GitHub preset the npm registry decides "already released".
        const npmOnly = renderWorkflow('release', {
            tokens: DEFAULT_WORKFLOW_TOKENS,
            config: { publish: { npm: true } },
        })!;
        expect(npmOnly).toContain('Every npm package is already published; nothing to publish.');
        expect(npmOnly).not.toContain('refs/tags/$tag');
    });

    it('supports GitHub auto-generated notes and tag/title templates in preset releases', () => {
        const yaml = renderWorkflow('release', {
            tokens: DEFAULT_WORKFLOW_TOKENS,
            config: {
                publish: {
                    npm: false,
                    githubRelease: {
                        generateNotes: true,
                        tag: 'pkg@{version}',
                        title: 'Package {version}',
                        environment: 'release',
                    },
                },
            },
        })!;
        expect(yaml).toContain('tag="pkg@$version"');
        expect(yaml).toContain('title="Package $version"');
        expect(yaml).toContain('--generate-notes');
        expect(yaml).not.toContain('--notes-file RELEASE_NOTES.md');
        expect(yaml).not.toContain('Publish to npm');
        expect(yaml).not.toContain('id-token: write');
    });

    it('applies ci.issues rules for labels, ignored labels and title templates', () => {
        const yaml = renderWorkflow('issues', {
            tokens: {},
            config: {
                rules: {
                    labels: { '*bug*': '[bug]', docs: '[docs]' },
                    ignoreLabels: ['skip', 'wontfix'],
                    title: '[{prefix}] {title}',
                },
            },
        })!;
        expect(yaml).toContain('shopt -s nocasematch');
        expect(yaml).toContain("ignore_patterns=('skip' 'wontfix')");
        expect(yaml).toContain("label_patterns=('*bug*' 'docs')");
        expect(yaml).toContain("label_prefixes=('[bug]' '[docs]')");
        expect(yaml).toContain('new_title="[${prefix}] ${stripped}"');
        expect(yaml).toContain('sed -E');
        expect(yaml).not.toContain('prefix="[bug]"; [ "$type" = "feat" ]');
    });

    it('exposes per-workflow commitlint toggles and secret name tokens', () => {
        const off = renderWorkflow('ci', {
            tokens: DEFAULT_WORKFLOW_TOKENS,
            config: { commitlint: false },
        })!;
        expect(off).not.toContain('Commitlint (Conventional Commits)');
        const on = renderWorkflow('ci', {
            tokens: DEFAULT_WORKFLOW_TOKENS,
            config: { commitlint: true },
        })!;
        expect(on).toContain('Commitlint (Conventional Commits)');
        const custom = renderWorkflow('ci', {
            tokens: {},
            config: { tokens: { githubTokenSecret: 'ALT_TOKEN' } },
        })!;
        expect(custom).toMatch(/token:\s*"?\$\{\{ secrets\.ALT_TOKEN \}\}"?/);
        expect(custom).not.toContain('secrets.GITHUB_TOKEN');
    });

    it('injects setup-vp into a custom workflow setup for Vite+ projects', () => {
        const yaml = renderCustomWorkflow('deploy', {
            tokens: { vitePlus: true },
            config: {
                setup: true,
                triggers: { workflow_dispatch: {} },
                jobs: {
                    deploy: { 'runs-on': 'ubuntu-latest', steps: [{ run: 'yarn deploy' }] },
                },
            },
        })!;
        expect(yaml).toContain('uses: voidzero-dev/setup-vp@v1.22.0');
        expect(yaml).not.toContain('corepack');
    });

    it('renderWorkflows omits disabled workflows', () => {
        const files = renderWorkflows({}, { issues: false, ci: { pushBranches: ['main'] } });
        expect(files['ci.yml']).toBeDefined();
        expect(files['issues.yml']).toBeUndefined();
    });

    it('writes a raw string workflow verbatim (no default merge)', () => {
        const raw =
            'name: Custom CI\non: [push]\njobs:\n  ci:\n    runs-on: ubuntu-latest\n    steps: []\n';
        const files = renderWorkflows({}, { ci: raw, issues: false, sync: true });
        expect(files['ci.yml']).toBe(raw);
        expect(files['issues.yml']).toBeUndefined();
        // A non-string setting still renders from the default.
        expect(files['sync.yml']).toContain('name: Toolchain sync');
    });

    it('treats an empty raw string as disabled', () => {
        expect(renderWorkflows({}, { ci: '' })['ci.yml']).toBeUndefined();
    });

    it('only renders the workflows that are opted in', () => {
        expect(renderWorkflows({}, {})).toEqual({});
        expect(Object.keys(renderWorkflows({}, { ci: true }))).toEqual(['ci.yml']);
    });

    it('builds a custom workflow from its settings', () => {
        const yaml = renderCustomWorkflow('deploy', {
            tokens: {},
            config: {
                triggers: { workflow_dispatch: {} },
                extra: { name: 'Deploy' },
                jobs: {
                    deploy: { 'runs-on': 'ubuntu-latest', steps: [{ run: 'echo deploy' }] },
                },
            },
        });
        expect(yaml).toContain('name: Deploy');
        expect(yaml).toContain('workflow_dispatch:');
        expect(yaml).toContain('deploy:');
        expect(yaml).toContain('echo deploy');
    });

    it('injects setup into a custom workflow when asked', () => {
        const yaml = renderCustomWorkflow('deploy', {
            tokens: {},
            config: {
                setup: true,
                triggers: { workflow_dispatch: {} },
                jobs: {
                    deploy: { 'runs-on': 'ubuntu-latest', steps: [{ run: 'yarn deploy' }] },
                },
            },
        });
        expect(yaml).toContain('uses: actions/checkout@v7');
        expect(yaml).toContain('uses: actions/setup-node@v7');
        expect(yaml).toContain('corepack prepare yarn@4.17.1 --activate');
        expect(yaml).toContain('yarn install --immutable');
        expect(yaml).toContain('yarn deploy');
    });

    it('does not duplicate setup a custom workflow already has', () => {
        const yaml = renderCustomWorkflow('deploy', {
            tokens: {},
            config: {
                setup: true,
                triggers: { workflow_dispatch: {} },
                jobs: {
                    deploy: {
                        'runs-on': 'ubuntu-latest',
                        steps: [
                            { uses: 'actions/checkout@v4' },
                            { uses: 'actions/setup-node@v4', with: { 'node-version': '22' } },
                            { run: 'corepack enable\nyarn install --immutable' },
                            { run: 'yarn deploy' },
                        ],
                    },
                },
            },
        })!;
        expect((yaml.match(/actions\/checkout/g) ?? []).length).toBe(1);
        expect((yaml.match(/actions\/setup-node/g) ?? []).length).toBe(1);
        expect((yaml.match(/corepack enable/g) ?? []).length).toBe(1);
    });

    it('resolves workflow file paths with filename/dir overrides', () => {
        expect(workflowFilePath('ci', true, 'ci.yml')).toBe(`${DEFAULT_WORKFLOW_DIR}/ci.yml`);
        expect(
            workflowFilePath('ci', { filename: 'checks.yaml', dir: '.github/custom' }, 'ci.yml')
        ).toBe('.github/custom/checks.yaml');
        expect(workflowFilePath('my-workflow', undefined)).toBe(
            `${DEFAULT_WORKFLOW_DIR}/my-workflow.yml`
        );
    });

    it('rejects unsafe workflow paths', () => {
        expect(() => workflowFilePath('ci', { filename: '../ci.yml' })).toThrow(
            'invalid workflow filename'
        );
        expect(() => workflowFilePath('ci', { dir: '../outside' })).toThrow(
            'invalid workflow directory'
        );
    });

    it('renders custom workflows and filename/dir overrides in renderWorkflows', () => {
        const files = renderWorkflows(
            {},
            { ci: { filename: 'checks.yaml', dir: '.github/custom' } },
            {
                custom: {
                    deploy: {
                        triggers: { workflow_dispatch: {} },
                        jobs: {
                            deploy: {
                                'runs-on': 'ubuntu-latest',
                                steps: [{ run: 'echo deploy' }],
                            },
                        },
                    },
                },
            }
        );
        expect(Object.keys(files).sort()).toEqual(['checks.yaml', 'deploy.yml']);
        expect(files['deploy.yml']).toContain('echo deploy');
    });

    it('renders complete vendor workflows at their conventional paths', () => {
        const files = renderWorkflows(
            {},
            {
                ci: {
                    provider: 'gitlab',
                    workflow: {
                        stages: ['test'],
                        test: { stage: 'test', script: ['yarn test'] },
                    },
                },
                release: {
                    provider: 'azure',
                    workflow: {
                        trigger: ['main'],
                        pool: { vmImage: 'ubuntu-latest' },
                        steps: [{ script: 'yarn build' }],
                    },
                },
            }
        );
        expect(files['.gitlab-ci.yml']).toContain('yarn test');
        expect(files['azure-pipelines.yml']).toContain('vmImage: ubuntu-latest');
        expect(files['azure-pipelines.yml']).toContain('yarn build');
    });

    it('renders a complete GitHub workflow as-is', () => {
        const files = renderWorkflows(
            {},
            {
                ci: {
                    provider: 'github',
                    workflow: {
                        name: 'CI',
                        on: ['push'],
                        jobs: {
                            ci: {
                                'runs-on': 'ubuntu-latest',
                                steps: [{ run: 'echo ok' }],
                            },
                        },
                    },
                },
            }
        );
        expect(files['ci.yml']).toContain('name: CI');
        expect(files['ci.yml']).toContain('echo ok');
    });

    it('injects the GitHub setup into a vendor workflow when asked', () => {
        const files = renderWorkflows(
            {},
            {
                ci: {
                    provider: 'github',
                    setup: true,
                    workflow: {
                        name: 'CI',
                        on: ['push'],
                        jobs: {
                            ci: {
                                'runs-on': 'ubuntu-latest',
                                steps: [{ run: 'echo ok' }],
                            },
                        },
                    },
                },
            }
        );
        expect(files['ci.yml']).toContain('uses: actions/checkout@v7');
        expect(files['ci.yml']).toContain('corepack prepare yarn@4.17.1 --activate');
    });

    it('injects the GitLab setup into a vendor pipeline when asked', () => {
        const files = renderWorkflows(
            {},
            {
                ci: {
                    provider: 'gitlab',
                    setup: true,
                    workflow: {
                        stages: ['test'],
                        test: { stage: 'test', script: ['yarn test'] },
                    },
                },
            }
        );
        expect(files['.gitlab-ci.yml']).toContain('image: node:22');
        expect(files['.gitlab-ci.yml']).toContain('before_script:');
        expect(files['.gitlab-ci.yml']).toContain('corepack prepare yarn@4.17.1 --activate');
        expect(files['.gitlab-ci.yml']).toContain('yarn install --immutable');
    });

    it('injects the setup-vp GitLab template for Vite+ projects', () => {
        const files = renderWorkflows(
            { vitePlus: true },
            {
                ci: {
                    provider: 'gitlab',
                    setup: true,
                    workflow: {
                        stages: ['test'],
                        test: { stage: 'test', script: ['yarn test'] },
                    },
                },
            }
        );
        const yml = files['.gitlab-ci.yml']!;
        expect(yml).toContain(
            'remote: https://raw.githubusercontent.com/voidzero-dev/setup-vp/v1.22.0/gitlab/setup-vp.yml'
        );
        expect(yml).toContain('setup-ref: v1.22.0');
        expect(yml).toContain('image: node:22');
        expect(yml).toContain('extends: .setup-vp');
        expect(yml).not.toContain('corepack');
        expect(yml).not.toContain('before_script');
    });

    it('injects the setup-vp Azure template for Vite+ projects', () => {
        const files = renderWorkflows(
            { vitePlus: true },
            {
                ci: {
                    provider: 'azure',
                    setup: true,
                    workflow: {
                        trigger: ['main'],
                        pool: { vmImage: 'ubuntu-latest' },
                        steps: [{ script: 'yarn build' }],
                    },
                },
            }
        );
        const yml = files['azure-pipelines.yml']!;
        expect(yml).toContain('repository: setupVp');
        expect(yml).toContain('ref: refs/tags/v1.22.0');
        expect(yml).toContain('template: azure/setup-vp.yml@setupVp');
        expect(yml).toContain('setupRef: v1.22.0');
        expect(yml).toContain('nodeVersion: 22.x');
        expect(yml).toContain('runInstall: true');
        expect(yml).toContain('- checkout: self');
        expect(yml).not.toContain('UseNode@1');
        expect(yml).not.toContain('corepack');
    });

    it('injects setup-vp into Azure job arrays', () => {
        const files = renderWorkflows(
            { vitePlus: true },
            {
                ci: {
                    provider: 'azure',
                    setup: true,
                    workflow: {
                        jobs: [{ job: 'test', steps: [{ script: 'yarn test' }] }],
                    },
                },
            }
        );
        const yml = files['azure-pipelines.yml']!;
        expect(yml).toContain('jobs:');
        expect(yml).toContain('- checkout: self');
        expect(yml).toContain('template: azure/setup-vp.yml@setupVp');
        expect(yml).toContain('script: yarn test');
    });

    it('does not duplicate an existing Azure checkout or setup-vp step', () => {
        const files = renderWorkflows(
            { vitePlus: true },
            {
                ci: {
                    provider: 'azure',
                    setup: true,
                    workflow: {
                        steps: [
                            { checkout: 'self' },
                            { template: 'azure/setup-vp.yml@setupVp', parameters: {} },
                            { script: 'yarn build' },
                        ],
                    },
                },
            }
        );
        const yml = files['azure-pipelines.yml']!;
        expect((yml.match(/checkout: self/g) ?? []).length).toBe(1);
        expect((yml.match(/setup-vp\.yml@setupVp/g) ?? []).length).toBe(1);
    });

    it('injects the Azure setup into a vendor pipeline when asked', () => {
        const files = renderWorkflows(
            {},
            {
                ci: {
                    provider: 'azure',
                    setup: true,
                    workflow: {
                        trigger: ['main'],
                        pool: { vmImage: 'ubuntu-latest' },
                        steps: [{ script: 'yarn build' }],
                    },
                },
            }
        );
        expect(files['azure-pipelines.yml']).toContain('task: UseNode@1');
        expect(files['azure-pipelines.yml']).toContain('corepack prepare yarn@4.17.1 --activate');
        expect(files['azure-pipelines.yml']).toContain('yarn build');
    });

    it('does not duplicate existing Azure Node/install steps', () => {
        const files = renderWorkflows(
            {},
            {
                ci: {
                    provider: 'azure',
                    setup: true,
                    workflow: {
                        jobs: [
                            {
                                job: 'build',
                                steps: [
                                    { task: 'UseNode@1', inputs: { version: '20' } },
                                    { script: 'yarn install --immutable' },
                                    { script: 'yarn build' },
                                ],
                            },
                        ],
                    },
                },
            }
        );
        const yml = files['azure-pipelines.yml']!;
        expect((yml.match(/task: UseNode@1/g) ?? []).length).toBe(1);
        expect((yml.match(/yarn install --immutable/g) ?? []).length).toBe(1);
        expect(yml).toContain('version: "20"');
    });

    it('keeps vendor workflows as-is without setup', () => {
        const files = renderWorkflows(
            {},
            {
                ci: {
                    provider: 'gitlab',
                    workflow: {
                        stages: ['test'],
                        test: { stage: 'test', script: ['yarn test'] },
                    },
                },
            }
        );
        expect(files['.gitlab-ci.yml']).not.toContain('before_script');
        expect(files['.gitlab-ci.yml']).not.toContain('image:');
    });

    it('uses the configured package manager for vendor setup', () => {
        const files = renderWorkflows(
            { packageManager: 'pnpm', packageManagerVersion: '10.11.1' },
            {
                ci: {
                    provider: 'gitlab',
                    setup: true,
                    workflow: { test: { script: ['pnpm test'] } },
                },
            }
        );
        expect(files['.gitlab-ci.yml']).toContain('corepack prepare pnpm@10.11.1 --activate');
        expect(files['.gitlab-ci.yml']).toContain('pnpm install --frozen-lockfile');
    });

    it('resolves vendor workflow paths and filename/dir overrides', () => {
        expect(workflowFilePath('ci', { provider: 'gitlab', workflow: {} })).toBe('.gitlab-ci.yml');
        expect(workflowFilePath('ci', { provider: 'azure', workflow: { steps: [] } })).toBe(
            'azure-pipelines.yml'
        );
        expect(
            workflowFilePath('ci', {
                provider: 'gitlab',
                workflow: {},
                filename: 'pipeline.yml',
                dir: 'ci',
            })
        ).toBe('ci/pipeline.yml');
    });

    it('rejects a custom workflow without triggers or jobs', () => {
        expect(() => renderCustomWorkflow('deploy', { tokens: {}, config: {} })).toThrow(
            'must define at least one trigger and one job'
        );
    });
});

describe('workflow command fixes', () => {
    it('uses the package-manager runner for commitlint and quotes the config path', () => {
        const files = renderWorkflows(
            { packageManager: 'npm', commitlintConfig: 'my config.mjs' },
            { ci: true }
        );
        expect(files['ci.yml']).toContain('npx commitlint');
        expect(files['ci.yml']).toContain('--config "my config.mjs"');
    });

    it('stages newly created workspace changelogs', () => {
        const files = renderWorkflows({ packageManager: 'yarn' }, { changelog: true });
        expect(files['changelog.yml']).toContain('git add -- "*package.json" "*CHANGELOG.md"');
        expect(files['changelog.yml']).toContain(
            'if [ -f .dbx/toolchain/manifest.json ]; then git add -- .dbx/toolchain/manifest.json; fi'
        );
        expect(files['changelog.yml']).toContain(
            "find . -name node_modules -prune -o -name .git -prune -o -path '*/.dbx/toolchain/manifest.json' -not -path './.dbx/toolchain/manifest.json' -exec git add -- {} +"
        );
        expect(files['changelog.yml']).not.toContain(
            'git add -- .dbx/toolchain/manifest.json "**/.dbx/toolchain/manifest.json"'
        );
        expect(files['changelog.yml']).toContain(
            'if compgen -G "CHANGELOG.*.md" >/dev/null; then git add -A -- CHANGELOG.*.md; fi'
        );
        expect(files['changelog.yml']).not.toContain('git add -u');
        expect(files['changelog.yml']).not.toContain('.changeset');
    });

    it('stages consumed .changeset files for the changesets provider', () => {
        const files = renderWorkflows(
            { packageManager: 'yarn', changesets: true },
            { changelog: true }
        );
        expect(files['changelog.yml']).toContain(
            'if [ -d .changeset ]; then git add -A -- .changeset; fi'
        );
    });

    it('names the changelog workflow after the resolved branch', () => {
        const single = renderWorkflow('changelog', {
            tokens: { mainBranch: 'main', devBranch: 'main' },
        })!;
        expect(single).toContain('name: Changelog\n');
        expect(single).toContain('group: changelog-main');
        expect(single).not.toContain('Changelog (main)');

        const split = renderWorkflow('changelog', {
            tokens: { mainBranch: 'main', devBranch: 'dev' },
        })!;
        expect(split).toContain('name: Changelog (dev)');
        expect(split).toContain('group: changelog-dev');
    });
});
