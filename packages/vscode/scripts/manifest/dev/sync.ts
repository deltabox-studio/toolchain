#!/usr/bin/env node
/**
 * Regenerate the local development extension shell
 * (`packages/vscode/dev/package.json`) from the real extension manifest.
 *
 * The dev shell is not hand-maintained: it is the same manifest generated with
 * the dev package name/display name, identifier scope and view-container
 * overrides, so its contributions stay aligned with the dev build (see
 * `MANIFEST_EXT_*`).
 *
 * Usage:
 *   yarn apply:manifest:dev:sync
 *   yarn apply:manifest:dev:sync --check
 *   yarn apply:manifest:dev:sync --out path/to/package.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { applyManifest } from '../apply/utils.js';
import { DEV_EXTENSION_SUFFIX } from './constants.js';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const basePackagePath = path.resolve(scriptDir, '../../../package.json');
const defaultOutPath = path.resolve(scriptDir, '../../../dev/package.json');

const { values } = parseArgs({
    options: {
        check: { type: 'boolean', default: false },
        out: { type: 'string' },
    },
});

const outPath = values.out ? path.resolve(process.cwd(), values.out) : defaultOutPath;
const base = JSON.parse(fs.readFileSync(basePackagePath, 'utf8')) as {
    name: string;
    displayName?: string;
    publisher: string;
};

const overrides = {
    name: `${base.name}${DEV_EXTENSION_SUFFIX.name}`,
    displayName: `${base.displayName ?? base.name}${DEV_EXTENSION_SUFFIX.displayName}`,
    // Keep the real publisher id (the Marketplace rejects `deltabox.dev`), but
    // scope commands/settings/colors to `deltabox.dev` and give the view
    // container the historic `deltabox_dev` id.
    scope: `${base.publisher}${DEV_EXTENSION_SUFFIX.scope}`,
    viewContainerId: `${base.publisher}${DEV_EXTENSION_SUFFIX.viewContainerId}`,
};

const results = applyManifest(outPath, {
    overrides,
    writeOptions: {
        writeFile: !values.check,
        // Match the repository's newline-at-EOF convention so `dbx sync --check`
        // and git do not see a spurious rewrite.
        onContent: content => (content.endsWith('\n') ? content : `${content}\n`),
    },
});

if (values.check) {
    const current = fs.existsSync(outPath) ? fs.readFileSync(outPath, 'utf8') : '';
    if (current !== results.content) {
        console.error(`The dev extension manifest is out of date: ${outPath}`);
        console.error(`Run 'yarn apply:manifest:dev:sync' to regenerate it.`);
        process.exitCode = 1;
    } else {
        console.log(`Dev extension manifest is up to date: ${outPath}`);
    }
} else {
    // The dev shell is packaged from its own directory, so it needs the same
    // icon resources as the real extension.
    if (outPath === defaultOutPath) {
        const target = path.dirname(outPath);
        const resources = path.resolve(scriptDir, '../../../resources');
        if (fs.existsSync(resources)) {
            fs.cpSync(resources, path.resolve(target, 'resources'), { recursive: true });
        }
        for (const file of ['LICENSE', 'README.md', 'CHANGELOG.md']) {
            const source = path.resolve(scriptDir, '../../../', file);
            if (fs.existsSync(source)) fs.copyFileSync(source, path.resolve(target, file));
        }
    }
    console.log(`Updated dev extension manifest: ${outPath}`);
}
