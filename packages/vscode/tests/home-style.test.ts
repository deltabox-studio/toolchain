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
    it('gives project cards a 230px minimum width', () => {
        const css = fs.readFileSync(new URL('../src/styles/home.css', import.meta.url), 'utf-8');
        expect(css).toMatch(/--dbx-project-min:\s*230px/);
        expect(css).toMatch(/\.dbx-project\s*\{[\s\S]*min-width:\s*var\(--dbx-project-min\)/);
    });

    it('fades only the switching project cards', () => {
        const css = fs.readFileSync(new URL('../src/styles/home.css', import.meta.url), 'utf-8');
        expect(css).toMatch(/@keyframes dbx-project-switch/);
        expect(css).toMatch(
            /\.dbx-project--switching\s*\{[\s\S]*animation:\s*dbx-project-switch 0\.25s/
        );
        expect(css).not.toContain('.dbx-projects--fading');
        expect(css).not.toMatch(/\.dbx-projects\s*\{[\s\S]*transition:\s*opacity/);
    });

    it('positions the project menu as a fixed portal', () => {
        const css = fs.readFileSync(
            new URL('../src/styles/component.css', import.meta.url),
            'utf-8'
        );
        expect(css).toMatch(/\.dbx-menu--portal\s*\{[\s\S]*position:\s*fixed/);
        expect(css).toMatch(/\.dbx-menu--portal\s*\{[\s\S]*z-index:\s*1000/);
    });

    it('gives quick-action buttons a 170px minimum width', () => {
        const css = fs.readFileSync(new URL('../src/styles/home.css', import.meta.url), 'utf-8');
        expect(css).toMatch(
            /\.dbx-quick-actions \.dbx-actions \.dbx-button[\s\S]*min-width:\s*170px/
        );
        expect(css).toMatch(/\.dbx-actions--primary \.dbx-button[\s\S]*min-width:\s*170px/);
    });

    it('uses a non-interactive gradient with a separate label inset', () => {
        const css = fs.readFileSync(new URL('../src/styles/home.css', import.meta.url), 'utf-8');
        expect(css).toMatch(/\.dbx-mask\s*\{[\s\S]*height:\s*100px/);
        expect(css).toMatch(/\.dbx-mask__gradient[\s\S]*pointer-events:\s*none/);
        expect(css).toMatch(/\.dbx-mask__label[\s\S]*padding:\s*10px/);
        expect(css).toContain('--dbx-mask-inset');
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
