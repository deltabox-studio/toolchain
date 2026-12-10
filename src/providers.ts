/**
 * The provider registry.
 *
 * Each registered provider (Vite+ and any custom ones) contributes CLI commands
 * and the metadata the VS Code extension renders. The extension reads this over
 * `dbx providers --json`, so adding a provider here surfaces it in the editor
 * automatically.
 */

import { readAllProviders, readAllProvidersSync } from '@deltabox/toolchain/core';
import { providerActions, sectionConfig, sectionEnabled } from '@deltabox/toolchain/shared/config';
import {
    type RegistryPolicy,
    type ToolchainConfig,
    type ToolchainProvider,
} from '@deltabox/toolchain/shared/types';
import { viteProvider } from 'vite-plugin-dbx';

export type {
    ToolchainProvider,
    ToolchainProviderAction,
    ToolchainProviderCommand,
} from '@deltabox/toolchain/shared/types';
export { providerActions } from '@deltabox/toolchain/shared/config';
export { viteProvider } from 'vite-plugin-dbx';

/** The provider source policy from `toolchain.registry.providers`. */
export function providerPolicy(config?: ToolchainConfig): RegistryPolicy | undefined {
    if (!config || !sectionEnabled(config.registry)) return undefined;
    return sectionConfig(config.registry)?.providers;
}

function withBuiltins(providers: ToolchainProvider[], cwd: string): ToolchainProvider[] {
    const seen = new Set<string>();
    const out: ToolchainProvider[] = [];
    for (const provider of [viteProvider(cwd), ...providers]) {
        if (seen.has(provider.id)) continue;
        seen.add(provider.id);
        out.push({ ...provider, actions: providerActions(provider) });
    }
    return out;
}

/**
 * The registered providers from the local registries: the built-ins, then any
 * custom ones from the project + global registries, deduped by id. Each carries
 * its resolved actions (defaults applied). Remote registries are skipped; use
 * {@link loadToolchainProviders} for those.
 */
export function toolchainProviders(
    cwd: string = process.cwd(),
    config?: ToolchainConfig
): ToolchainProvider[] {
    return withBuiltins(readAllProvidersSync(cwd, providerPolicy(config)), cwd);
}

/** Like {@link toolchainProviders}, but also fetches remote registries. */
export async function loadToolchainProviders(
    cwd: string = process.cwd(),
    config?: ToolchainConfig
): Promise<ToolchainProvider[]> {
    return withBuiltins(await readAllProviders(cwd, providerPolicy(config)), cwd);
}
