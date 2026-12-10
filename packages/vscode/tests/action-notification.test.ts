import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';

interface FakeToken {
    isCancellationRequested: boolean;
    onCancellationRequested: (listener: () => void) => { dispose: () => void };
}

const mocks = vi.hoisted(() => ({
    options: [] as unknown[],
    messages: [] as string[],
    warning: vi.fn(),
    info: vi.fn(),
    notifyResult: vi.fn(() => true),
    cancel: undefined as (() => void) | undefined,
    token: undefined as FakeToken | undefined,
}));

vi.mock('../src/config/index.js', () => ({
    shouldNotifyResult: mocks.notifyResult,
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
        showInformationMessage: mocks.info,
    },
}));

import { extensionManifest } from '../src/manifest/index.js';
import { createActionRunner, describeAction } from '../src/runtime/action-notification.js';
import type { CliRunner, PromptAction } from '../src/types/index.js';

const versionCommand = `${extensionManifest.ctx.constants.EXTENSION_COMMAND_PREFIX}.version`;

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
    handle: {
        cancelled: boolean;
        commandId?: string;
        terminal: boolean;
        output: string;
        failed: boolean;
        cancel: ReturnType<typeof vi.fn>;
    };
    beginAction: ReturnType<typeof vi.fn>;
    endAction: ReturnType<typeof vi.fn>;
} {
    const handle = {
        cancelled: false,
        commandId: versionCommand,
        terminal: false,
        output: '',
        failed: false,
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
        mocks.info.mockReset();
        mocks.notifyResult.mockReset();
        mocks.notifyResult.mockReturnValue(true);
        mocks.cancel = undefined;
    });

    it('describes the action and its resolved prompt values', () => {
        expect(describeAction(action, { version: '1.2.3', force: true })).toBe(
            'Print the notes for a released version. • version: 1.2.3 • force: yes'
        );
    });

    it('executes without a progress notification when notifications are disabled', async () => {
        const execute = vi.fn(async () => {});
        const { cli, handle, beginAction, endAction } = fakeCli();
        await createActionRunner({ cli, isEnabled: () => false })(action, undefined, execute);

        expect(execute).toHaveBeenCalledTimes(1);
        expect(beginAction).toHaveBeenCalledTimes(1);
        expect(endAction).toHaveBeenCalledWith(handle);
        expect(mocks.options).toHaveLength(0);
        expect(mocks.info).not.toHaveBeenCalled();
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

    it('shows the captured output after a short action succeeds', async () => {
        const { cli, handle } = fakeCli();
        handle.output = '●  dbx: dbx 3.0.0\n●  dbx: deltabox toolchain for VS Code 3.0.0\n└  Done';
        await createActionRunner({ cli, isEnabled: () => true })(action, undefined, async () => {});

        expect(mocks.info).toHaveBeenCalledWith(
            'deltabox: Extract release notes: dbx 3.0.0; deltabox toolchain for VS Code 3.0.0.'
        );
    });

    it('does not show a result after a failed action', async () => {
        const { cli, handle } = fakeCli();
        handle.output = '●  dbx: something broke';
        handle.failed = true;
        await createActionRunner({ cli, isEnabled: () => true })(action, undefined, async () => {});

        expect(mocks.info).not.toHaveBeenCalled();
    });

    it('does not show a result for actions routed to the terminal', async () => {
        mocks.notifyResult.mockReturnValue(false);
        const { cli, handle } = fakeCli();
        handle.output = '●  dbx: changelog written';
        await createActionRunner({ cli, isEnabled: () => true })(action, undefined, async () => {});

        expect(mocks.info).not.toHaveBeenCalled();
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
