import {
    isPlainObject,
    regenerateEnabled,
    sectionConfig,
    sectionEnabled,
    type ToolchainConfig,
} from '@deltabox/toolchain/shared';

import biomeLintConfigJson from './biome-config.json' with { type: 'json' };

/** The default Biome linter configuration. */
export const biomeLintConfig = biomeLintConfigJson;

/** Whether `lint.biome` is opted in. */
export function biomeLintEnabled(config: ToolchainConfig): boolean {
    const lint = sectionEnabled(config.lint) ? sectionConfig(config.lint) : undefined;
    return lint?.biome !== undefined && lint.biome !== false;
}

/** Whether `lint.biome` should regenerate managed files. */
export function biomeLintRegenerate(config: ToolchainConfig): boolean {
    return (
        sectionEnabled(config.lint) &&
        regenerateEnabled(config.lint) &&
        sectionConfig(config.lint)?.biome !== undefined &&
        sectionConfig(config.lint)?.biome !== false
    );
}

/** The `lint.biome` override patch, when configured. */
export function biomeLintOverrides(config: ToolchainConfig): Record<string, unknown>[] {
    const lint = sectionEnabled(config.lint) ? sectionConfig(config.lint)?.biome : undefined;
    return isPlainObject(lint) ? [lint] : [];
}
