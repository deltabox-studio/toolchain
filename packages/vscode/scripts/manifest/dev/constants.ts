/**
 * Suffixes for the local development extension shell.
 *
 * These mirror the retired dev-harness suffix constants: the dev extension keeps
 * a distinct package name/display name, plus a `deltabox.dev` identifier scope
 * and a `deltabox_dev` view container, so it can coexist with the stable build.
 */
export const DEV_EXTENSION_SUFFIX = {
    name: '-dev',
    displayName: ' (dev)',
    scope: '.dev',
    viewContainerId: '_dev',
} as const;
