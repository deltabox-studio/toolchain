# Issues

The `ci.issues` workflow (`issues.yml`) normalizes new issue titles from the
issue's labels: a bug-labelled issue gets a `[bug]` prefix, an
enhancement/feature/feat-labelled issue gets `[feat]`; issues without either
label are left untouched.

```ts [dbx.config.ts]
toolchain: {
    ci: {
        issues: true,
    },
}
```

The workflow is opt-in and only runs on `issues: opened`. It needs the
`issues: write` permission, which the generated default declares.

## Rules

Customize the label-to-prefix mapping, skip issues by label, and change the
title template with `ci.issues.rules`:

```ts [dbx.config.ts]
toolchain: {
    ci: {
        issues: {
            rules: {
                // Shell glob label pattern -> title prefix (checked in order, first match wins).
                labels: {
                    '*bug*': '[bug]',
                    '*enhancement*': '[feat]',
                    documentation: '[docs]',
                },
                // Any matching label leaves the issue title untouched.
                ignoreLabels: ['wontfix', 'question'],
                // `{prefix}` and `{title}` placeholders (default `{prefix} {title}`).
                title: '{prefix} {title}',
            },
        },
    },
}
```

Label matching is case-insensitive and supports glob wildcards (`*`, `?`).
Existing configured prefixes are stripped from the title before the new one is
applied, so re-runs are idempotent. Omitting `rules` keeps the built-in
`*bug*` -> `[bug]` and `*enhancement*`/`*feature*`/`*feat*` -> `[feat]` behavior.

Use [Workflow settings](/guide/ci/settings) to change its triggers or add jobs,
or set `provider` with a complete GitLab/Azure `workflow` to target another
vendor.
