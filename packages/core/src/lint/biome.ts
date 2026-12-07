import {
    type BiomeConfig,
    isPlainObject,
    regenerateEnabled,
    sectionConfig,
    sectionEnabled,
    type ToolchainConfig,
} from '@deltabox/toolchain/shared';
import { readJsonc } from '@deltabox/toolchain/shared/node';

import { findBiomeConfig } from '../fmt/biome-detect.js';
import { mapBiomeToOxfmt } from '../fmt/oxfmt-map.js';
import type { UnmappedItem } from '../types/index.js';
import biomeLintDefaultsJson from './biome-defaults.json' with { type: 'json' };
import { mapBiomeToOxlint } from './oxlint-map.js';

/** The default Biome linter fragment (merged into the generated `biome.json`). */
export const biomeLintConfig = biomeLintDefaultsJson as BiomeConfig & { $schema: string };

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

/** Read a Biome config and map it to Oxlint rules. */
export function deriveBiomeOxlint(
    cwd: string
): { oxlint: Record<string, any>; unmapped: UnmappedItem[]; file: string } | undefined {
    const file = findBiomeConfig(cwd);
    if (!file) return undefined;
    const biome = readJsonc(file);
    const fmt = mapBiomeToOxfmt(biome);
    const lint = mapBiomeToOxlint(biome, (fmt.oxfmt.ignorePatterns as string[]) ?? []);
    return { ...lint, file };
}
