import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { describe, expect, it, vi } from 'vite-plus/test';

import { MANIFEST_DIR, writeManifest } from '../src/manifest.js';
import { resetGlobalToolchain, resetProjects, resetToolchain } from '../src/reset.js';

function tmp(): string {
    return fs.mkdtempSync(path.join(os.tmpdir(), 'dbx-reset-'));
}

describe('resetToolchain', () => {
    it('skips a manifest entry that is now a directory', () => {
        const cwd = tmp();
        fs.mkdirSync(path.join(cwd, 'a.txt'));
        writeManifest(cwd, ['a.txt'], undefined, { 'a.txt': 'created' });
        const result = resetToolchain({ cwd });
        expect(result.skipped).toContain('a.txt');
        expect(result.removed).not.toContain('a.txt');
        expect(fs.statSync(path.join(cwd, 'a.txt')).isDirectory()).toBe(true);
    });

    it('runs the restore hook before removing the manifest', () => {
        const cwd = tmp();
        fs.writeFileSync(path.join(cwd, 'a.txt'), 'a');
        writeManifest(cwd, ['a.txt'], undefined, { 'a.txt': 'created' });
        const seen: boolean[] = [];
        const result = resetToolchain({
            cwd,
            restore: () => {
                // The manifest still exists while the hook runs.
                seen.push(fs.existsSync(path.join(cwd, MANIFEST_DIR)));
                return ['tsconfig.base.json'];
            },
        });
        expect(seen).toEqual([true]);
        expect(result.restored).toEqual(['tsconfig.base.json']);
        expect(result.removed).toEqual(['a.txt', `${MANIFEST_DIR}/`]);
        expect(fs.existsSync(path.join(cwd, MANIFEST_DIR))).toBe(false);
    });

    it('keeps adopted files that predate dbx', () => {
        const cwd = tmp();
        fs.writeFileSync(path.join(cwd, 'package.json'), '{"name":"x"}\n');
        fs.writeFileSync(path.join(cwd, 'a.txt'), 'a');
        writeManifest(cwd, ['package.json', 'a.txt'], undefined, {
            'package.json': 'adopted',
            'a.txt': 'created',
        });
        const result = resetToolchain({ cwd });
        expect(result.removed).toEqual(['a.txt', `${MANIFEST_DIR}/`]);
        expect(fs.existsSync(path.join(cwd, 'package.json'))).toBe(true);
        expect(fs.existsSync(path.join(cwd, 'a.txt'))).toBe(false);
    });

    it('skips the restore hook when the manifest is kept', () => {
        const cwd = tmp();
        writeManifest(cwd, []);
        const calls: string[] = [];
        resetToolchain({ cwd, generated: true, restore: dir => (calls.push(dir), []) });
        expect(calls).toEqual([]);
    });

    it('keeps files listed in a legacy manifest without origins', () => {
        const cwd = tmp();
        fs.writeFileSync(path.join(cwd, 'package.json'), '{"name":"x"}\n');
        // Pre-`origins` manifest: writeManifest with no origin map.
        writeManifest(cwd, ['package.json']);
        const result = resetToolchain({ cwd });
        expect(result.removed).toEqual([`${MANIFEST_DIR}/`]);
        expect(fs.existsSync(path.join(cwd, 'package.json'))).toBe(true);
    });

    it('never removes a manifest entry that escapes the project root', () => {
        const parent = tmp();
        const cwd = path.join(parent, 'project');
        fs.mkdirSync(cwd);
        fs.writeFileSync(path.join(parent, 'outside.txt'), 'keep me');
        writeManifest(cwd, ['../outside.txt'], undefined, { '../outside.txt': 'created' });
        const result = resetToolchain({ cwd });
        expect(result.removed).toEqual([`${MANIFEST_DIR}/`]);
        expect(result.skipped).toEqual(['../outside.txt']);
        expect(fs.readFileSync(path.join(parent, 'outside.txt'), 'utf-8')).toBe('keep me');
    });

    it('preserves project registries while removing generated manifest state', () => {
        const cwd = tmp();
        writeManifest(cwd, []);
        fs.writeFileSync(
            path.join(cwd, MANIFEST_DIR, 'registries.json'),
            '{"providers":["./providers"]}\n'
        );
        fs.mkdirSync(path.join(cwd, MANIFEST_DIR, '.registry/providers'), { recursive: true });
        fs.writeFileSync(
            path.join(cwd, MANIFEST_DIR, '.registry/providers/providers.json'),
            '[]\n'
        );
        const result = resetToolchain({ cwd });
        expect(result.removed).toEqual([
            `${MANIFEST_DIR}/manifest.json`,
            `${MANIFEST_DIR}/timestamps.json`,
        ]);
        expect(fs.existsSync(path.join(cwd, MANIFEST_DIR, 'manifest.json'))).toBe(false);
        expect(fs.existsSync(path.join(cwd, MANIFEST_DIR, 'timestamps.json'))).toBe(false);
        expect(fs.readFileSync(path.join(cwd, MANIFEST_DIR, 'registries.json'), 'utf-8')).toBe(
            '{"providers":["./providers"]}\n'
        );
        expect(
            fs.existsSync(path.join(cwd, MANIFEST_DIR, '.registry/providers/providers.json'))
        ).toBe(true);
    });

    it('forwards the hook and dry-run flag per project', () => {
        const cwd = tmp();
        writeManifest(cwd, []);
        const calls: boolean[] = [];
        const result = resetProjects({
            root: cwd,
            dryRun: true,
            restore: (_dir, { dryRun }) => (calls.push(dryRun), ['x.json']),
        });
        expect(calls).toEqual([true]);
        expect(result.results[0]?.restored).toEqual(['x.json']);
        expect(fs.existsSync(path.join(cwd, MANIFEST_DIR))).toBe(true);
    });
});

