/**
 * `viteFmt()` / `viteLint()` — the dbx `fmt` / `lint` sections as top-level Vite+
 * `fmt` / `lint` values.
 *
 * ```ts
 * // vite.config.ts
 * export default defineConfig({
 *     plugins: [dbx()],
 *     fmt: viteFmt({ oxc: { printWidth: 120 } }),
 *     lint: viteLint({ oxc: true }),
 * });
 * ```
 *
 * Vite+ 1.11+ reads `fmt` / `lint` for `vp fmt`, `vp lint` and `vp check` from
 * the config as declared and never runs a plugin's `config` hook, so the values
 * the `dbx()` plugin derives would not reach those commands. These helpers
 * resolve the same values synchronously, where Vite+ reads them. Each result is
 * marked with its section, so `dbx` itself still reads `fmt` / `lint` as part of
 * the toolchain config.
 */

import type { ViteUserConfig } from 'vite-plus';

import { resolveFmtCustomGroupsSync } from '@deltabox/toolchain/core';
import { markDbxTooling } from '@deltabox/toolchain/shared/config';
import { applyFmtCustomGroups } from '@deltabox/toolchain/shared/node';
import {
    type ToolchainConfig,
    type ToolchainOxfmtConfig,
    type ToolchainViteConfig,
} from '@deltabox/toolchain/shared/types';
import { isPlainObject } from '@deltabox/toolchain/shared/utils';

import { viteConfigObject, viteToolingConfig } from './sync.js';

/** The dbx `fmt` section (`true`, `{ oxc }`, ...). */
export type ViteFmtSection = NonNullable<ToolchainConfig['fmt']>;

/** The dbx `lint` section (`true`, `{ oxc }`, ...). */
export type ViteLintSection = NonNullable<ToolchainConfig['lint']>;

/** Options for {@link viteFmt}. */
export interface ViteFmtOptions {
    /**
     * Where to discover the repository's projects for the resolved import groups
     * (default: `process.cwd()`).
     */
    cwd?: string;
}

/**
 * The Vite+ value for one section. Vite+ only runs Oxc, so a section that
 * selects another tool (or turns the section off) has no top-level value: it
 * belongs in `dbx({ toolchain })`.
 */
function resolveSection(key: 'fmt' | 'lint', section: unknown): Record<string, unknown> {
    const resolved = viteToolingConfig({ [key]: section } as ToolchainConfig)[key];
    const value =
        resolved === undefined || resolved === false
            ? undefined
            : (
                  viteConfigObject({ [key]: resolved } as ToolchainViteConfig) as Record<
                      string,
                      unknown
                  >
              )[key];
    if (!isPlainObject(value)) {
        const helper = key === 'fmt' ? 'viteFmt' : 'viteLint';
        throw new Error(
            `${helper}(): the ${key} section does not select Oxc, which is all Vite+ runs. Keep it in dbx({ toolchain: { ${key} } }) instead.`
        );
    }
    return value;
}

/**
 * The dbx `fmt` section as a top-level Vite+ `fmt` value: the toolchain's Oxfmt
 * defaults, the given `oxc` options and the resolved import groups. Throws for a
 * section that selects another formatter.
 */
export function viteFmt(
    section: ViteFmtSection = true,
    options: ViteFmtOptions = {}
): NonNullable<ViteUserConfig['fmt']> {
    const groups = resolveFmtCustomGroupsSync({ cwd: options.cwd ?? process.cwd() });
    const value = applyFmtCustomGroups(
        resolveSection('fmt', section) as ToolchainOxfmtConfig,
        groups
    );
    return markDbxTooling({ ...value }, 'fmt', section) as NonNullable<ViteUserConfig['fmt']>;
}

/**
 * The dbx `lint` section as a top-level Vite+ `lint` value: the toolchain's
 * Oxlint defaults with the given `oxc` options merged in.
 */
export function viteLint(section: ViteLintSection = true): NonNullable<ViteUserConfig['lint']> {
    return markDbxTooling({ ...resolveSection('lint', section) }, 'lint', section) as NonNullable<
        ViteUserConfig['lint']
    >;
}
