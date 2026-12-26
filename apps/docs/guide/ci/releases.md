# Releases

The generated `ci.release` workflow (`release.yml`) opens a release PR whose body
is the **aggregated changelog**: every entry from the last released version up to
the latest one, not just the newest entry. So a release that skips versions
(eg. `v1.7.0` → `v1.7.8`) still documents `1.7.1`–`1.7.8` in one place.

The body is produced by `dbx changelog --release-body <version>`, which only
considers versions that actually appear in `CHANGELOG.md` (so unrelated
CI/calendar tags are ignored). For a first release, when there is no prior
version, it falls back to the newest changelog entry instead of the whole file.
See [Release bodies](/guide/changelog/release) for the extraction and grouping
options.

```ts [dbx.config.ts]
toolchain: {
    ci: {
        release: { pushBranches: ['main'] },
    },
}
```

The workflow is opt-in. Use [Workflow settings](/guide/ci/settings) to override
the job's extra steps/jobs or supply a fully hand-authored workflow. It can also
be a complete GitLab/Azure pipeline via `{ provider, workflow }`.

## Release PR options

Customize the release PR opened by the default `create-release-pr` job with
`ci.release.pr`:

```ts [dbx.config.ts]
toolchain: {
    ci: {
        release: {
            pr: {
                labels: ['release'],
                reviewers: ['octocat'],
                assignees: ['hubot'],
                draft: true,
                base: 'main',
                branchPrefix: 'release/v',
                title: 'Release {version}',
            },
        },
    },
}
```

| Option         | Default              | What it does                                              |
| -------------- | -------------------- | --------------------------------------------------------- |
| `labels`       | none                 | Labels added to the release PR (`--label`).               |
| `reviewers`    | none                 | Reviewers requested (`--reviewer`).                       |
| `assignees`    | none                 | Assignees added (`--assignee`).                           |
| `draft`        | `false`              | Open the PR as a draft (`--draft`).                       |
| `base`         | main branch          | Base branch of the PR.                                    |
| `branchPrefix` | `release/`           | Prefix for the release branch name (`release/<version>`). |
| `title`        | `release: {version}` | PR title; `{version}` is replaced with the version.       |

### Already-versioned merges

With a separate dev branch, the [changelog workflow](/guide/ci/) bumps the
version on dev (`chore: version packages ...`), so a dev → main merge reaches
`main` already versioned. A squash or merge-commit merge also loses that
subject: the pushed commit is just the PR title (eg.
`chore: merge dev into main (#15)`). When `create-release-pr` finds nothing to
commit, it:

