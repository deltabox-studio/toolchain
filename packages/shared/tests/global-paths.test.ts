import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import {
    globalCliConfigFilePath,
    globalRegistryDir,
    globalScopeSegment,
    globalToolchainDir,
    globalToolchainRoot,
    isDefaultGlobalScope,
} from '../src/cli/global-paths.js';

let home: string;

beforeEach(() => {
    home = path.join(os.tmpdir(), 'dbx-global-paths');
    vi.spyOn(os, 'homedir').mockReturnValue(home);
    delete process.env.DBX_VSCODE_SCOPE;
});

afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.DBX_VSCODE_SCOPE;
});

describe('global toolchain paths', () => {
    it('keeps the stable scope on the historical path', () => {
        expect(globalToolchainRoot()).toBe(path.join(home, '.dbx', 'toolchain'));
        expect(globalToolchainDir()).toBe(path.join(home, '.dbx', 'toolchain'));
        expect(globalToolchainDir('deltabox')).toBe(path.join(home, '.dbx', 'toolchain'));
        expect(isDefaultGlobalScope()).toBe(true);
        expect(globalCliConfigFilePath()).toBe(
            path.join(home, '.dbx', 'toolchain', 'cli', 'config.json')
        );
    });

    it('isolates every other scope under scopes/<scope>', () => {
        const dev = path.join(home, '.dbx', 'toolchain', 'scopes', 'deltabox.dev');
        expect(globalToolchainDir('deltabox.dev')).toBe(dev);
        expect(globalCliConfigFilePath('deltabox.dev')).toBe(path.join(dev, 'cli', 'config.json'));
        expect(globalRegistryDir('deltabox.dev')).toBe(path.join(dev, '.registry'));
        expect(isDefaultGlobalScope('deltabox.dev')).toBe(false);
    });

    it('reads the extension scope from the environment', () => {
        process.env.DBX_VSCODE_SCOPE = 'deltabox.dev';
        expect(globalToolchainDir()).toBe(
            path.join(home, '.dbx', 'toolchain', 'scopes', 'deltabox.dev')
        );
    });

    it('sanitizes a scope into a single path segment', () => {
        expect(globalScopeSegment('deltabox.dev')).toBe('deltabox.dev');
        expect(globalScopeSegment('../Deltabox Dev/../x')).toBe('deltabox-dev-x');
        expect(globalScopeSegment('...')).toBe('scope');
    });
});
