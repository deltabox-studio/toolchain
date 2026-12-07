import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import { DEFAULT_TSCONFIG_FILES } from '../src/core/watch-inputs.js';
import { WatcherManager } from '../src/runtime/watcher.js';
import type { WatchInputs } from '../src/types/index.js';

type Handler = (uri: { fsPath: string }) => void;

interface MockWatcher {
    pattern: unknown;
    handlers: Record<string, Handler>;
    disposed: boolean;
    dispose: () => void;
    onDidChange: (handler: Handler) => void;
    onDidCreate: (handler: Handler) => void;
    onDidDelete: (handler: Handler) => void;
}

const mocks = vi.hoisted(() => ({ watchers: [] as MockWatcher[] }));

vi.mock('vscode', () => {
    class RelativePattern {
        constructor(
            public base: string,
            public pattern: string
        ) {}
    }
    return {
        RelativePattern,
        workspace: {
            createFileSystemWatcher: (pattern: unknown) => {
                const watcher: MockWatcher = {
                    pattern,
                    handlers: {},
                    disposed: false,
                    dispose: () => {
                        watcher.disposed = true;
                    },
                    onDidChange: handler => {
                        watcher.handlers.change = handler;
                    },
                    onDidCreate: handler => {
                        watcher.handlers.create = handler;
                    },
                    onDidDelete: handler => {
                        watcher.handlers.delete = handler;
                    },
                };
                mocks.watchers.push(watcher);
                return watcher;
            },
        },
    };
});

function inputs(globs: string[]): WatchInputs {
    return { globs, tsconfig: { ...DEFAULT_TSCONFIG_FILES } };
}

function createManager(options: {
    roots: string[];
    resolve: (root: string) => WatchInputs;
    userGlobs?: string[];
    onChange?: (root: string | undefined) => void;
}): WatcherManager {
    return new WatcherManager({
        enabled: () => true,
        userGlobs: () => options.userGlobs,
        roots: () => options.roots,
        resolveInputs: async root => options.resolve(root),
        onResolved: () => {},
        onChange: options.onChange ?? (() => {}),
    });
}

describe('WatcherManager', () => {
    beforeEach(() => {
        mocks.watchers.length = 0;
    });

    it('scopes each resolved input to its own root', async () => {
        const watcher = createManager({
            roots: ['/repo/a', '/repo/b'],
            resolve: () => inputs(['tsconfig.base.json']),
        });
        await watcher.rebuild();

        expect(mocks.watchers).toHaveLength(2);
        expect(mocks.watchers.map(item => item.pattern)).toEqual([
            expect.objectContaining({ base: '/repo/a', pattern: 'tsconfig.base.json' }),
            expect.objectContaining({ base: '/repo/b', pattern: 'tsconfig.base.json' }),
        ]);
    });

    it('reuses the watcher set when the planned inputs are unchanged', async () => {
        const watcher = createManager({
            roots: ['/repo/a'],
            resolve: () => inputs(['tsconfig.base.json']),
        });
        await watcher.rebuild();
        const first = mocks.watchers[0]!;

        await watcher.rebuild();
        expect(mocks.watchers).toHaveLength(1);
        expect(first.disposed).toBe(false);
    });

    it('recreates the watchers when the planned inputs change', async () => {
        let globs = ['tsconfig.base.json'];
        const watcher = createManager({
            roots: ['/repo/a'],
            resolve: () => inputs(globs),
        });
        await watcher.rebuild();
        const first = mocks.watchers[0]!;

        globs = ['tsconfig.default.json'];
        await watcher.rebuild();
        expect(first.disposed).toBe(true);
        expect(mocks.watchers).toHaveLength(2);
        expect(mocks.watchers[1]!.pattern).toEqual(
            expect.objectContaining({ pattern: 'tsconfig.default.json' })
        );
    });

    it('recreates the watchers after auto-sync was disabled and re-enabled', async () => {
        let enabled = true;
        const watcher = new WatcherManager({
            enabled: () => enabled,
            userGlobs: () => undefined,
            roots: () => ['/repo/a'],
            resolveInputs: async () => inputs(['tsconfig.base.json']),
            onResolved: () => {},
            onChange: () => {},
        });
        await watcher.rebuild();
        const first = mocks.watchers[0]!;

        enabled = false;
        await watcher.rebuild();
        expect(first.disposed).toBe(true);

        enabled = true;
        await watcher.rebuild();
        expect(mocks.watchers).toHaveLength(2);
        expect(mocks.watchers[1]!.disposed).toBe(false);
    });

    it('passes the owning root to onChange', async () => {
        const changed: (string | undefined)[] = [];
        const watcher = createManager({
            roots: ['/repo/a', '/repo/b'],
            resolve: () => inputs(['tsconfig.base.json']),
            onChange: root => changed.push(root),
        });
        await watcher.rebuild();

        mocks.watchers[1]!.handlers.change!({ fsPath: '/repo/b/tsconfig.base.json' });
        expect(changed).toEqual(['/repo/b']);
    });

    it('keeps user globs workspace-wide and unscoped', async () => {
        const changed: (string | undefined)[] = [];
        const watcher = createManager({
            roots: ['/repo/a'],
            resolve: () => inputs([]),
            userGlobs: ['**/dbx.config.*'],
            onChange: root => changed.push(root),
        });
        await watcher.rebuild();

        expect(mocks.watchers).toHaveLength(1);
        expect(mocks.watchers[0]!.pattern).toBe('**/dbx.config.*');
        mocks.watchers[0]!.handlers.change!({ fsPath: '/repo/b/dbx.config.ts' });
        expect(changed).toEqual([undefined]);
    });

    it('never watches globs that escape the root', async () => {
        const watcher = createManager({
            roots: ['/repo/a'],
            resolve: () => inputs(['../outside/**/*', 'C:\\repo\\**\\*']),
        });
        await watcher.rebuild();
        expect(mocks.watchers).toHaveLength(0);

        const user = createManager({
            roots: ['/repo/a'],
            resolve: () => inputs([]),
            userGlobs: ['../outside/**/*'],
        });
        await user.rebuild();
        expect(mocks.watchers).toHaveLength(0);
    });

    it('keeps the previous watchers and logs when resolving inputs fails', async () => {
        let fail = false;
        const log: string[] = [];
        const watcher = new WatcherManager({
            enabled: () => true,
            userGlobs: () => undefined,
            roots: () => ['/repo/a'],
            resolveInputs: async () => {
                if (fail) throw new Error('dbx watch failed');
                return inputs(['tsconfig.base.json']);
            },
            onResolved: () => {},
            onChange: () => {},
            log: message => log.push(message),
        });
        await watcher.rebuild();
        expect(mocks.watchers).toHaveLength(1);

        fail = true;
        await expect(watcher.rebuild()).resolves.toBeUndefined();
        expect(mocks.watchers[0]!.disposed).toBe(false);
        expect(log).toContainEqual(expect.stringContaining('dbx watch failed'));
    });
});
