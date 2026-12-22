#!/usr/bin/env node
/**
 * Generate markdown template demo pages from the toolchain's own Zod config
 * schema and the demo-only extended schemas in `demo-config-schemas.ts`.
 *
 *   yarn config:demos
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { createConfigEngine } from '@deltabox/toolchain/config';
import type { ConfigSchema, GenerateMarkdownOptions } from '@deltabox/toolchain/config';
import { toolchainConfigSchema } from '@deltabox/toolchain/shared/config';

import {
    cliDocsDemoConfigSchema,
    codeDocsDemoConfigSchema,
    fetchDocsDemoConfigSchema,
} from './demo-config-schemas.js';

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const outDir = path.join(root, 'apps', 'docs', 'config', 'template-demos');
fs.mkdirSync(outDir, { recursive: true });

function generatePage(
    filename: string,
    schema: ConfigSchema,
    options: Omit<GenerateMarkdownOptions, 'combined' | 'indexFilename'>
): void {
    const engine = createConfigEngine({ schema, envPrefix: 'DBX_' });
    const files = engine.markdown.generate({
        combined: true,
        indexFilename: filename,
        ...options,
    });
    const content = files[filename] ?? Object.values(files)[0];
    if (!content) throw new Error(`No markdown generated for ${filename}`);
    fs.writeFileSync(path.join(outDir, filename), content, 'utf-8');
}

const sharedIntro = [
    'This page is generated from the toolchain config engine markdown generator.',
].join(' ');

// Default template with the official toolchain Zod schema.
generatePage(
    'config-docs.md',
    { toolchain: toolchainConfigSchema },
    {
        template: 'config-docs',
        title: 'config-docs',
        intro: sharedIntro,
    }
);

// Extended schema with fetch-docs metadata.
generatePage(
    'fetch-docs.md',
    { toolchain: fetchDocsDemoConfigSchema },
    {
        template: 'fetch-docs',
        title: 'fetch-docs',
        intro: sharedIntro,
    }
);

// Extended schema with code-docs metadata.
generatePage(
    'code-docs.md',
    { toolchain: codeDocsDemoConfigSchema },
    {
        template: 'code-docs',
        title: 'code-docs',
        intro: sharedIntro,
    }
);

// Extended schema with cli-docs metadata.
generatePage(
    'cli-docs.md',
    { toolchain: cliDocsDemoConfigSchema },
    {
        template: 'cli-docs',
        title: 'cli-docs',
        intro: sharedIntro,
    }
);

const indexEngine = createConfigEngine({ schema: { toolchain: toolchainConfigSchema } });
indexEngine.markdown.file.write({
    output: path.join(outDir, 'index.md'),
    title: 'Markdown template demos',
    body: `${sharedIntro}

- [config-docs](/config/template-demos/config-docs) — default configuration reference.
- [fetch-docs](/config/template-demos/fetch-docs) — REST/GraphQL API fetch docs with endpoint, query/variables, bodies, status codes and multi-language code tabs.
- [code-docs](/config/template-demos/code-docs) — SDK guide with package/import details, quick-start code samples, method reference, options, types and generated output examples.
- [cli-docs](/config/template-demos/cli-docs) - CLI/TUI guide with install/usage, full CLI command examples, schema-derived flags and TUI views/keybindings.

See [Markdown docs meta](/guide/config-generator/markdown-docs) for how to prepare general config meta and optional template-specific docs metadata.
`,
});

console.log(
    'Generated apps/docs/config/template-demos/{index,config-docs,fetch-docs,code-docs,cli-docs}.md'
);
