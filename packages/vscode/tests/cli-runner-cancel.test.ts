import { EventEmitter } from 'node:events';

import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';

const mocks = vi.hoisted(() => ({
    spawn: vi.fn(),
    kill: vi.fn(),
    children: [] as EventEmitter[],
    shouldOpenTerminal: vi.fn(() => true),
}));

vi.mock('vscode', () => ({
    window: { showWarningMessage: vi.fn() },
}));

vi.mock('../src/config/index.js', () => ({
    config: () => ({ get: (_key: string, fallback: unknown) => fallback }),
    shouldOpenTerminal: mocks.shouldOpenTerminal,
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
import { extensionManifest } from '../src/manifest/index.js';

const versionCommand = `${extensionManifest.ctx.constants.EXTENSION_COMMAND_PREFIX}.version`;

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
        mocks.shouldOpenTerminal.mockReset();
        mocks.shouldOpenTerminal.mockReturnValue(true);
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
        // Commands without a JSON mode keep their plain arguments.
        expect(mocks.spawn).toHaveBeenCalledWith('/repo', ['changelog', '--dry-run']);
        action.cancel();
        await expect(pending).resolves.toBe(1);
        expect(mocks.kill).toHaveBeenCalledTimes(1);

        await expect(
            runner.runCli('/repo', ['changelog', '--format-only'], { terminal: false })
        ).resolves.toBe(1);
        expect(mocks.spawn).toHaveBeenCalledTimes(1);
        runner.endAction(action);
    });

    it('uses the quiet path for actions not configured for the terminal', async () => {
        mocks.shouldOpenTerminal.mockReturnValue(false);
        const runner = createRunner();
        const action = runner.beginAction(versionCommand)!;
        const pending = runner.runCli('/repo', ['version']);

        expect(mocks.spawn).toHaveBeenCalledTimes(1);
        // A captured run asks for the command's machine-readable result.
        expect(mocks.spawn).toHaveBeenCalledWith('/repo', ['version', '--json']);
        expect(action.terminal).toBe(false);
        mocks.children[0]!.emit('close', 0, null);
        await expect(pending).resolves.toBe(0);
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
