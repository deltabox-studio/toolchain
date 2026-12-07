import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it } from 'vite-plus/test';

import { setConfigSelection } from '../src/cli/config-selection.js';
import { loadContext } from '../src/cli/context.js';

function tmp(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dbx-context-'));
    // Mark it as a repo root so config inheritance never walks above the test.
    fs.mkdirSync(path.join(dir, '.git'));
    return dir;
}

function writeBrokenConfig(cwd: string): void {
    fs.writeFileSync(
        path.join(cwd, 'dbx.config.ts'),
        ['// a config that fails to import', 'throw new Error("broken config");', ''].join('\n')
    );
}

describe('loadContext strict mode', () => {
    afterEach(() => {
        setConfigSelection({});
    });

    it('tolerates a broken config by default and records the error', async () => {
        const cwd = tmp();
        writeBrokenConfig(cwd);

        const loaded = await loadContext(cwd);

        expect(loaded.managed).toBe(false);
        expect(loaded.error).toMatch(/broken config/);
    });

    it('throws a broken config when strict is selected', async () => {
        const cwd = tmp();
        writeBrokenConfig(cwd);
        setConfigSelection({ strict: true });

        await expect(loadContext(cwd)).rejects.toThrow(/broken config/);
    });
});
