import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';

const mocks = vi.hoisted(() => ({
    root: 'C:/project',
    update: vi.fn(async () => {}),
    runCli: vi.fn(async () => 0),
    rebuildWatchers: vi.fn(async () => {}),
    onChanged: vi.fn(),
    log: vi.fn(),
}));

vi.mock('vscode', () => ({
    ConfigurationTarget: { Global: 1, Workspace: 2 },
}));

vi.mock('../src/cli/index.js', () => ({
    captureCli: vi.fn(async () => ({ code: 0, stdout: '', stderr: '' })),
    projectRoot: () => mocks.root,
}));

vi.mock('../src/config/index.js', () => ({
    config: () => ({ update: mocks.update }),
}));

import { createEnabledToggle } from '../src/config/state.js';
import type { EnabledState } from '../src/types/index.js';

const state = {
    refresh: vi.fn(async () => {}),
} as unknown as EnabledState;

beforeEach(() => {
    mocks.update.mockClear();
    mocks.runCli.mockClear();
    mocks.rebuildWatchers.mockClear();
    mocks.onChanged.mockClear();
    mocks.log.mockClear();
});

describe('createEnabledToggle', () => {
    it('writes the setting and runs the CLI without the terminal', async () => {
        const toggle = createEnabledToggle({
            state,
            runCli: mocks.runCli,
            rebuildWatchers: mocks.rebuildWatchers,
            onChanged: mocks.onChanged,
            log: mocks.log,
        });

        await toggle.setForScope('workspace', true);

        expect(mocks.update).toHaveBeenCalledWith('enabled', true, 2);
        expect(mocks.runCli).toHaveBeenCalledWith(mocks.root, ['enable', '--workspace'], {
            terminal: false,
        });
        expect(mocks.rebuildWatchers).toHaveBeenCalled();
        expect(mocks.onChanged).toHaveBeenCalled();
    });

    it('uses the global target and disable command for the global scope', async () => {
        const toggle = createEnabledToggle({
            state,
            runCli: mocks.runCli,
            rebuildWatchers: mocks.rebuildWatchers,
            onChanged: mocks.onChanged,
            log: mocks.log,
        });

        await toggle.setForScope('global', false);

        expect(mocks.update).toHaveBeenCalledWith('enabled', false, 1);
        expect(mocks.runCli).toHaveBeenCalledWith(mocks.root, ['disable', '--global'], {
            terminal: false,
        });
    });
});
