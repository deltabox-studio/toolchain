import { EventEmitter } from 'node:events';

import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';

const mocks = vi.hoisted(() => ({
    spawn: vi.fn(),
    kill: vi.fn(),
    children: [] as EventEmitter[],
}));

vi.mock('vscode', () => ({
    window: { showWarningMessage: vi.fn() },
}));

vi.mock('../src/cli/index.js', () => ({
    captureCli: vi.fn(),
    cliInvocation: () => 'dbx',
    exitCodeOf: (code: number | null | undefined, signal: string | null | undefined) =>
        code ?? (signal ? 1 : 0),
    killCliProcess: mocks.kill,
    projectRoot: () => '/repo',
    spawnCli: mocks.spawn,
    workspaceRoots: () => ['/repo'],
}));

import { createCliRunner } from '../src/cli/runner.js';

function fakeChild(): EventEmitter & {
    pid: number;
    stdout: EventEmitter;
    stderr: EventEmitter;
} {
    return Object.assign(new EventEmitter(), {
        pid: 100 + mocks.children.length,
        stdout: new EventEmitter(),
        stderr: new EventEmitter(),
    });
}

function createRunner(): ReturnType<typeof createCliRunner> {
    return createCliRunner({
        output: {
            appendLine: vi.fn(),
            append: vi.fn(),
            show: vi.fn(),
        } as never,
        failures: {
            notify: vi.fn(),
            clear: vi.fn(),
            notifyRemoved: vi.fn(async () => {}),
        } as never,
        onManifestsChanged: vi.fn(),
        onProjectInit: vi.fn(),
    });
}

describe('cancellable actions', () => {
    beforeEach(() => {
        mocks.children.length = 0;
        mocks.kill.mockReset();
        mocks.spawn.mockReset();
        mocks.spawn.mockImplementation(() => {
            const child = fakeChild();
            mocks.children.push(child);
            return child;
        });
        mocks.kill.mockImplementation((child: EventEmitter) => {
            child.emit('close', null, 'SIGKILL');
        });
    });

    it('kills the running CLI child and prevents follow-up spawns', async () => {
        const runner = createRunner();
        const action = runner.beginAction()!;
        const pending = runner.runCli('/repo', ['changelog', '--dry-run'], { terminal: false });

        expect(mocks.spawn).toHaveBeenCalledTimes(1);
        action.cancel();
        await expect(pending).resolves.toBe(1);
        expect(mocks.kill).toHaveBeenCalledTimes(1);

        await expect(
            runner.runCli('/repo', ['changelog', '--format-only'], { terminal: false })
        ).resolves.toBe(1);
        expect(mocks.spawn).toHaveBeenCalledTimes(1);
        runner.endAction(action);
    });

    it('allows only one action at a time', () => {
        const runner = createRunner();
        const action = runner.beginAction();
        expect(action).toBeDefined();
        expect(runner.beginAction()).toBeUndefined();
        runner.endAction(action!);
        expect(runner.beginAction()).toBeDefined();
    });
});
