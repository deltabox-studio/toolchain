import {
    changelogSyncTask,
    conventionalCommitsVscodeExtensions,
    conventionalCommitsVscodeSettings,
} from '@deltabox/toolchain/changelog';
import {
    biomeSyncTask,
    dprintSyncTask,
    editorConfigSyncTask,
    eslintSyncTask,
    prettierSyncTask,
    toolingConfigTask,
    vscodeSyncTask,
} from '@deltabox/toolchain/core';
import { skillsSyncTask } from '@deltabox/toolchain/mcp';
import { catalogsSyncTask, projectSyncTask } from '@deltabox/toolchain/project';
import { SKIP_MANIFEST_VERSIONS_ENV } from '@deltabox/toolchain/shared/cli';
import {
    changelogSectionEnabled,
    regenerateEnabled,
    resolveChangelogConfig,
} from '@deltabox/toolchain/shared/config';
import { type SyncTask } from '@deltabox/toolchain/shared/types';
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
            if (process.env[SKIP_MANIFEST_VERSIONS_ENV] === '1') {
                ctx.log('  versions (owned by the project dbx)');
                return [];
            }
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
 * changelog workflows + commitlint, the optional `biome.json`, the workspace
 * tsconfigs, and the VS Code settings/extensions. Consumers can call a subset
 * directly.
 */
export function defaultSyncTasks(): SyncTask[] {
    return [
        versionSyncTask(),
        toolingDefaultsTask(),
        projectSyncTask(),
        catalogsSyncTask(),
        changelogSyncTask(),
        biomeSyncTask(),
        prettierSyncTask(),
        dprintSyncTask(),
        eslintSyncTask(),
        tsconfigSyncTask(),
        viteSyncTask(),
        toolingConfigTask(),
        editorConfigSyncTask(),
        skillsSyncTask(),
        vscodeSyncTask({
            settings: () => [conventionalCommitsVscodeSettings as Record<string, unknown>],
            extensions: [...conventionalCommitsVscodeExtensions.recommendations],
            enabled: config =>
                changelogSectionEnabled(config) && resolveChangelogConfig(config)?.vscode !== false,
            regenerate: config => changelogSectionEnabled(config) && regenerateEnabled(config.ci),
        }),
    ];
}
