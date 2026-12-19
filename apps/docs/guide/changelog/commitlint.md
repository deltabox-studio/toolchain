# commitlint

By default the generated `commitlint.config.mjs` lives at the project root. Set
`ci.changelog.commitlint.dir` to write it elsewhere:

```ts
ci: {
    changelog: {
        commitlint: {
            dir: '.config';
        }
    }
} // -> .config/commitlint.config.mjs
```

When a custom dir is set, the generated commit hook and the CI commitlint step
both pass `--config <dir>/commitlint.config.mjs`, so commitlint finds it. Note
that editor tooling that discovers the config by convention (eg. the
Conventional Commits VS Code extension, which loads from the repo root) expects
the config at the root — keep the default unless you have a reason to move it.

`commitlint.types` and `commitlint.scopes` are the allowed Conventional-Commits
types/scopes:

```ts
ci: {
    changelog: {
        commitlint: {
            types: ['feat', 'fix', 'docs', 'chore'],
            scopes: ['api', 'web', 'deps'],
        },
    },
}
```

## Extra extends and rules

`commitlint.extends` adds configs after `@commitlint/config-conventional`, and
`commitlint.rules` merges/overrides individual commitlint rules in the generated
`commitlint.config.mjs`:

```ts
ci: {
    changelog: {
        commitlint: {
            extends: ['@commitlint/config-angular'],
            rules: {
                'header-max-length': [2, 'always', 72],
                'subject-case': [0],
                'signed-off-by': [2, 'always', 'Signed-off-by:'],
            },
        },
    },
}
```

The generated file looks like:

```js
export default {
    extends: ['@commitlint/config-conventional', '@commitlint/config-angular'],
    rules: {
        'type-enum': [2, 'always', [/* commitlint.types */]],
        'scope-enum': [2, 'always', [/* commitlint.scopes */]],
        'body-max-line-length': [0],
        'footer-max-line-length': [0],
        'header-max-length': [2, 'always', 72],
        // ...
    },
};
```

Custom rules win over the generated defaults (for example overriding
`type-enum` or `scope-enum`). `types` and `scopes` still generate the default
enums and can be combined with `extends`/`rules`.

### Commitlint in CI only

`ci.ci.commitlint` controls the commitlint step in the CI workflow independently
of the changelog pipeline. Set `ci.ci.commitlint: true` to run commitlint (and
generate the config + commit hook) with only `ci.ci` enabled; set it to `false`
to keep the changelog pipeline while skipping the CI check. See
[Workflow settings](/guide/ci/settings#commitlint-in-the-ci-workflow).

## Disabling commitlint

Set `ci.changelog.commitlint: false` (or `{ enabled: false }`) to generate
changelogs **without** the Conventional-Commits rules. The changelog workflow is
still generated, but dbx writes no `commitlint.config.mjs`, no commit hook and no
commitlint step in the CI workflow (unless `ci.ci.commitlint: true` opts the CI
workflow back in).

The changelog then falls back to a coarse grouping: commits are hoisted into
`Major changes`, `Minor changes` and `Patch changes` buckets (breaking commits
and `feat:` go to major/minor; everything else is a patch), while the package
changes section (eg. new packages) is kept. This is intentionally less detailed
than the rule/scope grouping, but it works with any commit-message style.

> The extension's `No "exports" main defined in ... conventional-changelog-conventionalcommits ...`
> error is an upstream commitlint bug (ESM-only parser preset), not a config
> discovery problem. See [Troubleshooting](/guide/changelog/troubleshooting).
