import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';

const mocks = vi.hoisted(() => ({
    open: true as unknown,
    selected: undefined as unknown,
    defaults: [] as string[],
}));

vi.mock('vscode', () => ({
    workspace: {
        getConfiguration: () => ({
            get: (key: string, fallback: unknown) => {
                if (key === 'openTerminalOnAction') return mocks.open;
                if (key === 'openTerminalOnSelectedActions')
                    return mocks.selected ?? mocks.defaults;
                return fallback;
            },
        }),
    },
}));

import { shouldNotifyResult, shouldOpenTerminal } from '../src/config/index.js';
import { extensionManifest } from '../src/manifest/index.js';

const changelog = extensionManifest.getCommand('changelog').command;
const version = extensionManifest.getCommand('version').command;
const defaults = extensionManifest.getConfiguration('openTerminalOnSelectedActions')
    .default as string[];
mocks.defaults = defaults;

beforeEach(() => {
    mocks.open = true;
    mocks.selected = undefined;
});

describe('action terminal settings', () => {
    it('lists only available command shorthands by default', () => {
        const available = new Set(Object.keys(extensionManifest.ctx.meta.commandMappedIds));
        for (const id of defaults) {
            expect(available.has(id)).toBe(true);
        }
        expect(available.has('version')).toBe(true);
        expect(defaults).not.toContain('version');
    });

    it('opens the terminal for long-output actions by default', () => {
        expect(shouldOpenTerminal(changelog)).toBe(true);
        expect(shouldNotifyResult(changelog)).toBe(false);
    });

    it('shows short-output actions as notifications instead', () => {
        expect(shouldOpenTerminal(version)).toBe(false);
        expect(shouldNotifyResult(version)).toBe(true);
    });

    it('honours the master switch without notifying long-output actions', () => {
        mocks.open = false;
        expect(shouldOpenTerminal(changelog)).toBe(false);
        expect(shouldNotifyResult(changelog)).toBe(false);
        expect(shouldOpenTerminal(version)).toBe(false);
        expect(shouldNotifyResult(version)).toBe(true);
    });

    it('accepts both shorthand and full command ids', () => {
        mocks.selected = ['changelog'];
        expect(shouldOpenTerminal(changelog)).toBe(true);

        mocks.selected = [changelog];
        expect(shouldOpenTerminal(changelog)).toBe(true);

        mocks.selected = [];
        expect(shouldOpenTerminal(changelog)).toBe(false);
        expect(shouldNotifyResult(changelog)).toBe(true);
    });

    it('treats calls without a command id as background work', () => {
        expect(shouldOpenTerminal()).toBe(true);
        expect(shouldNotifyResult()).toBe(false);

        mocks.open = false;
        expect(shouldOpenTerminal()).toBe(false);
    });
});
