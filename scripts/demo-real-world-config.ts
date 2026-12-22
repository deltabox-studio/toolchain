/** Demo-only real-world toolchain config and docsDemo section. */

import { z } from 'zod';

import { section } from '@deltabox/toolchain/shared/config';
export const docsDemoSection = section(
    z
        .object({
            enabled: z
                .boolean()
                .default(true)
                .describe('Toggle the demo-only docs section.')
                .meta({ envName: 'DBX_DOCS_DEMO_ENABLED', cliFlag: '--docs-demo' }),
            label: z
                .string()
                .default('fetch-docs')
                .describe('Demo label rendered in the template demo.')
                .meta({ envName: 'DBX_DOCS_DEMO_LABEL' }),
        })
        .describe('Demo-only section added by the extended documentation schemas.')
)
    .describe(
        'Demo-only docs section added by the extended toolchain schema (not part of the official `toolchainConfigSchema`).'
    )
    .optional();

export const demoRealWorldConfig = {
    enabled: true,
    project: {
        type: 'monorepo-root',
        name: 'acme-platform',
        scope: '@acme',
        author: 'Acme Engineering <engineering@acme.example>',
        license: 'MIT',
        homepage: 'https://acme.example/platform',
        repo: 'https://github.com/acme/platform',
        nodeVersion: '22',
        packageManager: 'yarn',
        packageManagerVersion: '4.17.1',
        description: 'Acme platform monorepo: web, API, docs and shared packages.',
    },
    ci: {
        ci: true,
        changelog: true,
        release: true,
        issues: true,
        sync: true,
        dependabot: true,
    },
    changelog: {
        commitlint: { scopes: ['api', 'web', 'docs', 'tooling'] },
        versioning: { target: 'individual' },
        vscode: true,
    },
    fmt: {
        vscode: true,
        oxc: { semi: true, singleQuote: true, trailingComma: 'all', printWidth: 100 },
    },
    lint: {
        vscode: true,
        oxc: true,
    },
    tsconfig: {
        refs: true,
        aliases: true,
        composite: true,
        auto: true,
    },
    loader: { tsconfig: true },
    templates: {
        sources: [{ type: 'local', locate: './templates', kind: 'application' }],
    },
    registry: {
        templates: {
            allow: ['https://github.com/acme/**', '*.acme.example'],
            deny: ['https://*.untrusted.example/**'],
        },
        providers: { allow: ['https://registry.npmjs.org/**'] },
    },
    catalogs: {
        packages: {
            typescript: '^5.9.0',
            vitest: '^4.0.0',
            zod: '^4.0.0',
            'vite-plus': '^0.1.0',
        },
        named: {
            react: { react: '^19.0.0', 'react-dom': '^19.0.0' },
        },
    },
    vite: {
        config: 'vite.config.ts',
        shim: 'runtime',
        fmt: { semi: true, singleQuote: true },
        lint: true,
        test: { include: ['**/*.test.ts'] },
    },
    watch: { enabled: true, debounce: 150, gitignore: true },
    sync: { enabled: true, format: { enabled: true, fix: true } },
    logger: { enabled: true, level: 'info', color: true, name: 'dbx' },
    providers: { enabled: true, color: true },
    mcp: { enabled: true, skills: true },
    docsDemo: { enabled: true, label: 'docs-demo' },
};
