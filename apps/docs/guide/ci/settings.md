# Workflow settings

A workflow can be a boolean, a raw YAML string, a complete vendor workflow
(`{ provider, workflow }`), or a `WorkflowOptions` object. The object is merged
over the generated GitHub default, so you only describe what changes. These
options apply to every GitHub workflow (`ci`, `changelog`, `release`, `issues`,
`sync`).

```ts [dbx.config.ts]
toolchain: {
    ci: {
        ci: {
            enabled: true,
            pushBranches: ['main', 'next'],
            pullRequestBranches: ['main', 'release/**'],
            triggers: { schedule: [{ cron: '0 6 * * *' }] },
            tokens: { nodeVersion: '24' },
            extra: { permissions: { contents: 'read' } },
            steps: {
                after: [{ name: 'Lint', run: 'yarn lint' }],
            },
            jobs: {
                smoke: {
                    'runs-on': 'ubuntu-latest',
                    steps: [{ run: 'echo ok' }],
                },
            },
        },
    },
}
```

| Option                | What it does                                                                                                                                   |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `enabled`             | Enable/disable this workflow (default: enabled when present).                                                                                  |
| `provider`            | Vendor for a complete `workflow` object (default `github`).                                                                                    |
| `pushBranches`        | Replace `on.push.branches`.                                                                                                                    |
| `pullRequestBranches` | Replace `on.pull_request.branches`.                                                                                                            |
| `triggers`            | Merge extra `on.*` triggers.                                                                                                                   |
| `extra`               | Merge extra top-level keys (`permissions`, `concurrency`, `env`, ...).                                                                         |
| `steps`               | Inject steps before, right after checkout or after a job's generated steps (one group or per-job).                                             |
| `jobs`                | Merge extra complete jobs (replaces a built-in job with the same id).                                                                          |
| `jobOverrides`        | Patch existing built-in jobs by id (`runs-on`, timeout, env, permissions, strategy, ...); `steps` replaces steps.                              |
| `build` / `commands`  | CI-only: swap or disable the built-in build, sync, commitlint and install commands. See [CI checks](/guide/ci/ci#build-and-command-overrides). |
| `tokens`              | Override workflow tokens (`nodeVersion`, `packageManager`, `yarnVersion`, ...).                                                                |
| `commitlint`          | Include/exclude the commitlint check in the `ci` workflow (defaults to `ci.changelog.commitlint`).                                             |
| `filename`            | Override the generated file name (default `ci.yml`, `release.yml`, ...).                                                                       |
| `dir`                 | Override the output directory (default `.github/workflows`).                                                                                   |

## Shared tokens and job overrides

`ci.tokens` applies token overrides to **every** generated workflow, so shared
settings live in one place instead of being repeated per workflow. Per-workflow
`tokens` win over `ci.tokens`, which wins over project defaults:

```ts [dbx.config.ts]
toolchain: {
    ci: {
        tokens: {
            nodeVersion: '24',
            checkoutVersion: 'v7',
            githubTokenSecret: 'MY_PAT',
            adminTokenSecret: 'MY_ADMIN_TOKEN',
        },
        jobOverrides: {
            ci: {
                'runs-on': 'self-hosted',
                'timeout-minutes': 20,
                env: { FORCE_COLOR: '1' },
            },
        },
        ci: { tokens: { nodeVersion: '20' } }, // per-workflow override wins
        release: {
            jobOverrides: {
                'create-release-pr': { permissions: { contents: 'write', 'pull-requests': 'write' } },
            },
        },
    },
}
```

`ci.jobOverrides` patches matching jobs in every workflow that defines that job
id; a workflow's own `jobOverrides` win. Unlike `jobs` (which adds or replaces a
complete job), `jobOverrides` keeps the generated steps and only changes the
fields you list. Nested objects such as `env` and `permissions` are merged; a
`steps` override replaces the job's steps.

Shared tokens apply to built-in, custom and `provider` vendor workflows:

- In the example, `ci.yml` gets Node 20 while every other workflow gets Node 24,
  and the `ci` job runs on `self-hosted` with a 20-minute timeout.
