import fs from 'node:fs';

import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';

const mocks = vi.hoisted(() => ({
    horizontal: 'auto' as unknown,
    breakpoints: [300, 450, 854, 1000] as unknown,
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
    mocks.horizontal = 'auto';
    mocks.breakpoints = [300, 450, 854, 1000];
});

describe('homeStyleSettings', () => {
    it('measures the expanded mask instead of hardcoding its inset', () => {
        const css = fs.readFileSync(new URL('../src/styles/home.css', import.meta.url), 'utf-8');
        expect(css).not.toMatch(/padding-bottom:\s*100px/);
        expect(css).toContain('--dbx-mask-height');
        expect(css).toMatch(/\.dbx-quick-actions--expanded \.dbx-actions[\s\S]*padding-bottom/);
    });

    it('reads the horizontal and breakpoint settings', () => {
        expect(homeStyleSettings()).toEqual({
            horizontal: 'auto',
            breakpoints: [...DEFAULT_STYLE_BREAKPOINTS],
        });

        mocks.horizontal = true;
        mocks.breakpoints = [200, 600, 1000, 1400];
        expect(homeStyleSettings()).toEqual({
            horizontal: true,
            breakpoints: [200, 600, 1000, 1400],
        });

        mocks.horizontal = 'nope';
        expect(homeStyleSettings().horizontal).toBe('auto');
    });

    it('sorts the breakpoints and falls back when malformed', () => {
        mocks.breakpoints = [1200, 300, 800, 600];
        expect(homeStyleSettings().breakpoints).toEqual([300, 600, 800, 1200]);

        mocks.breakpoints = [300, 600, 800];
        expect(homeStyleSettings().breakpoints).toEqual([...DEFAULT_STYLE_BREAKPOINTS]);

        mocks.breakpoints = ['nope', 300, 600, 800];
        expect(homeStyleSettings().breakpoints).toEqual([...DEFAULT_STYLE_BREAKPOINTS]);

        mocks.breakpoints = 'not-an-array';
        expect(homeStyleSettings().breakpoints).toEqual([...DEFAULT_STYLE_BREAKPOINTS]);
    });
});
