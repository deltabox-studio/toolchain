import {
    regenerateEnabled,
    sectionConfig,
    sectionEnabled,
} from '@deltabox/toolchain/shared/config';
import { DEFAULT_LINT_RULES, readJsonc } from '@deltabox/toolchain/shared/node';
import { type BiomeConfig, type ToolchainConfig } from '@deltabox/toolchain/shared/types';
import { isPlainObject } from '@deltabox/toolchain/shared/utils';

import { findBiomeConfig } from '../fmt/biome-detect.js';
import { mapBiomeToOxfmt } from '../fmt/oxfmt-map.js';
import type { UnmappedItem } from '../types/index.js';
import { mapBiomeToOxlint, oxlintRuleToBiome } from './oxlint-map.js';

type Json = Record<string, any>;

/** Map an Oxlint severity to Biome's level. */
function toBiomeLevel(value: unknown): 'off' | 'warn' | 'error' {
    if (value === 'error' || value === 2) return 'error';
    if (value === 'warn' || value === 1) return 'warn';
    return 'off';
}

/** Build a Biome linter fragment from the shared Oxlint defaults. */
export function mapOxlintToBiome(lint: Json): Json {
    const rules: Json = {};
    for (const [name, setting] of Object.entries(lint.rules ?? {})) {
        const path = oxlintRuleToBiome(name);
        if (!path) continue;
        const [group, rule] = path.split('.');
        if (!group || !rule) continue;
        const bucket = (rules[group] ??= {}) as Json;
        bucket[rule] = toBiomeLevel(setting);
    }
    return { linter: { enabled: true, rules } };
}

/** The default Biome linter fragment (merged into the generated `biome.json`). */
export const biomeLintConfig = mapOxlintToBiome(DEFAULT_LINT_RULES as Json) as BiomeConfig;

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
