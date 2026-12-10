import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';

const mocks = vi.hoisted(() => {
    process.env.MANIFEST_EXT_NAME = 'toolchain-vscode-dev';
    process.env.MANIFEST_EXT_SCOPE = 'deltabox.dev';
    return {
        root: '',
        currentScope: '',
        values: new Map<string, { global?: boolean; workspace?: boolean; folder?: boolean }>(),
        installed: new Set<string>(),
        showError: vi.fn(),
        cache: new Map<string, unknown>(),
        capture: vi.fn(async () => ({ code: 1, stdout: '', stderr: '' })),
    };
});

vi.mock('vscode', () => ({
    ConfigurationTarget: { Global: 1, Workspace: 2, WorkspaceFolder: 3 },
    workspace: {
        get workspaceFolders() {
            return mocks.root ? [{ uri: { fsPath: mocks.root } }] : [];
        },
        getConfiguration: (section: string) => {
            const bucket = (): { global?: boolean; workspace?: boolean; folder?: boolean } => {
                const current = mocks.values.get(section) ?? {};
                mocks.values.set(section, current);
                return current;
            };
            return {
                inspect: () => {
                    const value = bucket();
                    return {
                        ...(value.global !== undefined ? { globalValue: value.global } : {}),
                        ...(value.workspace !== undefined
                            ? { workspaceValue: value.workspace }
                            : {}),
                        ...(value.folder !== undefined
                            ? { workspaceFolderValue: value.folder }
                            : {}),
                        defaultValue: section.startsWith(mocks.currentScope) ? false : true,
                    };
                },
                update: async (_key: string, value: boolean | undefined, target: number) => {
                    const current = bucket();
                    if (target === 1) current.global = value;
                    else if (target === 2) current.workspace = value;
                    else current.folder = value;
                },
            };
        },
    },
    extensions: {
        getExtension: (id: string) => (mocks.installed.has(id) ? {} : undefined),
    },
    window: { showErrorMessage: mocks.showError },
}));

vi.mock('../src/cli/index.js', () => ({
    captureCli: mocks.capture,
    projectRoot: () => mocks.root || process.cwd(),
    workspaceRoots: () => (mocks.root ? [mocks.root] : []),
}));

import { createCompanionState } from '../src/config/companion.js';
import { extensionManifest } from '../src/manifest/index.js';
import type { EnabledState } from '../src/types/index.js';

const { EXTENSION_NAME, EXTENSION_PUBLISHER, EXTENSION_SCOPE } = extensionManifest.ctx.constants;
const currentSection = `${EXTENSION_SCOPE}.toolchain`;
const counterpartSection = `${EXTENSION_PUBLISHER}.toolchain`;
const counterpartId =
    EXTENSION_SCOPE === EXTENSION_PUBLISHER
        ? `${EXTENSION_PUBLISHER}.${EXTENSION_NAME}-dev`
        : `${EXTENSION_PUBLISHER}.${EXTENSION_NAME.replace(/-dev$/, '')}`;

mocks.currentScope = EXTENSION_SCOPE;

function state(source: 'config' | 'setting' | 'default', enabled: boolean): EnabledState {
    return {
        config: undefined,
        current: () => ({
            enabled,
            globalEnabled: enabled,
            workspaceEnabled: enabled,
            source,
        }),
        get: () => enabled,
        refresh: async () => {},
    };
}

function companion(value: EnabledState) {
    return createCompanionState({
        context: {
            globalState: {
                get: (key: string) => mocks.cache.get(key),
                update: async (key: string, next: unknown) => {
                    if (next === undefined) mocks.cache.delete(key);
                    else mocks.cache.set(key, next);
                },
            },
        } as never,
        state: value,
        onChanged: () => {},
        log: () => {},
    });
}

beforeEach(() => {
    mocks.root = fs.mkdtempSync(path.join(os.tmpdir(), 'dbx-companion-'));
    fs.mkdirSync(path.join(mocks.root, '.vscode'), { recursive: true });
    mocks.values.clear();
    mocks.installed.clear();
    mocks.installed.add(counterpartId);
    mocks.cache.clear();
    mocks.capture.mockClear();
    mocks.showError.mockClear();
});

describe('stable/dev companion state', () => {
    it('writes the dev default to global and workspace scopes', async () => {
        await companion(state('default', false)).ensureDefaults();
        expect(mocks.values.get(currentSection)).toEqual({
            global: false,
            workspace: false,
            folder: false,
        });
    });

    it('disables the stable extension when dev is explicitly enabled', async () => {
        mocks.values.set(currentSection, { global: true });
        await companion(state('setting', true)).reconcile();
        expect(mocks.values.get(counterpartSection)).toMatchObject({
            global: false,
            workspace: false,
        });
        expect([...mocks.cache.keys()]).toContain('toolchain.companion');
    });

    it('lets the just-enabled extension win when both settings are explicit', async () => {
        mocks.values.set(currentSection, { global: true });
        mocks.values.set(counterpartSection, { global: true });

        await companion(state('setting', true)).reconcile('self');

        expect(mocks.values.get(counterpartSection)?.global).toBe(false);
    });

    it('does not fight back when the counterpart just enabled itself', async () => {
        mocks.values.set(currentSection, { global: true });
        mocks.values.set(counterpartSection, { global: true });

        await companion(state('setting', true)).reconcile('counterpart');

        expect(mocks.values.get(counterpartSection)?.global).toBe(true);
    });

    it('restores the counterpart setting when the dev extension is disabled', async () => {
        mocks.values.set(currentSection, { global: true });
        await companion(state('setting', true)).reconcile();
        expect(mocks.values.get(counterpartSection)?.global).toBe(false);

        await companion(state('setting', false)).reconcile();
        expect(mocks.values.get(counterpartSection)?.global).toBeUndefined();
        expect(mocks.cache.has('toolchain.companion')).toBe(false);
    });

    it('restores this extension when the counterpart is uninstalled', async () => {
        mocks.values.set(currentSection, { global: true });
        await companion(state('setting', true)).reconcile();
        mocks.installed.clear();

        await companion(state('setting', false)).reconcile();
        expect(mocks.values.get(currentSection)?.global).toBe(true);
    });

    it('reports the config-file conflict instead of mutating settings', async () => {
        mocks.values.set(currentSection, { global: true });
        await companion(state('config', true)).reconcile();
        expect(mocks.showError).toHaveBeenCalledWith(expect.stringContaining('Only one'));
        expect(mocks.values.get(counterpartSection)).toBeUndefined();
    });
});
