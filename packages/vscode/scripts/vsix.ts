#!/usr/bin/env node
/**
 * Package/publish the VS Code extension.
 *
 * The only file this script mutates is the package version (temporarily), so a
 * pre-release can be built/published as a valid Marketplace semver and the
 * original `package.json` is restored afterwards, even on errors.
 *
 * Examples:
 *   tsx scripts/vsix.ts --package
 *   tsx scripts/vsix.ts --package --pre-release --marketplace
 *   tsx scripts/vsix.ts --publish --oidc --out deltabox-toolchain.vsix
 *   tsx scripts/vsix.ts --print-version --marketplace
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { resolveExtensionVersion } from './version.js';

const cwd = process.cwd();
const pkgJsonFilename = 'package.json';
const pkgJsonPath = path.resolve(cwd, pkgJsonFilename);

if (!fs.existsSync(pkgJsonPath)) {
    console.error('File not found:', pkgJsonPath);
    process.exit(1);
}

const { values: options } = parseArgs({
    args: process.argv.slice(2),
    options: {
        install: { type: 'boolean', default: false },
        marketplace: { type: 'boolean', default: false },
        oidc: { type: 'boolean', default: false },
        out: { type: 'string' },
        package: { type: 'boolean' },
        'pre-release': { type: 'boolean', default: false },
        'print-version': { type: 'boolean', default: false },
        publish: { type: 'boolean' },
        'strip-prerelease': { type: 'boolean', default: false },
        version: { type: 'string' },
    },
});

const originalContent = fs.readFileSync(pkgJsonPath, 'utf-8');
const pkgJson = JSON.parse(originalContent) as {
    name: string;
    version: string;
};
const indent = /^\{(\s)(\s+)"name":/.exec(originalContent)?.[2]?.length || 2;
const targetVersion = resolveExtensionVersion(pkgJson.version, {
    marketplace: options.marketplace,
    stripPrerelease: options['strip-prerelease'],
    version: options.version,
});

if (options['print-version']) {
    process.stdout.write(`${targetVersion}\n`);
    process.exit(0);
}

if (options.package === undefined && options.publish === undefined) {
    console.error(`Missing '--package' and/or '--publish'.`);
    process.exit(1);
}
if (options.package && options.publish) {
    console.error(`Use either '--package' or '--publish', not both.`);
    process.exit(1);
}

const output = path.resolve(cwd, options.out ?? 'deltabox-toolchain.vsix');

const versionChanged = targetVersion !== pkgJson.version;
let started = false;

try {
    if (versionChanged) {
        pkgJson.version = targetVersion;
        fs.writeFileSync(pkgJsonPath, `${JSON.stringify(pkgJson, null, indent)}\n`);
        console.log(
            `Using temporary extension version '${targetVersion}' (was '${JSON.parse(originalContent).version}').`
        );
    }

    started = true;

    if (options.publish) {
        if (!fs.existsSync(output)) {
            throw new Error(`VSIX not found: ${output}`);
        }

        console.log(`Publishing VS Code extension '${output}' to the marketplace...`);
        run(
            `npx --yes @vscode/vsce publish --packagePath ${quote(output)} --skip-duplicate` +
                `${options.oidc ? ' --oidc' : ''}${options['pre-release'] ? ' --pre-release' : ''}`
        );
    } else {
        console.log(`Building the VS Code extension...`);
        run('yarn build:extension');

        console.log(`Packaging VS Code extension '${output}'...`);
        run(
            `npx --yes @vscode/vsce package --no-dependencies --out ${quote(output)}` +
                `${options['pre-release'] ? ' --pre-release' : ''}`
        );

        if (options.install) {
            run(`code --install-extension ${quote(output)}`);
        }
    }
} catch (error) {
    console.error(
        `Failed to ${options.publish ? 'publish' : 'package'} the VS Code extension:`,
        error
    );
    process.exitCode = 1;
} finally {
    if (versionChanged) {
        fs.writeFileSync(pkgJsonPath, originalContent);
        if (started) {
            console.log(
                `Restored the package version to '${JSON.parse(originalContent).version}'.`
            );
        }
    }
}

function quote(value: string): string {
    return `"${value.replace(/"/g, '\\"')}"`;
}

function run(command: string): void {
    const result = spawnSync(command, { stdio: 'inherit', shell: true });
    if (result.status !== 0) {
        throw new Error(`Command failed (${result.status ?? 'unknown'}): ${command}`);
    }
}
