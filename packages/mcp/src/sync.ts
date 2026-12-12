/**
 * `dbx sync` support for the `toolchain.mcp.skills` section.
 *
 * The task is opt-in by presence: it runs only when `mcp.skills` is defined and
 * enabled. Missing skills are added, outdated official skills are refreshed, and
 * locally modified files are preserved unless the config sets `force: true`.
 */

import type { SyncTask } from '@deltabox/toolchain/shared/types';

import { checkSkill, installSkill, resolveMcpSkillsConfig } from './skills.js';

/** A sync task that installs the official dbx skill into the configured agents. */
export function skillsSyncTask(): SyncTask {
    return {
        name: 'skills',
        enabled: config => resolveMcpSkillsConfig(config) !== undefined,
        run: ctx => {
            const settings = resolveMcpSkillsConfig(ctx.config);
            if (!settings) return;
            for (const agent of settings.agents) {
                const target = {
                    agent,
                    scope: settings.scope,
                    cwd: ctx.cwd,
                    ...(settings.dir ? { dir: settings.dir } : {}),
                };
                const status = checkSkill(target);
                if (ctx.check) {
                    if (!status.exists) {
                        ctx.warn(`skill missing for ${agent}: ${status.path}`, 'skills.missing');
                    } else if (status.outdated) {
                        ctx.warn(`skill outdated for ${agent}: ${status.path}`, 'skills.outdated');
                    }
                    continue;
                }
                if (status.exists && !status.outdated && !settings.force) continue;
                const result = installSkill({ ...target, force: settings.force });
                if (result.updated) {
                    ctx.log(`Updated the dbx skill for ${agent}: ${result.path}`);
                } else if (result.installed) {
                    ctx.log(`Installed the dbx skill for ${agent}: ${result.path}`);
                }
            }
        },
    };
}
