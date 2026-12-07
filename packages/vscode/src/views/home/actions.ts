/**
 * Home actions shared with the inline webview script.
 *
 * These are injected into `home.html` by `renderHomeHtml` so the action ids stay
 * checked against the `HomeAction` union (which in turn is keyed by the manifest
 * command shorthands) instead of being untyped string literals in the template.
 */

import type { HomeAction } from '../../types/index.js';

/** Actions that need a project with a `dbx.config.*` to be meaningful. */
export const HOME_SYNC_ACTIONS = [
    'syncAll',
    'syncActive',
    'syncSelected',
    'syncCheck',
    'syncTsconfig',
    'syncProject',
    'checkProject',
] as const satisfies readonly HomeAction['type'][];

/** Actions that need the Vite+ provider to be available. */
export const HOME_VITE_ACTIONS = [
    'runVite',
    'runProjectVite',
] as const satisfies readonly HomeAction['type'][];

/** One project menu entry; `separator` draws the rule between groups. */
type HomeProjectMenuItem = { separator: true } | { action: HomeAction['type']; title: string };

export const HOME_PROJECT_MENU_ITEMS = [
    { action: 'syncProject', title: 'Sync' },
    { action: 'checkProject', title: 'Check sync' },
    { action: 'generateProjectConfig', title: 'Generate config' },
    { action: 'runProjectWorkflow', title: 'Run workflow...' },
    { action: 'runProjectVite', title: 'Run Vite+...' },
    { separator: true },
    { action: 'resetProject', title: 'Reset tooling...' },
    { action: 'goToProject', title: 'Go to project' },
] as const satisfies readonly HomeProjectMenuItem[];

/** The action used by the inline Sync button in each project row. */
export const HOME_SYNC_PROJECT_ACTION = 'syncProject' satisfies HomeAction['type'];
