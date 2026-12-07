import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';

interface FakeToken {
    isCancellationRequested: boolean;
    onCancellationRequested: (listener: () => void) => { dispose: () => void };
}

const mocks = vi.hoisted(() => ({
    options: [] as unknown[],
    messages: [] as string[],
    warning: vi.fn(),
    cancel: undefined as (() => void) | undefined,
    token: undefined as FakeToken | undefined,
}));

vi.mock('vscode', () => ({
    ProgressLocation: { Notification: 15 },
    window: {
        withProgress: async (
            options: unknown,
            task: (
                progress: { report: (value: { message?: string }) => void },
                token: FakeToken
            ) => Promise<unknown>
        ) => {
            mocks.options.push(options);
            const token: FakeToken = {
                isCancellationRequested: false,
                onCancellationRequested: listener => {
                    mocks.cancel = () => {
                        token.isCancellationRequested = true;
                        listener();
                    };
                    return { dispose: () => {} };
                },
            };
            mocks.token = token;
            return task({ report: value => mocks.messages.push(value.message ?? '') }, token);
        },
        showWarningMessage: mocks.warning,
    },
}));

import { createActionRunner, describeAction } from '../src/runtime/action-notification.js';
import type { CliRunner, PromptAction } from '../src/types/index.js';

const action: PromptAction = {
    id: 'changelog.releaseNotes',
    label: 'Extract release notes',
    group: 'Changelog',
    description: 'Print the notes for a released version.',
    arguments: [
        { name: 'version', description: 'Released version', type: 'string' },
        { name: 'force', description: 'Force', type: 'boolean' },
    ],
};

function fakeCli(): {
    cli: CliRunner;
    handle: { cancelled: boolean; cancel: ReturnType<typeof vi.fn> };
    beginAction: ReturnType<typeof vi.fn>;
    endAction: ReturnType<typeof vi.fn>;
} {
    const handle = {
        cancelled: false,
        cancel: vi.fn(() => {
            handle.cancelled = true;
        }),
    };
    const beginAction = vi.fn(() => handle);
    const endAction = vi.fn();
    return {
        cli: {
            beginAction,
            endAction,
            runCli: vi.fn(),
            runRoots: vi.fn(),
            runProjects: vi.fn(),
            runRootCli: vi.fn(),
            initProject: vi.fn(),
            isActionCancelled: () => handle.cancelled,
            dispose: vi.fn(),
        } as unknown as CliRunner,
        handle,
        beginAction,
        endAction,
    };
}

describe('action notifications', () => {
    beforeEach(() => {
        mocks.options.length = 0;
        mocks.messages.length = 0;
        mocks.warning.mockReset();
        mocks.cancel = undefined;
    });

    it('describes the action and its resolved prompt values', () => {
        expect(describeAction(action, { version: '1.2.3', force: true })).toBe(
            'Print the notes for a released version. • version: 1.2.3 • force: yes'
        );
    });

    it('executes without a notification when the setting is disabled', async () => {
        const execute = vi.fn(async () => {});
        const { cli, beginAction } = fakeCli();
        await createActionRunner({ cli, isEnabled: () => false })(action, undefined, execute);

        expect(execute).toHaveBeenCalledTimes(1);
        expect(beginAction).not.toHaveBeenCalled();
        expect(mocks.options).toHaveLength(0);
    });

    it('does not execute when another action is already running', async () => {
        const execute = vi.fn(async () => {});
        const { cli, beginAction } = fakeCli();
        beginAction.mockReturnValueOnce(undefined);
        await createActionRunner({ cli, isEnabled: () => true })(action, undefined, execute);

        expect(execute).not.toHaveBeenCalled();
        expect(mocks.warning).toHaveBeenCalledWith(
            expect.stringContaining('another action is already running')
        );
    });

    it('shows the action name and resolved options while it runs', async () => {
        const execute = vi.fn(async () => {});
        const { cli, handle, beginAction, endAction } = fakeCli();
        await createActionRunner({ cli, isEnabled: () => true })(
            action,
            { version: '1.2.3', force: true },
            execute
        );

        expect(mocks.options[0]).toMatchObject({
            location: 15,
            title: 'Running action: Extract release notes',
            cancellable: true,
        });
        expect(mocks.messages[0]).toContain('version: 1.2.3');
        expect(beginAction).toHaveBeenCalledTimes(1);
        expect(endAction).toHaveBeenCalledWith(handle);
        expect(execute).toHaveBeenCalledTimes(1);
        expect(mocks.warning).not.toHaveBeenCalled();
    });

    it('cancels the CLI action and reports the cancellation', async () => {
        const { cli, handle } = fakeCli();
        await createActionRunner({ cli, isEnabled: () => true })(
            action,
            { version: '1.2.3' },
            async () => {
                mocks.cancel?.();
            }
        );

        expect(handle.cancel).toHaveBeenCalledTimes(1);
        expect(mocks.warning).toHaveBeenCalledWith(
            'deltabox: action cancelled: Extract release notes'
        );
    });
});
