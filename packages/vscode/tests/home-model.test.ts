import path from 'node:path';

import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';

const mocks = vi.hoisted(() => ({
    activeProject: undefined as string | undefined,
    projects: [] as Array<Record<string, unknown>>,
}));

vi.mock('vscode', () => ({
    workspace: { workspaceFolders: [] },
    window: {
        get activeTextEditor() {
            return mocks.activeProject
                ? {
                      document: {
                          uri: {
                              scheme: 'file',
                              fsPath: path.join(mocks.activeProject, 'src/a.ts'),
                          },
                      },
                  }
                : undefined;
        },
    },
}));

vi.mock('../src/core/projects.js', () => ({
    discoverProjectGroups: () => [{ projects: mocks.projects }],
    discoverProjects: () => mocks.projects,
    readProjectGraph: () => undefined,
}));

vi.mock('../src/core/managed-files.js', () => ({
    deepestProjectDir: () => mocks.activeProject,
}));

vi.mock('../src/config/index.js', () => ({
    homeStyleSettings: () => ({
        horizontal: 'auto',
        breakpoints: [300, 450, 854, 1000],
    }),
}));

import type { EnabledState } from '../src/types/index.js';
import { buildHomeModel } from '../src/views/home-actions.js';

const enabled: EnabledState = {
    config: undefined,
    current: () => ({
        enabled: true,
        globalEnabled: true,
        workspaceEnabled: true,
        source: 'setting',
    }),
    get: () => true,
    refresh: async () => {},
};

function project(dir: string): Record<string, unknown> {
    return {
        dir,
        label: path.basename(dir),
        relativePath: path.basename(dir),
        type: 'project',
        hasConfig: true,
        plugin: false,
        dependencies: [],
        trackedFiles: 0,
    };
}

beforeEach(() => {
    mocks.projects = [
        project(path.join(path.sep, 'repo', 'a')),
        project(path.join(path.sep, 'repo', 'b')),
        project(path.join(path.sep, 'repo', 'c')),
    ];
    mocks.activeProject = undefined;
});

describe('buildHomeModel active project', () => {
    it('moves the active project first and marks it', () => {
        mocks.activeProject = path.join(path.sep, 'repo', 'b');
        const model = buildHomeModel({
            providers: { list: () => [] },
            enabled,
            companion: { counterpartLabel: 'stable', available: () => true },
        });
        expect(model.projects.map(item => item.dir)).toEqual([
            path.join(path.sep, 'repo', 'b'),
            path.join(path.sep, 'repo', 'a'),
            path.join(path.sep, 'repo', 'c'),
        ]);
        expect(model.projects[0]?.active).toBe(true);
    });

    it('restores the previous order when the active project changes', () => {
        mocks.activeProject = path.join(path.sep, 'repo', 'b');
        buildHomeModel({
            providers: { list: () => [] },
            enabled,
            companion: { counterpartLabel: 'stable', available: () => true },
        });
        mocks.activeProject = path.join(path.sep, 'repo', 'c');
        const model = buildHomeModel({
            providers: { list: () => [] },
            enabled,
            companion: { counterpartLabel: 'stable', available: () => true },
        });
        expect(model.projects.map(item => item.dir)).toEqual([
            path.join(path.sep, 'repo', 'c'),
            path.join(path.sep, 'repo', 'a'),
            path.join(path.sep, 'repo', 'b'),
        ]);
    });

    it('keeps the original order without an active editor', () => {
        const model = buildHomeModel({
            providers: { list: () => [] },
            enabled,
            companion: { counterpartLabel: 'stable', available: () => true },
        });
        expect(model.projects.map(item => item.dir)).toEqual([
            path.join(path.sep, 'repo', 'a'),
            path.join(path.sep, 'repo', 'b'),
            path.join(path.sep, 'repo', 'c'),
        ]);
        expect(model.projects.some(item => item.active)).toBe(false);
    });
});
