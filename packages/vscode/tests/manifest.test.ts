import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vite-plus/test';

import { createExtensionManifest, extensionManifest } from '../src/manifest/index.js';

const constants = extensionManifest.ctx.constants;
const manifest = JSON.parse(
    fs.readFileSync(
        path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'package.json'),
        'utf-8'
    )
) as {
    contributes?: {
        colors?: Array<{ id?: string; defaults?: Record<string, string> }>;
        configuration?: {
            properties?: Record<string, { type?: string; default?: unknown }>;
        };
        viewsContainers?: {
            activitybar?: Array<{ id?: string; title?: string }>;
        };
    };
};

describe('extension manifest', () => {
    it('exposes the opt-in containerize setting', () => {
        expect(
            manifest.contributes?.configuration?.properties?.[
                `${constants.EXTENSION_COMMAND_PREFIX}.containerizeTemplates`
            ]
        ).toMatchObject({ type: 'boolean', default: false });
    });

    it('contributes the managed-file decoration color per theme', () => {
        const color = manifest.contributes?.colors?.find(
            entry => entry.id === extensionManifest.getColor('managedFileForeground').id
        );
        expect(color?.defaults).toMatchObject({
            dark: '#1897D6CC',
            light: '#174D9FCC',
            highContrast: '#38BDFFFF',
            highContrastLight: '#174D9FCC',
        });
    });

    it('contributes the activity bar container under viewsContainers', () => {
        expect(manifest.contributes?.viewsContainers?.activitybar?.[0]).toMatchObject({
            id: constants.EXTENSION_VIEW_CONTAINER_ID,
            title: constants.EXTENSION_DISPLAY_NAME,
        });
    });

    it('lets managed-file decorations be disabled (default on)', () => {
        expect(
            manifest.contributes?.configuration?.properties?.[
                `${constants.EXTENSION_COMMAND_PREFIX}.decorateManagedFiles`
            ]
        ).toMatchObject({ type: 'boolean', default: true });
    });

    it('shows action notifications by default', () => {
        expect(
            manifest.contributes?.configuration?.properties?.[
                `${constants.EXTENSION_COMMAND_PREFIX}.showActionNotifications`
            ]
        ).toMatchObject({ type: 'boolean', default: true });
    });

    it('keeps the mapped meta ids in sync', () => {
        expect(extensionManifest.ctx.meta.commandMappedIds.sync).toBe(
            `${constants.EXTENSION_COMMAND_PREFIX}.sync`
        );
        expect(extensionManifest.ctx.meta.viewMappedIds.projects).toBe(
            constants.EXTENSION_VIEW_ID.projects
        );
        expect(
            extensionManifest.ctx.meta.viewContainerMappedIds[constants.EXTENSION_VIEW_CONTAINER_ID]
        ).toBe(constants.EXTENSION_VIEW_CONTAINER_ID);
    });

    it('contributes the quickActions setting with command shorthands', () => {
        expect(
            manifest.contributes?.configuration?.properties?.[
                `${constants.EXTENSION_COMMAND_PREFIX}.quickActions`
            ]
        ).toMatchObject({
            type: 'array',
            items: {
                type: 'object',
                required: ['title', 'command'],
            },
        });
    });
});

const devManifest = createExtensionManifest({
    name: 'toolchain-vscode-dev',
    displayName: 'deltabox toolchain (dev)',
    scope: 'deltabox.dev',
    viewContainerId: 'deltabox_dev',
} as const);

describe('dev manifest overrides', () => {
    it('derives dev command, view, color and setting ids', () => {
        expect(devManifest.getCommand('sync').command).toBe(
            `${devManifest.ctx.constants.EXTENSION_COMMAND_PREFIX}.sync`
        );
        // `createExtensionManifest` overrides are runtime overrides; the
        // returned type still reflects the base manifest's container id.
        const getView = devManifest.getView as (
            containerId: string,
            viewId: string
        ) => { id: string };
        expect(getView('deltabox_dev', 'projects').id).toBe('deltabox_dev.projects');
        expect(devManifest.getViewWelcome('providers').view).toBe('deltabox_dev.providers');
        expect(devManifest.getColor('managedFileForeground').id).toBe(
            'deltabox.dev.managedFileForeground'
        );
        expect(devManifest.getConfiguration('enabled')).toMatchObject({ type: 'boolean' });
    });
});

describe('typed manifest getters', () => {
    it('resolves publisher-scoped colors by shorthand', () => {
        expect(extensionManifest.getColor('managedFileForeground').id).toBe(
            `${constants.EXTENSION_SCOPE}.managedFileForeground`
        );
    });

    it('resolves views and welcome views by shorthand', () => {
        expect(
            extensionManifest.getView(constants.EXTENSION_VIEW_CONTAINER_ID, 'projects').id
        ).toBe(constants.EXTENSION_VIEW_ID.projects);
        expect(extensionManifest.getViewWelcome('providers').view).toBe(
            constants.EXTENSION_VIEW_ID.providers
        );
    });

    it('resolves commands and configuration properties by shorthand', () => {
        expect(extensionManifest.getCommand('sync').command).toBe(
            `${constants.EXTENSION_COMMAND_PREFIX}.sync`
        );
        expect(extensionManifest.getConfiguration('containerizeTemplates')).toMatchObject({
            type: 'boolean',
            default: false,
        });
    });
});
