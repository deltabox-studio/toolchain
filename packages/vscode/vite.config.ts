import { fileURLToPath } from 'node:url';

import { defineConfig, type ViteUserConfig } from 'vite-plus';

import { baseTsdownConfig } from '../pack/src/config/node.js';
import { workspaceSourceAliases } from '../pack/src/config/workspace.js';
import {
    htmlAsTextPlugin,
    resolveDbxPlugin,
    SHARED_ONLY,
    workspaceTasks,
} from '../../scripts/workspace-vite.js';

/** Repo root (this config lives in `packages/vscode/`). */
const root = fileURLToPath(new URL('../..', import.meta.url));
/** Resolve a repo-relative path to an absolute one. */
const src = (file: string): string => fileURLToPath(new URL(`../../${file}`, import.meta.url));

/**
 * Inline the manifest overrides into the extension bundle.
 *
 * `resolveEnvOverride` reads `process.env.MANIFEST_EXT_*` through the static
 * `MANIFEST_ENV` record, so defining these constants here makes a dev build
 * carry the same name/publisher/command ids as `packages/vscode/dev/package.json`
 * without requiring the extension host to launch with those env vars.
 */
const MANIFEST_ENV_KEYS = [
    'MANIFEST_EXT_NAME',
    'MANIFEST_EXT_DISPLAY_NAME',
    'MANIFEST_EXT_PUBLISHER',
    'MANIFEST_EXT_DESCRIPTION',
    'MANIFEST_EXT_VERSION',
    'MANIFEST_EXT_MAIN',
    'MANIFEST_EXT_ICON',
    'MANIFEST_EXT_SCOPE',
    'MANIFEST_EXT_VIEW_CONTAINER_ID',
] as const;

const manifestDefine: Record<string, string> = Object.fromEntries(
    MANIFEST_ENV_KEYS.map(key => [
        `process.env.${key}`,
        process.env[key] === undefined ? 'undefined' : JSON.stringify(process.env[key]),
    ])
);

/**
 * Two packages are produced here:
 *
 * - `extension`: the extension host entry (CommonJS, `vscode` provided by the
 *   host, never bundled).
 * - `dbx`: the single-file CommonJS `dbx` CLI shipped inside the VSIX so a
 *   consumer never has to install `@deltabox/toolchain`. Every first-party
 *   workspace (aliased back to its `src`) and npm dependency is inlined; only
 *   Node built-ins stay external (`tsx` is the one exception, loaded as a
 *   dynamic native-backed fallback).
 *
 * `vp pack` builds both; `-F extension` / `-F dbx` selects one.
 */
export default defineConfig(async (): Promise<ViteUserConfig> => {
    // Resolving the dogfood plugin is async so it can wait for the ESM entry the
    // root config may still be loading (see `resolveDbxPlugin`).
    const dbx = await resolveDbxPlugin();
    return {
        plugins: [htmlAsTextPlugin(), ...(dbx ? [dbx()] : [])],
        resolve: { tsconfigPaths: true },
        pack: [
            {
                name: 'extension',
                ...baseTsdownConfig,
                entry: { extension: 'src/extension.ts' },
                format: ['cjs'],
                fixedExtension: true,
                dts: false,
                minify: false,
                sourcemap: true,
                publint: false,
                exports: false,
                define: manifestDefine,
                // Webview templates are imported as strings at module scope. The
                // CSS stays external so each webview can link it via
                // `webview.asWebviewUri` (and the CSP only needs `cspSource`).
                loader: { '.html': 'text' },
                copy: [{ from: 'src/styles/**/*.css', to: 'dist/styles', flatten: true }],
                deps: {
                    ...baseTsdownConfig.deps,
                    // Inline only the shared runtime helpers the extension uses
                    // (`@deltabox/toolchain/shared/utils`); the rest stays
                    // external so config/zod never enters the bundle.
                    alwaysBundle: SHARED_ONLY,
                    neverBundle: [/(^node:)|\/tests\/|node_modules/, /^vscode$/],
                }
            },
            {
                name: 'dbx',
                ...baseTsdownConfig,
                cwd: root,
                entry: { dbx: 'src/cli/index.ts' },
                outDir: 'packages/vscode/dist',
                format: ['cjs'],
                fixedExtension: true,
                dts: false,
                clean: false,
                exports: false,
                unbundle: false,
                minify: true,
                shims: true,
                tsconfig: 'tsconfig.build.json',
                publint: false,
                sourcemap: false,
                alias: {
                    // `jsonc-parser`'s UMD entry keeps relative `require('./impl/*')`
                    // calls that a single-file CJS bundle cannot resolve. Use its ESM
                    // entry so rolldown can inline the statically imported modules.
                    'jsonc-parser': src('node_modules/jsonc-parser/lib/esm/main.js'),
                    ...workspaceSourceAliases(),
                },
                define: { 'import.meta': `{}` },
                deps: {
                    alwaysBundle: id => !id.startsWith('node:') && !/^tsx(\/|$)/.test(id),
                    neverBundle: [/^node:/, /^tsx(\/|$)/],
                },
            },
        ],
        test: {
            environment: 'node',
            include: ['tests/**/*.test.ts'],
            testTimeout: 20000,
        },
        run: {
            tasks: {
                ...workspaceTasks(),
                // Generate `package.json` from the typed manifest before anything
                // reads its contributions or typechecks against it.
                build: {
                    command: 'yarn apply:manifest && vp pack',
                    cache: {
                        input: [{ auto: true }, '!dist/**', '!**/*.tsbuildinfo'],
                        output: ['dist/**'],
                    },
                },
                typecheck: {
                    command: 'yarn apply:manifest && tsc -p tsconfig.json --noEmit',
                    cache: { input: [{ auto: true }, '!**/*.tsbuildinfo'], output: [] },
                },
            },
        },
    };
});
