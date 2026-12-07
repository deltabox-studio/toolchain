/** The public documentation site (the Home "Need help?" link). */
export const DOCS_URL = 'https://toolchain.dbx.studio';

/** How long to wait for `dbx watch --list` before falling back to the defaults. */
export const WATCH_INPUTS_TIMEOUT_MS = 30_000;

/** Matches the tsconfig sync task's "no workspaces" warning in the CLI output. */
export const NO_WORKSPACES_WARNING = /no workspace tsconfig files found/i;
