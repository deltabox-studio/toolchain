import { describe, expect, it, vi } from 'vite-plus/test';

const mocks = vi.hoisted(() => {
    process.env.MANIFEST_EXT_NAME = 'toolchain-vscode-dev';
    process.env.MANIFEST_EXT_SCOPE = 'deltabox.dev';
    return {
        items: [] as {
            text: string;
            tooltip?: string;
            command?: string;
            show: () => void;
        }[],
    };
});

vi.mock('vscode', () => ({
    StatusBarAlignment: { Left: 1 },
    window: {
        createStatusBarItem: () => {
            const item = {
                text: '',
                tooltip: '',
                command: undefined as string | undefined,
                show: () => {},
            };
            mocks.items.push(item);
            return item;
        },
    },
}));

import { createStatusBar } from '../src/runtime/status.js';

describe('createStatusBar', () => {
    it('labels the dev build dbx-dev in every state', () => {
        const status = createStatusBar(() => true);
        const item = mocks.items.at(-1)!;

        status.set('running');
        expect(item.text).toBe('$(sync~spin) dbx-dev');
        expect(item.tooltip).toBe('dbx-dev: running');

        status.set('idle');
        expect(item.text).toBe('$(check) dbx-dev');
        expect(item.tooltip).toBe('dbx-dev: idle');
    });

    it('keeps the dbx-dev label when auto-sync is disabled', () => {
        const status = createStatusBar(() => false);
        const item = mocks.items.at(-1)!;

        status.set('idle');
        expect(item.text).toBe('$(circle-slash) dbx-dev');
        expect(item.tooltip).toBe('dbx-dev: auto-sync disabled');
    });
});
