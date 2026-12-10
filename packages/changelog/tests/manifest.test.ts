import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { describe, expect, it } from 'vite-plus/test';

import { syncManifestVersions } from '../src/utils/manifest.js';

function tmp(): string {
    return fs.mkdtempSync(path.join(os.tmpdir(), 'dbx-manifest-versions-'));
}

function writeJson(file: string, value: unknown): void {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, `${JSON.stringify(value, null, 4)}\n`, 'utf8');
}

function project(): string {
    const root = tmp();
    writeJson(path.join(root, 'package.json'), {
        name: '@deltabox/toolchain',
        version: '2.0.0',
        workspaces: ['packages/*'],
    });
    writeJson(path.join(root, 'packages', 'vscode', 'package.json'), {
        name: 'toolchain-vscode',
        version: '1.5.0',
    });
    writeJson(path.join(root, '.dbx', 'toolchain', 'manifest.json'), {
        files: ['a.txt'],
        origins: { 'a.txt': 'created' },
        versions: { dbx: '1.0.0', vscode: '1.0.0' },
    });
    writeJson(path.join(root, 'packages', 'vscode', '.dbx', 'toolchain', 'manifest.json'), {
        files: [],
        versions: { dbx: '1.0.0', vscode: '1.0.0' },
    });
    return root;
}

describe('syncManifestVersions', () => {
    it('updates the dbx and VS Code versions while preserving the manifest', () => {
        const root = project();

        syncManifestVersions(root);

        const manifest = JSON.parse(
            fs.readFileSync(path.join(root, '.dbx', 'toolchain', 'manifest.json'), 'utf8')
        ) as Record<string, unknown>;
        expect(manifest.versions).toEqual({ dbx: '2.0.0', vscode: '1.5.0' });
        expect(manifest.files).toEqual(['a.txt']);
        expect(manifest.origins).toEqual({ 'a.txt': 'created' });

        const workspaceManifest = JSON.parse(
            fs.readFileSync(
                path.join(root, 'packages', 'vscode', '.dbx', 'toolchain', 'manifest.json'),
                'utf8'
            )
        ) as Record<string, unknown>;
        expect(workspaceManifest.versions).toEqual({ dbx: '2.0.0', vscode: '1.5.0' });
    });

    it('does nothing when the manifest or the toolchain packages are absent', () => {
        const root = tmp();
        writeJson(path.join(root, 'package.json'), {
            name: 'consumer',
            version: '1.0.0',
            workspaces: ['packages/*'],
        });

        expect(() => syncManifestVersions(root)).not.toThrow();
        expect(fs.existsSync(path.join(root, '.dbx', 'toolchain', 'manifest.json'))).toBe(false);
    });
});
