/**
 * Demo-only extended toolchain config schemas for the docs markdown template
 * demos. These wrap/extend the official `toolchainConfigSchema` with `docs`
 * metadata and a demo-only `docsDemo` section; they intentionally live in
 * `scripts/` and are not part of the published shared config schema.
 */

import { toolchainConfigSchema } from '@deltabox/toolchain/shared/config';

import { cliDocsMeta } from './demo-cli-docs-meta.js';
import { codeDocsMeta } from './demo-code-docs-meta.js';
import { fetchDocsMeta } from './demo-fetch-docs-meta.js';
import { docsDemoSection } from './demo-real-world-config.js';

/** Extended toolchain schema for the fetch-docs demo page. */
export const fetchDocsDemoConfigSchema = toolchainConfigSchema
    .extend({ docsDemo: docsDemoSection })
    .meta({ id: 'ToolchainConfigFetchDocsDemo', docs: fetchDocsMeta });

/** Extended toolchain schema for the code-docs demo page. */
export const codeDocsDemoConfigSchema = toolchainConfigSchema
    .extend({ docsDemo: docsDemoSection })
    .meta({ id: 'ToolchainConfigCodeDocsDemo', docs: codeDocsMeta });

/** Extended toolchain schema for the cli-docs demo page. */
export const cliDocsDemoConfigSchema = toolchainConfigSchema
    .extend({ docsDemo: docsDemoSection })
    .meta({ id: 'ToolchainConfigCliDocsDemo', docs: cliDocsMeta });