describe('resetGlobalToolchain', () => {
    it('removes only the requested scope', () => {
        const home = tmp();
        const spy = vi.spyOn(os, 'homedir').mockReturnValue(home);
        try {
            const stable = path.join(home, '.dbx', 'toolchain');
            const dev = path.join(stable, 'scopes', 'deltabox.dev');
            fs.mkdirSync(path.join(stable, 'cli'), { recursive: true });
            fs.writeFileSync(path.join(stable, 'cli', 'config.json'), '{}\n');
            fs.mkdirSync(path.join(dev, 'cli'), { recursive: true });
            fs.writeFileSync(path.join(dev, 'cli', 'config.json'), '{}\n');

            const result = resetGlobalToolchain({ scope: 'deltabox.dev' });
            expect(result.removed).toEqual([dev]);
            expect(fs.existsSync(dev)).toBe(false);
            expect(fs.existsSync(path.join(stable, 'cli', 'config.json'))).toBe(true);
        } finally {
            spy.mockRestore();
        }
    });

    it('keeps dev scopes when resetting the stable global state', () => {
        const home = tmp();
        const spy = vi.spyOn(os, 'homedir').mockReturnValue(home);
        try {
            const stable = path.join(home, '.dbx', 'toolchain');
            const dev = path.join(stable, 'scopes', 'deltabox.dev');
            fs.mkdirSync(path.join(stable, 'cli'), { recursive: true });
            fs.writeFileSync(path.join(stable, 'cli', 'config.json'), '{}\n');
            fs.mkdirSync(path.join(stable, '.registry'), { recursive: true });
            fs.writeFileSync(path.join(stable, '.registry', 'sources.json'), '[]\n');
            fs.mkdirSync(dev, { recursive: true });

            const result = resetGlobalToolchain();
            expect(result.removed).toEqual([
                path.join(stable, '.registry'),
                path.join(stable, 'cli'),
            ]);
            expect(fs.existsSync(dev)).toBe(true);
        } finally {
            spy.mockRestore();
        }
    });

    it('reports a dry run without deleting', () => {
        const home = tmp();
        const spy = vi.spyOn(os, 'homedir').mockReturnValue(home);
        try {
            const dev = path.join(home, '.dbx', 'toolchain', 'scopes', 'deltabox.dev');
            fs.mkdirSync(dev, { recursive: true });

            const result = resetGlobalToolchain({ scope: 'deltabox.dev', dryRun: true });
            expect(result.removed).toEqual([dev]);
            expect(fs.existsSync(dev)).toBe(true);
        } finally {
            spy.mockRestore();
        }
    });

    it('is also available from resetProjects', () => {
        const home = tmp();
        const spy = vi.spyOn(os, 'homedir').mockReturnValue(home);
        try {
            const cwd = tmp();
            writeManifest(cwd, []);
            const dev = path.join(home, '.dbx', 'toolchain', 'scopes', 'deltabox.dev');
            fs.mkdirSync(dev, { recursive: true });

            const result = resetProjects({ root: cwd, global: true, vscodeScope: 'deltabox.dev' });
            expect(result.global?.removed).toEqual([dev]);
            expect(fs.existsSync(dev)).toBe(false);
        } finally {
            spy.mockRestore();
        }
    });
});
