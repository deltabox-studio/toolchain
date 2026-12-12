import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vite-plus/test';

import { rootPackConfig } from '../scripts/root-pack.js';

const viteTypes = fileURLToPath(new URL('../dist/vite.d.ts', import.meta.url));
const sharedTypes = fileURLToPath(new URL('../dist/shared/types.d.ts', import.meta.url));

describe('published type declarations', () => {
    it('bundles the private vite-plugin-dbx declarations', () => {
        const alwaysBundle = rootPackConfig.deps?.dts?.alwaysBundle;
        expect(alwaysBundle).toBeDefined();
        const matchers = Array.isArray(alwaysBundle) ? alwaysBundle : [alwaysBundle];
        expect(matchers.some(matcher => String(matcher).includes('vite-plugin-dbx'))).toBe(true);
    });

    it.skipIf(!existsSync(viteTypes))('does not emit a bare vite-plugin-dbx import', () => {
        expect(readFileSync(viteTypes, 'utf8')).not.toMatch(/from ['"]vite-plugin-dbx/);
    });

    it.skipIf(!existsSync(sharedTypes))('does not re-export the package from itself', () => {
        expect(readFileSync(sharedTypes, 'utf8')).not.toMatch(
            /from ['"]@deltabox\/toolchain\/shared\/types/
        );
    });
});
