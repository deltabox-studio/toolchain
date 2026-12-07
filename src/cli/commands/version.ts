import { logger } from '@deltabox/toolchain/shared/node';

import { toolchainVersions } from '../../versions.js';
import { rootCliProgram } from '../engine.js';

/** `dbx version` — print the CLI version and the matching VS Code extension version. */
export function versionCommands() {
    return rootCliProgram.create(cmd => [
        cmd('version')
            .description(
                'Print the dbx CLI version and the matching deltabox toolchain VS Code extension version.'
            )
            .option('--json', 'Print the versions as JSON.')
            .run(({ values: opts }) => {
                const versions = toolchainVersions();
                if (opts.json) {
                    logger.raw(JSON.stringify(versions, null, 4));
                    return;
                }
                logger.info(`dbx ${versions.dbx}`);
                logger.info(`deltabox toolchain for VS Code ${versions.vscode}`);
            }),
    ]).commands;
}
