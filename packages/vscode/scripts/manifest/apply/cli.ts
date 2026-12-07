#!/usr/bin/env node
import path from 'node:path';

import { applyManifest } from './utils.js';

const filename = 'package.json';
const outputPath = path.resolve(process.cwd(), filename);
const outputPathRelative = path.relative(process.cwd(), outputPath).replace(/\\/g, '/');

try {
    const results = applyManifest(outputPath, {
        writeOptions: {
            writeFile: true,
            // Match the repository's newline-at-EOF convention so `dbx sync`
            // does not rewrite the generated manifest.
            onContent: content => (content.endsWith('\n') ? content : `${content}\n`),
        },
    });
    console.log(`Updated VS Code extension manifest ${outputPathRelative} (${results.path}).`);
} catch (e: any) {
    console.error(`Failed to update VS Code extension ${outputPathRelative}:`, e);
    process.exitCode = 1;
}
