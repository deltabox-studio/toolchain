import { describe, expect, it, vi } from 'vite-plus/test';

const register = vi.hoisted(() =>
    vi.fn((_command: string, _handler?: (...args: unknown[]) => unknown) => ({ dispose() {} }))
);

vi.mock('vscode', () => ({
    commands: { registerCommand: register },
}));

import { registerCommands } from '../src/commands/register.js';
import { extensionManifest } from '../src/manifest/index.js';
import type { CommandServices } from '../src/types/index.js';

const noop = async (): Promise<void> => {};

/** The deps `registerCommands` reads while building the registration array. */
function services(): CommandServices {
    return {
        syncCommands: {
            syncActive: noop,
            syncAll: noop,
            syncTsconfig: noop,
            syncSelected: noop,
            syncProject: noop,
            checkSync: noop,
            checkProject: noop,
        },
        manageTsconfig: noop,
        scaffold: noop,
        refreshGraph: noop,
        generateCommands: { generateConfigs: noop, generateProjectConfig: noop },
        migrateTooling: noop,
        addProvider: noop,
    } as unknown as CommandServices;
}

describe('registered commands', () => {
    it('registers every contributed command exactly once', () => {
        registerCommands(services());

        const registered = register.mock.calls.map(([command]) => command).sort();
        const contributed = extensionManifest
            .getCommandsOptions()
            .map(command => command.command)
            .sort();

        expect(registered).toEqual(contributed);
    });

    it('keeps enable/disable/state out of the terminal', async () => {
        const runRootCli = vi.fn(async () => 0);
        registerCommands({ ...services(), runRootCli } as unknown as CommandServices);

        for (const [short, args] of [
            ['enable', ['enable']],
            ['disable', ['disable']],
            ['state', ['enabled', '--json']],
        ] as const) {
            const command = extensionManifest.getCommand(short).command;
            const handler = register.mock.calls.find(([id]) => id === command)?.[1];
            expect(handler).toBeTypeOf('function');
            await handler?.();
            expect(runRootCli).toHaveBeenLastCalledWith(args, { terminal: false });
        }
    });
});
