import * as vscode from 'vscode';

import { discoverProjects } from '../core/projects.js';
import { extensionManifest } from '../manifest/index.js';
import type {
    ContextKeys,
    ContextKeysOptions,
    ExtensionCommandEnablementIdShort,
} from '../types/index.js';

/**
 * The `when`/`enablement` context keys: sync is only meaningful when some
 * project has a `dbx.config.*`, and the Vite+ commands only when the provider is
 * actually available.
 */
export function createContextKeys({ providers }: ContextKeysOptions): ContextKeys {
    const set = <K extends ExtensionCommandEnablementIdShort>(
        key: K | (string & {}),
        value: boolean
    ): void => {
        void vscode.commands.executeCommand(
            'setContext',
            extensionManifest.ctx.constants.EXTENSION_COMMAND_ENABLEMENT[key as K] ?? key,
            value
        );
    };

    const update = (): void => {
        const projects = discoverProjects();
        const listed = providers();
        set(
            'canSync',
            projects.some(project => project.hasConfig || project.plugin)
        );
        set('hasProviders', listed.length > 0);
        set(
            'hasVite',
            listed.some(
                provider =>
                    provider.id === 'vite-plus' &&
                    provider.commands.length > 0 &&
                    provider.available !== false
            )
        );
    };

    return { set, update };
}
