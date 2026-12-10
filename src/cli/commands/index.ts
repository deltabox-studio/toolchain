import type { ToolchainConfig } from '@deltabox/toolchain/shared/types';

import { enabledCommands } from './enabled.js';
import { projectsCommand } from './projects.js';
import { providerCommands } from './providers.js';
import { resetCommand } from './reset.js';
import { syncCommand } from './sync.js';
import { versionCommands } from './version.js';
import { watchCommand } from './watch.js';

export { providerCommands } from './providers.js';
export * from './shared.js';

/** The root commands: `projects`, `sync`, `watch`, `reset`, `providers`, `version`. */
export function syncCommands(config?: ToolchainConfig) {
    return [
        projectsCommand(),
        syncCommand(),
        watchCommand(),
        resetCommand(),
        ...providerCommands(config),
        ...enabledCommands(),
        ...versionCommands(),
    ];
}
