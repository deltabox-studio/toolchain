/** The extension settings section and command prefix. */
export const SECTION = 'deltabox.toolchain';

/** The output channel the CLI output is streamed to. */
export const OUTPUT_NAME = 'deltabox toolchain';

export const PROJECTS_VIEW_ID = 'deltabox.projects';
export const FILES_VIEW_ID = 'deltabox.files';
export const PROVIDERS_VIEW_ID = 'deltabox.providers';
export const TEMPLATES_VIEW_ID = 'deltabox.templates';
export const REGISTRIES_VIEW_ID = 'deltabox.registries';
export const ACTIONS_VIEW_ID = 'deltabox.actions';
export const HOME_VIEW_ID = 'deltabox.home';

/** The public documentation site (the Home "Need help?" link). */
export const DOCS_URL = 'https://toolchain.dbx.studio';

/** How long to wait for `dbx watch --list` before falling back to the defaults. */
export const WATCH_INPUTS_TIMEOUT_MS = 30_000;

/** Matches the tsconfig sync task's "no workspaces" warning in the CLI output. */
export const NO_WORKSPACES_WARNING = /no workspace tsconfig files found/i;
