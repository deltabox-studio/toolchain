/**
 * `@deltabox/toolchain` — the all-in-one umbrella API.
 *
 * Re-exports every workspace package's API plus the tooling configuration model
 * and sync runner. Consumers can import the whole surface from the root
 * (`import { defineConfig } from '@deltabox/toolchain'`) or a single
 * package via a subpath.
 */

export * as biome from '@deltabox/toolchain/biome';
export * as changelog from '@deltabox/toolchain/changelog';
export * as config from '@deltabox/toolchain/config';
export * as core from '@deltabox/toolchain/core';
export * from '@deltabox/toolchain/core';
export * as docker from '@deltabox/toolchain/docker';
export * as mcp from '@deltabox/toolchain/mcp';
export * as pack from '@deltabox/toolchain/pack';
export * as project from '@deltabox/toolchain/project';
export * as shared from '@deltabox/toolchain/shared';
export * from '@deltabox/toolchain/shared';
export * as tsconfig from '@deltabox/toolchain/tsconfig';

export * from './sync.js';
export * from './tooling.js';
export * from './versions.js';
