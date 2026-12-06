import { biomeSyncTask, biomeVscodeSettings } from '@deltabox/toolchain/biome';
import {
    changelogSyncTask,
    conventionalCommitsVscodeExtensions,
    conventionalCommitsVscodeSettings,
} from '@deltabox/toolchain/changelog';
import { editorConfigSyncTask, toolingConfigTask, vscodeSyncTask } from '@deltabox/toolchain/core';
import { skillsSyncTask } from '@deltabox/toolchain/mcp';
import { catalogsSyncTask, projectSyncTask } from '@deltabox/toolchain/project';
import {
    changelogSectionEnabled,
    regenerateEnabled,
    resolveChangelogConfig,
    type SyncTask,
    sectionConfig,
    sectionEnabled,
} from '@deltabox/toolchain/shared';
import { tsconfigSyncTask } from '@deltabox/toolchain/tsconfig';
import { viteSyncTask } from 'vite-plugin-dbx';

import { toolingDefaultsTask } from './tooling.js';
import { toolchainVersions } from './versions.js';

export { selectSyncTasks } from '@deltabox/toolchain/core';

/**
 * Record the dbx + VS Code extension versions that synced this project. The
 * versions are part of the manifest metadata (not a managed file), so every
 * workspace can pin a different dbx and still tell the extension which
 * extension version it expects.
 */
export function versionSyncTask(): SyncTask {
    return {
        name: 'versions',
        run: ctx => {
            const manifest = (ctx.manifest ??= {});
            const previous = manifest.versions as { dbx?: string; vscode?: string } | undefined;
            const next = toolchainVersions();
            if (previous?.dbx && previous.dbx !== next.dbx) {
                ctx.log(`  dbx ${previous.dbx} -> ${next.dbx}`);
            }
            if (previous?.vscode && previous.vscode !== next.vscode) {
                ctx.log(`  vs code extension ${previous.vscode} -> ${next.vscode}`);
            }
            manifest.versions = next;
            return [];
        },
    };
}

/**
 * The default sync tasks run by `dbx sync` / `dbx watch`:
 * changelog workflows + commitlint, `biome.json`, the workspace tsconfigs, and
 * the VS Code settings/extensions. Consumers can call a subset directly.
 */
export function defaultSyncTasks(): SyncTask[] {
    return [
        versionSyncTask(),
        toolingDefaultsTask(),
        projectSyncTask(),
        catalogsSyncTask(),
        changelogSyncTask(),
        biomeSyncTask(),
        tsconfigSyncTask(),
        viteSyncTask(),
        toolingConfigTask(),
        editorConfigSyncTask(),
        skillsSyncTask(),
        vscodeSyncTask({
            settings: config => [
                ...(sectionEnabled(config.biome) ? [biomeVscodeSettings] : []),
                conventionalCommitsVscodeSettings as Record<string, unknown>,
            ],
            extensions: [...conventionalCommitsVscodeExtensions.recommendations],
            enabled: config =>
                (changelogSectionEnabled(config) &&
                    resolveChangelogConfig(config)?.vscode !== false) ||
                (sectionEnabled(config.biome) && sectionConfig(config.biome)?.vscode !== false),
            regenerate: config =>
                (changelogSectionEnabled(config) && regenerateEnabled(config.ci)) ||
                (sectionEnabled(config.biome) && regenerateEnabled(config.biome)),
        }),
    ];
}
