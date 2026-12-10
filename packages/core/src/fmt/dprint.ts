/** Dprint -> Oxfmt config discovery/mapping + managed dprint config generation. */

import fs from 'node:fs';
import path from 'node:path';

import {
    regenerateEnabled,
    sectionConfig,
    sectionEnabled,
} from '@deltabox/toolchain/shared/config';
import {
    DEFAULT_FMT_IGNORE_PATTERNS,
    DEFAULT_FMT_RULES,
    mergeManagedJsonConfig,
} from '@deltabox/toolchain/shared/node';
import {
    type SyncTask,
    type ToolchainConfig,
    type ToolchainFmtConfig,
} from '@deltabox/toolchain/shared/types';
import { deepMerge, isPlainObject } from '@deltabox/toolchain/shared/utils';

import { isManagedFile } from '../manifest.js';

type Json = Record<string, any>;

/** The managed dprint config file name. */
export const DPRINT_CONFIG_FILE = 'dprint.json';

const DPRINT_FILES = ['dprint.json', 'dprint.jsonc', '.dprint.json'] as const;

/** Locate a dprint config. */
export function findDprintConfig(cwd: string): { file: string; config: Json } | undefined {
    for (const name of DPRINT_FILES) {
        const file = path.join(cwd, name);
        if (!fs.existsSync(file) || isManagedFile(cwd, name)) continue;
        const raw = fs
            .readFileSync(file, 'utf-8')
            .replace(/^\uFEFF/, '')
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .replace(/(^|[^:])\/\/.*$/gm, '$1')
            .replace(/,(\s*[}\]])/g, '$1');
        try {
            return { file, config: JSON.parse(raw) as Json };
        } catch {
            // fall through to the next candidate
        }
    }
    return undefined;
}

/** Map a dprint config to Oxfmt options. */
export function mapDprintToOxfmt(dprint: Json): { oxfmt: Json; unmapped: string[] } {
    const oxfmt: Json = {};
    const ts = dprint.typescript ?? {};

    if (typeof dprint.lineWidth === 'number') oxfmt.printWidth = dprint.lineWidth;
    if (typeof dprint.indentWidth === 'number') oxfmt.tabWidth = dprint.indentWidth;
    if (typeof dprint.useTabs === 'boolean') oxfmt.useTabs = dprint.useTabs;
    if (dprint.newLineKind === 'lf' || dprint.newLineKind === 'crlf')
        oxfmt.endOfLine = dprint.newLineKind;

    if (ts.quoteStyle)
        oxfmt.singleQuote =
            String(ts.quoteStyle).includes('Single') || ts.quoteStyle === 'alwaysSingle';
    if (ts.semiColons) oxfmt.semi = ts.semiColons !== 'asi';
    if (ts.trailingCommas) {
        oxfmt.trailingComma =
            ts.trailingCommas === 'always' ? 'all' : ts.trailingCommas === 'never' ? 'none' : 'es5';
    }

    const unmapped: string[] = [];
    const known = ['lineWidth', 'indentWidth', 'useTabs', 'newLineKind', 'typescript', 'plugins'];
    for (const key of Object.keys(dprint)) {
        if (!known.includes(key)) unmapped.push(`dprint section: ${key}`);
    }
    if (Array.isArray(dprint.plugins) && dprint.plugins.length)
        unmapped.push('plugins (Oxfmt has built-in equivalents for common cases)');
    return { oxfmt, unmapped };
}

/** Read a dprint config and map it to Oxfmt options. */
export function deriveDprintOxfmt(
    cwd: string
): { oxfmt: Json; unmapped: string[]; file: string } | undefined {
    const found = findDprintConfig(cwd);
    if (!found) return undefined;
    return { ...mapDprintToOxfmt(found.config), file: found.file };
}

/** Project the shared Oxfmt defaults onto dprint options. */
export function mapOxfmtToDprint(fmt: Json): Json {
    const dprint: Json = {
        lineWidth: fmt.printWidth,
        indentWidth: fmt.tabWidth,
        useTabs: fmt.useTabs,
        newLineKind: fmt.endOfLine,
        excludes: [...DEFAULT_FMT_IGNORE_PATTERNS],
        typescript: {
            quoteStyle: fmt.singleQuote ? 'preferSingle' : 'preferDouble',
            semiColons: fmt.semi ? 'always' : 'asi',
            trailingCommas:
                fmt.trailingComma === 'all'
                    ? 'always'
                    : fmt.trailingComma === 'none'
                      ? 'never'
                      : 'onlyMultiLine',
        },
    };
    return dprint;
}

/** Render the managed dprint config (shared defaults + `fmt.dprint`). */
export function renderDprintConfig(overrides: Json = {}): string {
    const config = deepMerge<Json>(mapOxfmtToDprint(DEFAULT_FMT_RULES as Json), overrides);
    return `${JSON.stringify(config, null, 4)}\n`;
}

/** Whether `fmt.dprint` is opted in. */
export function dprintFmtEnabled(config: ToolchainConfig): boolean {
    const fmt = sectionEnabled(config.fmt) ? sectionConfig(config.fmt) : undefined;
    return fmt?.dprint !== undefined && fmt.dprint !== false;
}

/** Whether `fmt.dprint` should regenerate managed files. */
export function dprintFmtRegenerate(config: ToolchainConfig): boolean {
    return (
        sectionEnabled(config.fmt) &&
        regenerateEnabled(config.fmt) &&
        sectionConfig(config.fmt)?.dprint !== undefined &&
        sectionConfig(config.fmt)?.dprint !== false
    );
}

/** The dprint sync task: writes `dprint.json`. */
export function dprintSyncTask(): SyncTask {
    return {
        name: 'dprint',
        projectTypes: ['monorepo-root', 'monorepo-workspace', 'project'],
        enabled: dprintFmtEnabled,
        regenerate: dprintFmtRegenerate,
        run: ctx => {
            const fmt = sectionConfig(ctx.config.fmt) as ToolchainFmtConfig | undefined;
            const overrides = isPlainObject(fmt?.dprint) ? fmt.dprint : {};
            const generated = JSON.parse(renderDprintConfig(overrides as Json)) as Json;
            return [
                {
                    path: DPRINT_CONFIG_FILE,
                    content: mergeManagedJsonConfig(ctx, DPRINT_CONFIG_FILE, generated),
                },
            ];
        },
    };
}
