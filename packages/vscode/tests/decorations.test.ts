import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

vi.mock('vscode', () => ({
    EventEmitter: class {
        readonly event = () => undefined;
        fire(): void {}
        dispose(): void {}
    },
    FileDecoration: class {
        constructor(
            readonly badge?: string,
            readonly tooltip?: string,
            readonly color?: { id: string }
        ) {}
    },
    ThemeColor: class {
        constructor(readonly id: string) {}
    },
}));

import {
    MANAGED_FILE_BADGE,
    MANAGED_FILE_COLOR_ID,
    MANAGED_FILE_TOOLTIP,
    ManagedFileDecorationProvider,
} from '../src/views/decorations.js';

const dirs: string[] = [];

function tmp(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dbx-vscode-decoration-'));
    dirs.push(dir);
    return dir;
}

function writeManifest(dir: string, files: string[]): void {
    const manifest = path.join(dir, '.dbx', 'toolchain', 'manifest.json');
    fs.mkdirSync(path.dirname(manifest), { recursive: true });
    fs.writeFileSync(manifest, JSON.stringify({ files }));
}

afterEach(() => {
    for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

describe('managed file decorations', () => {
    it('uses a short badge that VS Code renders', () => {
        expect(MANAGED_FILE_BADGE.length).toBeLessThanOrEqual(2);
    });

    it('decorates managed files with the badge, tooltip and contributed color', () => {
        const root = tmp();
        writeManifest(root, ['biome.json']);
        const provider = new ManagedFileDecorationProvider({ sources: () => [{ dir: root }] });

        const managed = provider.provideFileDecoration({
            scheme: 'file',
            fsPath: path.join(root, 'biome.json'),
        } as never);
        const other = provider.provideFileDecoration({
            scheme: 'file',
            fsPath: path.join(root, 'package.json'),
        } as never);

        expect(managed).toBeDefined();
        expect(managed?.badge).toBe(MANAGED_FILE_BADGE);
        expect(managed?.tooltip).toBe(MANAGED_FILE_TOOLTIP);
        expect(managed?.color?.id).toBe(MANAGED_FILE_COLOR_ID);
        expect(other).toBeUndefined();
        provider.dispose();
    });

    it('decorates the .dbx directory that contains managed files', () => {
        const root = tmp();
        writeManifest(root, ['biome.json']);
        const provider = new ManagedFileDecorationProvider({ sources: () => [{ dir: root }] });

        const dbx = provider.provideFileDecoration({
            scheme: 'file',
            fsPath: path.join(root, '.dbx'),
        } as never);

        expect(dbx?.badge).toBe(MANAGED_FILE_BADGE);
        provider.dispose();
    });

    it('honours the decorateManagedFiles setting', () => {
        const root = tmp();
        writeManifest(root, ['biome.json']);
        const provider = new ManagedFileDecorationProvider({
            sources: () => [{ dir: root }],
            enabled: () => false,
        });

        expect(
            provider.provideFileDecoration({
                scheme: 'file',
                fsPath: path.join(root, 'biome.json'),
            } as never)
        ).toBeUndefined();
        provider.dispose();
    });
});