- opens no release PR (it would have no commits);
- deletes a leftover `release/<version>` branch that `main` already contains;
- sets its `publish` output, so the `publish` job below releases the version,
  unless it was already released (the GitHub Release tag exists, or with only
  the npm preset, every selected package's `name@version` is on npm).

## Publishing presets

The default release job only opens the release PR. Opt into common publishing
tasks with `ci.release.publish`; dbx then appends a `publish` job to
`release.yml` that runs on version-bump pushes to `main` (`chore: version
packages ...` / `release: ...` commits), on a merge that arrives already
versioned (see [Already-versioned merges](#already-versioned-merges)) and on
`workflow_dispatch`. It `needs: create-release-pr`, so a custom
`ci.release.jobs['create-release-pr']` that should trigger publishing sets a
`publish: 'true'` job output:

```ts [dbx.config.ts]
toolchain: {
    ci: {
        release: {
            prerelease: 'auto',
            publish: {
                npm: {
                    access: 'public',
                    provenance: true,
                    workspaces: true, // also publish the non-private workspaces
                    environment: 'release',
                },
                githubRelease: {
                    draft: false,
                    assets: ['dist/app.tgz', 'dist/extension-{version}.vsix'],
                },
                vscode: {
                    packageCommand: 'yarn workspace my-ext run build:vsix --out my-ext.vsix',
                    publishCommand: 'yarn workspace my-ext run publish:vsix --out my-ext.vsix',
                    publishPrereleaseCommand:
                        'yarn workspace my-ext run publish:vsix --out my-ext.vsix --pre-release',
                    asset: 'my-ext.vsix',
                },
            },
        },
    },
}
```

The `publish` job resolves `version` from the root `package.json`, packages the
extension (if configured), then runs the enabled publishing steps:

- **npm** (`true` or an object) - builds, checks every selected package's own
  `name@version` on the registry, then publishes only the unpublished ones. The
  step is skipped only when **every** package is already published, so one
  published package never blocks the others, and rerunning after a partial
  failure publishes what is left. Options:
    - `workspaces` - which packages: by default only the root package; `true`
      adds every non-private workspace (from `package.json` `workspaces` or
      `pnpm-workspace.yaml`), and a list of package names (`*` wildcards, eg.
      `['@org/*']`) picks those. Private packages are always left out.
    - `access` (`public` or `restricted`, default `public`) and `provenance`
      (default `true`, passes `--provenance`).
    - `tag` - the dist-tag; by default each package uses the prerelease
      identifier of its own version (`2.0.0-rc.1` -> `rc`), otherwise `latest`.
    - `command` - overrides the publish command. It runs once when any selected
      package is unpublished, with `$version`, `$tag` and `$DBX_NPM_PENDING`
      (the unpublished package directories, one per line). A command that
      publishes several packages should tolerate versions that are already
      out, eg.
      `yarn workspaces foreach --all --no-private npm publish --tolerate-republish --tag "$tag"`.
    - `tokenSecret` (secret exposed as `NODE_AUTH_TOKEN`, default `NPM_TOKEN`;
      set an empty string for npm trusted publishing without a token) and
      `environment`.

    The root package is published with `npm publish`. A workspace is first
    packed with the package manager (`yarn pack`, `pnpm pack`, `bun pm pack` or
    `npm pack`), so `workspace:` ranges are rewritten, and the tarball is then
    published with `npm publish` (same auth and provenance).

- **githubRelease** (`true` or an object) - creates a GitHub Release, skipping if
  one already exists, and pushes the tag when missing. Options: `draft`,
  `generateNotes` (use GitHub's auto-generated notes instead of
  `dbx changelog --release-body`), `assets` (file paths/globs; `{version}` is
  replaced), `environment`, `title` (default `v{version}`), `tag` (default
  `v{version}`) and `tokenSecret` (default: the configured `githubTokenSecret`,
  ie. `GITHUB_TOKEN`). `ci.release.prerelease` controls `--prerelease`.
- **vscode** (`packageCommand` required) - runs `packageCommand`, optionally runs
  `publishCommand` (or `publishPrereleaseCommand` for prerelease versions), and
  attaches `asset` to the GitHub Release when both are configured. Supports
  `{version}` in `asset` and an optional `environment`.

When npm provenance or the VS Code preset is enabled, the release workflow adds
`id-token: write` to its permissions. The job-level `environment` is taken from
the first configured preset that sets one. Patch the generated `publish` job
with `ci.release.jobOverrides.publish` or replace it entirely with
`ci.release.jobs.publish` when you need a custom pipeline.

```ts [dbx.config.ts]
toolchain: {
    ci: {
        release: {
            jobOverrides: {
                publish: { 'timeout-minutes': 30 },
            },
            publish: { npm: true, githubRelease: true },
        },
    },
}
```

### Publishing a monorepo

Select the packages with `npm.workspaces`. With the default publish command,
dbx publishes each unpublished package itself:

```ts [dbx.config.ts]
toolchain: {
    ci: {
        release: {
            publish: {
                // or `workspaces: true` for every non-private workspace
                npm: { workspaces: ['@org/core', '@org/create-*'] },
            },
        },
    },
}
```

A custom `command` that publishes every package in one go still benefits:
the step runs while any selected package is unpublished, so a rerun after a
partial failure retries the rest. Let the command skip what is already out:

```ts [dbx.config.ts]
toolchain: {
    ci: {
        release: {
            publish: {
                npm: {
                    workspaces: true,
                    command:
                        'yarn workspaces foreach --all --no-private npm publish --access public --provenance --tolerate-republish --tag "$tag"',
                },
            },
        },
    },
}
```

## Grouped release bodies

Set `changelog.release.group: true` to collapse every version since the previous
published release into one body, so a stable release documents the whole
prerelease cycle instead of only the last beta. See
[Release bodies](/guide/changelog/release#grouped-release-bodies) for grouping,
`includePrereleases`, `since`, CLI overrides, the boundary rules and
individual-versioning behavior.

## GitHub prereleases

`ci.release.prerelease` controls whether a release job marks a version with a
prerelease suffix (for example `3.0.0-beta.2`) as a GitHub prerelease:

| Value    | Behavior                                                                                                                                        |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `'auto'` | **Default.** Mark the release when the version contains a `-`; everything from the first `-` is the prerelease identifier (eg. `1.4.2-beta.4`). |
| `true`   | Always mark the release as a prerelease.                                                                                                        |
| `false`  | Never mark the release; every version is a normal release.                                                                                      |

Prerelease versions are not marked as the latest release.

The default `ci.release` job only opens the release PR; it does not create the
GitHub Release itself. When you replace that job with one that creates the
release, pass `--prerelease` conditionally. The `{{ releasePrerelease }}` token
carries the setting:

```yaml
run: |
    version="$(node -p "require('./package.json').version")"
    args=(--title "v$version" --notes-file RELEASE_NOTES.md)
    prerelease="{{releasePrerelease}}"
    if [ "$prerelease" = "true" ] || { [ "$prerelease" = "auto" ] && [[ "$version" == *-* ]]; }; then
      args+=(--prerelease)
    fi
    gh release create "v$version" "${args[@]}" "dist/artifact"
```

The default is automatic detection, so this is usually all you need:

```ts
ci: {
    release: {
        prerelease: 'auto',
    },
}
```

Disable it for every release job:

```ts
ci: {
    release: {
        prerelease: false,
    },
}
```

Or force every release, including stable versions, to be marked:

```ts
ci: {
    release: {
        prerelease: true,
    },
}
```

The managed release job in this repository uses `{{ releasePrerelease }}` for
its `gh release create` step, so a beta such as `3.0.0-beta.17` is published as a
GitHub prerelease.
