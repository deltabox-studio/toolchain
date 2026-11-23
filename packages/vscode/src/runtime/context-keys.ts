import * as vscode from 'vscode';

import { discoverProjects } from '../core/projects.js';
import type { Provider } from '../views/providers.js';

export interface ContextKeys {
    set(key: string, value: boolean): void;
    update(): void;
}

export interface ContextKeysOptions {
    /** The providers currently loaded in the Providers view. */
    providers: () => Provider[];
}

/**
 * The `when`/`enablement` context keys: sync is only meaningful when some
 * project has a `dbx.config.*`, and the Vite+ commands only when the provider is
 * actually available.
 */
export function createContextKeys({ providers }: ContextKeysOptions): ContextKeys {
    const set = (key: string, value: boolean): void => {
        void vscode.commands.executeCommand('setContext', key, value);
    };

    const update = (): void => {
        const projects = discoverProjects();
        const listed = providers();
        set(
            'deltabox.canSync',
            projects.some(project => project.hasConfig || project.plugin)
        );
        set('deltabox.hasProviders', listed.length > 0);
        set(
            'deltabox.hasVite',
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