- Secret name tokens change the generated `secrets.*` references:
  `githubTokenSecret` (default `GITHUB_TOKEN`) is used for checkout, push and
  release tokens, while `adminTokenSecret` (default `DBX_GITHUB_TOKEN`) is used by
  the Dependabot security workflow. Keep both names valid GitHub secret names
  (letters, digits, underscores).

## Steps

`steps` accepts one group or an array of groups. A group targets a job id
(default: the first/primary job) and can add steps in three places:

- `before`: at the very start of the job, ahead of checkout. These steps cannot
  see the repository files.
- `afterCheckout`: right after the job's first `actions/checkout` step, before
  the generated setup and install steps. Use it for steps that need the files,
  such as fetching extra refs or preparing generated inputs. In a job without
  a checkout step, these steps start the job (after `before`).
- `after`: at the end of the job.

```ts
steps: [
    { job: 'ci', before: [{ name: 'Free disk space', run: 'sudo rm -rf /opt/ghc' }] },
    { job: 'ci', afterCheckout: [{ name: 'Fetch tags', run: 'git fetch --tags' }] },
    { job: 'ci', after: [{ name: 'Smoke', run: 'yarn smoke' }] },
];
```

## Tokens

The default workflow templates use <code v-pre>{{ token }}</code> replacements. `tokens` merges
over the project-wide values, so one workflow can use a different Node version or
package manager without changing `project`. Overriding `packageManager` switches
to that manager's default version unless you also set `packageManagerVersion`
(or the legacy `yarnVersion` alias).

