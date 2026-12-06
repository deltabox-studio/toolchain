import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';

const mocks = vi.hoisted(() => ({
    horizontal: false,
    breakpoints: ['270px', '450px', '854px'] as unknown,
}));

vi.mock('vscode', () => ({
    workspace: {
        getConfiguration: () => ({
            get: (key: string, fallback: unknown) => {
                if (key === 'style.horizontal') return mocks.horizontal;
                if (key === 'style.breakpoints') return mocks.breakpoints;
                return fallback;
            },
        }),
    },
}));

import { DEFAULT_STYLE_BREAKPOINTS, homeStyleSettings } from '../src/config/index.js';

beforeEach(() => {
    mocks.horizontal = false;
    mocks.breakpoints = ['270px', '450px', '854px'];
});

describe('homeStyleSettings', () => {
    it('reads the horizontal and breakpoint settings', () => {
        expect(homeStyleSettings()).toEqual({
            horizontal: false,
            breakpoints: [...DEFAULT_STYLE_BREAKPOINTS],
        });

        mocks.horizontal = true;
        mocks.breakpoints = ['200px', '600px', '1000px'];
        expect(homeStyleSettings()).toEqual({
            horizontal: true,
            breakpoints: [200, 600, 1000],
        });
    });

    it('sorts the breakpoints and falls back when malformed', () => {
        mocks.breakpoints = ['900px', '300px', '600px'];
        expect(homeStyleSettings().breakpoints).toEqual([300, 600, 900]);

        mocks.breakpoints = ['nope', '300px', '600px'];
        expect(homeStyleSettings().breakpoints).toEqual([...DEFAULT_STYLE_BREAKPOINTS]);

        mocks.breakpoints = 'not-an-array';
        expect(homeStyleSettings().breakpoints).toEqual([...DEFAULT_STYLE_BREAKPOINTS]);
    });
});
