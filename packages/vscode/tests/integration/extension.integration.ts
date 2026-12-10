import * as assert from 'node:assert/strict';

import * as vscode from 'vscode';

import pkg from '../../package.json' with { type: 'json' };

const extensionId = `${pkg.publisher}.${pkg.name}`;

suite('deltabox toolchain extension', () => {
    test('activates and registers its commands', async () => {
        const extension = vscode.extensions.getExtension(extensionId);
        assert.ok(extension, 'the extension is installed in the test host');

        await extension.activate();
        assert.ok(extension.isActive, 'the extension activates');

        const commands = await vscode.commands.getCommands(true);
        const contributed = (
            extension.packageJSON as {
                contributes?: { commands?: Array<{ command?: string }> };
            }
        ).contributes?.commands;
        assert.ok(contributed?.length, 'the extension contributes commands');
        for (const entry of contributed) {
            if (!entry.command) continue;
            assert.ok(commands.includes(entry.command), `${entry.command} is registered`);
        }
    });

    test('ships the bundled dbx CLI', async () => {
        const extension = vscode.extensions.getExtension(extensionId);
        assert.ok(extension, 'the extension is installed in the test host');

        const cli = vscode.Uri.joinPath(extension.extensionUri, 'dist', 'dbx.cjs');
        const stat = await vscode.workspace.fs.stat(cli);
        assert.ok(stat.size > 0, 'dist/dbx.cjs is bundled');
    });
});