`tokens.releasePrerelease` is seeded from `ci.release.prerelease` (default
`auto`) for release jobs. Custom release steps can use
<code v-pre>{{ releasePrerelease }}</code> to decide whether to pass
`gh release create --prerelease`; see [Releases](/guide/ci/releases#github-prereleases).

GitHub action versions are tokens as well: `checkoutVersion` (`actions/checkout`,
default `v7`), `setupNodeVersion` (`actions/setup-node`, default `v7`) and
`setupBunVersion` (`oven-sh/setup-bun`, default `v2`). Set them once in
`ci.tokens` to apply a Dependabot action bump to every workflow without waiting
for a dbx release:

```ts [dbx.config.ts]
toolchain: {
    ci: {
        tokens: { checkoutVersion: 'v7' },
        ci: true,
        sync: true,
        release: true,
    },
}
```

The per-workflow form (`ci: { tokens: { checkoutVersion: 'v8' } }`) still works
when one workflow must differ.

## Commitlint in the CI workflow

The commitlint check in `ci.yml` follows `ci.changelog.commitlint` (enabled by
default when the changelog pipeline exists). Override it for the CI workflow
alone with `ci.ci.commitlint`:

```ts [dbx.config.ts]
toolchain: {
    ci: {
        // Run commitlint in CI without the changelog/release pipeline.
        ci: { commitlint: true },
        // ...or keep the changelog pipeline but skip the CI commitlint check.
        // ci: { commitlint: false },
    },
}
```

Setting `ci.ci.commitlint: true` also generates `commitlint.config.mjs` and the
local `commit-msg` hook (using `ci.changelog.commitlint` options when present),
so the CI workflow has a config to run against.

## Vite+ projects

For a Vite/Vite+ project the generated workflows install `vp` with the
[`voidzero-dev/setup-vp`](https://viteplus.dev/guide/ci) integration instead of
the Node/Corepack/package-manager install steps. The GitHub Action also sets up
the project's Node.js version and the package manager, and runs `vp install`.

A project is detected as Vite/Vite+ when any of these is true:

- its `package.json` declares `vite-plus` (checked up to the repository root, so
  a hoisted workspace dependency counts);
- it has a `vite.config.*` at the project root;
- the toolchain's `vite` section is enabled (the dbx-managed Vite+ mode).

Override the detection per workflow with `tokens.vitePlus` (`true` forces the
setup-vp path, `false` keeps the Node/Corepack path). `tokens.setupVpVersion`
pins a different exact `setup-vp` release or commit SHA; the action has no moving
tag, so always pin an exact version.

```ts [dbx.config.ts]
toolchain: {
    ci: {
        ci: { tokens: { setupVpVersion: 'v1.30.0' } },
        sync: { tokens: { vitePlus: false } },
    },
}
```

The other vendors use their own `setup-vp` integration when `setup: true` is set
on a complete pipeline:

- **GitLab** adds the reusable remote template to `include` (`setup-ref` pinned
  to the same version) and adds `extends: .setup-vp` to every job. The template
  does not install Node.js, so the pipeline still gets a `node:<nodeVersion>`
  image.
- **Azure** adds the `setupVp` repository resource (`ref` pinned to the version)
  and the `azure/setup-vp.yml@setupVp` template step with
  `setupRef`/`nodeVersion`/`cache`/`runInstall`. A job that already defines a
  checkout or the template step is left alone.

```yaml [.gitlab-ci.yml]
include:
    - remote: https://raw.githubusercontent.com/voidzero-dev/setup-vp/v1.22.0/gitlab/setup-vp.yml
      inputs:
          setup-ref: v1.22.0
image: node:22
test:
    extends: .setup-vp
    stage: test
    script: [yarn test]
```

Set `tokens.vitePlus: false` on a vendor workflow to keep its Node/Corepack
setup instead.

## Raw YAML

A string is used as the workflow file's exact content. It is not merged, not
token-replaced and gets no generated header; an empty string disables it.

## Vendor workflows

Set `provider` (`github`, `gitlab` or `azure`) with a complete `workflow` object
to write another CI vendor's pipeline instead of the generated GitHub default.
The object is written as-is (with the toolchain's <code v-pre>{{ token }}</code> replacements
applied), so it must be a complete pipeline:

```ts [dbx.config.ts]
toolchain: {
    ci: {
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
    },
}
```

The default paths are `.gitlab-ci.yml` and `azure-pipelines.yml` (GitHub keeps
`.github/workflows/<id>.yml`); `filename` and `dir` override them. A complete
vendor workflow defines its own triggers, so the `ci.changelog.branches` defaults
do not rewrite them. `dbx workflow` runs each workflow with its vendor CLI
(`glab ci run`, `az pipelines run --name <pipeline>`, or `gh workflow run`).

Set `setup: true` to inject the provider-specific setup before the pipeline's own
steps: GitHub gets the checkout/Node/Corepack/install steps, GitLab gets a
`node:<version>` image plus a `before_script`, and Azure gets `UseNode@1` plus an
install script. It defaults to `false`, so the workflow is written as-is.

If a hand-written `.gitlab-ci.yml` / `azure-pipelines.yml` already exists, sync
leaves it untouched and records a workflow conflict, exactly like a GitHub
workflow. Set `ci.<id>: { enabled: false }` to opt out explicitly.

## Custom workflows

Add any number of extra workflows with `toolchain.ci.custom`, keyed by workflow
id. A custom workflow is enabled by **presence** (there is no boolean form): a
string is written verbatim, a complete vendor workflow (`{ provider, workflow }`)
is written as-is, or an object is merged over an empty GitHub workflow — build it
with `triggers`, `extra` and `jobs` (plus `filename` / `dir`):

```ts [dbx.config.ts]
toolchain: {
    ci: {
        custom: {
            deploy: {
                triggers: { workflow_dispatch: {}, push: { branches: ['main'] } },
                filename: 'deploy.yml', // default: deploy.yml
                dir: '.github/workflows', // default
                jobs: {
                    deploy: {
                        'runs-on': 'ubuntu-latest',
                        steps: [
                            { uses: 'actions/checkout@v4' },
                            { run: 'yarn deploy' },
                        ],
                    },
                },
            },
        },
    },
}
```

This writes `.github/workflows/deploy.yml` and manages it like any built-in
workflow (the generated header is prepended, and `dbx sync --check` tracks it).
Set `setup: true` to inject the shared checkout/Node/Corepack/install steps into
each job; steps the job already defines are not duplicated.

## Existing workflows

If a generated workflow path already contains a hand-written workflow that dbx has
never managed (no manifest entry and no generated header), `dbx sync` leaves it
untouched, warns, and records the conflict in `.dbx/toolchain/manifest.json`.
Set `ci.<id>: { enabled: false }` (or, for a custom workflow,
`ci.custom.<id>: { enabled: false }`) to make the opt-out explicit. The file is
also never deleted when the workflow is later disabled, because dbx did not
create it. Use `dbx workflow --list` (or `--list --json`) to see the enabled
workflows and their exact paths; `dbx workflow <id|file>` honours `filename` and
`dir` overrides.
