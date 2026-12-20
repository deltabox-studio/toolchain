# CI checks

The `ci.ci` workflow (`ci.yml`) is the repository's main check. It runs on
pushes to `ci.changelog.branches.main` and on pull requests to the generated
branch globs, and its default job:

1. checks out the repo, then sets up the toolchain: a Vite/Vite+ project uses
   [`voidzero-dev/setup-vp`](https://viteplus.dev/guide/ci) (which installs
   Vite+, Node.js and the package manager, then runs `vp install`), while any
   other project sets up Node and Corepack and installs dependencies;
2. runs commitlint over the pushed range — **removed when commitlint is
   disabled** with `ci.changelog.commitlint: false`;
3. runs `dbx sync --check` so generated files cannot drift;
4. runs the package manager's `build`.

```ts [dbx.config.ts]
toolchain: {
    ci: {
        ci: {
            pullRequestBranches: ['main', 'dev', 'release/**', 'dependabot/**'],
            steps: {
                after: [
                    { name: 'Format + lint', run: 'yarn check:fix' },
                    { name: 'Test', run: 'yarn test' },
                ],
            },
        },
    },
}
```

Use [Workflow settings](/guide/ci/settings) for the shared options, including
how a project is detected as Vite+ and how to force or disable that setup. The
workflow is opt-in: `ci: { ci: true }` writes it; omitting `ci.ci` (or setting it
to `false`) leaves the file unmanaged. Set `provider` (`gitlab`/`azure`) with a
complete `workflow` object to write that vendor's pipeline instead.

## Build and command overrides

The default commands use the `packageManager` token (so `project.packageManager`
or `ci.tokens.packageManager` changes them), but you can swap or disable the
generated commands directly on `ci.ci` without rewriting the job:

```ts [dbx.config.ts]
toolchain: {
    ci: {
        ci: {
            build: 'yarn workspace app build:ci', // shorthand for commands.build
            commands: {
                build: 'node scripts/build.mjs', // wins over `build` if both are set
                sync: 'yarn dbx sync --check', // default: `dbx sync --check --recursive`
                commitlint: 'yarn commitlint --from "$base" --to "$head" --config commitlint.config.mjs',
                install: 'yarn install --immutable --mode=skip-build',
            },
        },
    },
}
```

| Option                | Default                                   | What it does                                                            |
| --------------------- | ----------------------------------------- | ----------------------------------------------------------------------- |
| `build`               | `<packageManager> build`                  | Override the Build command, or set `false` to omit the Build step.      |
| `commands.build`      | `<packageManager> build`                  | Same as `build`; takes precedence if both are set.                      |
| `commands.sync`       | `dbx sync --check --recursive`            | Override the sync-check command, or set `false` to omit the step.       |
| `commands.commitlint` | generated Conventional-Commits run script | Replace the commitlint run script, or set `false` to omit the step.     |
| `commands.install`    | package-manager install command           | Replace the dependency-install command, or set `false` to skip install. |

A string replaces the generated `run` command (the step keeps its name; for
commitlint the generated `if` condition is kept). `false` omits that step
entirely. The existing `ci.ci.commitlint` boolean still enables/disables the
commitlint check and generated config, and `jobOverrides` remains available for
non-command job fields (`runs-on`, `timeout-minutes`, env, permissions, ...).
For Vite+ projects, overriding or disabling `install` sets `run-install: false`
on `setup-vp` and adds your custom install step when a string is provided.
