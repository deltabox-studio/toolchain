import { randomBytes } from 'node:crypto';

import type * as vscode from 'vscode';

import { extensionManifest } from '../../manifest/index.js';
import type { ExtensionCommandId, HomeAction, HomeModel } from '../../types/index.js';
import { replaceStringTokens } from '../../utils/strings.js';
import {
    HOME_PROJECT_MENU_ITEMS,
    HOME_SYNC_ACTIONS,
    HOME_SYNC_PROJECT_ACTION,
    HOME_VITE_ACTIONS,
} from './actions.js';
import homeHtml from './home.html';

/** Actions that carry a project directory. */
const DIR_ACTIONS = new Set<HomeAction['type']>([
    'syncProject',
    'checkProject',
    'generateProjectConfig',
    'resetProject',
    'runProjectWorkflow',
    'runProjectVite',
    'goToProject',
]);

/** Actions that carry no payload. */
const SIMPLE_ACTIONS = new Set<HomeAction['type']>([
    'ready',
    'syncAll',
    'syncActive',
    'syncSelected',
    'syncCheck',
    'syncTsconfig',
    'fmt',
    'lint',
    'scaffold',
    'refresh',
    'generateConfigs',
    'runWorkflow',
    'migrate',
    'installMcp',
    'installSkills',
    'resetToolchain',
    'actions',
    'toggle',
    'toggleToolchain',
    'toggleGlobal',
    'toggleWorkspace',
    'runVite',
    'runProviderCommand',
    'createVite',
    'chooseDbxSource',
    'refreshFiles',
    'addProvider',
    'refreshProviders',
    'refreshTemplates',
    'registryNew',
    'registryRemove',
    'selectVersion',
    'templateAdd',
    'templateRemove',
    'openDocs',
    'openSettings',
    'manageQuickActions',
]);

/** The stylesheets every view links, in cascade order. */
const STYLE_PLACEHOLDERS = [
    ['DBX_STYLE_TOKENS', 'tokens.css'],
    ['DBX_STYLE_COMMON', 'common.css'],
    ['DBX_STYLE_COMPONENT', 'component.css'],
    ['DBX_STYLE_HOME', 'home.css'],
] as const;

export interface HomeHtmlOptions {
    nonce: string;
    cspSource: string;
    /** Resolve a stylesheet file name to a webview URI. */
    styleUri: (file: string) => string;
}

/**
 * Fill the HTML template's placeholders. Kept pure so the template, CSP and
 * stylesheet links can be tested without a VS Code webview.
 */
export function renderHomeHtml({ nonce, cspSource, styleUri }: HomeHtmlOptions): string {
    const csp = [
        `default-src 'none'`,
        // The linked stylesheets need `cspSource`; the layout script also
        // sets CSS variables through `element.style`, which needs inline.
        `style-src ${cspSource} 'unsafe-inline'`,
        `script-src 'nonce-${nonce}'`,
    ].join('; ');
    const replacements: Record<string, string> = {
        DBX_NONCE: nonce,
        DBX_CSP: csp,
        DBX_HOME_SYNC_ACTIONS: JSON.stringify(HOME_SYNC_ACTIONS),
        DBX_HOME_VITE_ACTIONS: JSON.stringify(HOME_VITE_ACTIONS),
        DBX_HOME_PROJECT_MENU_ITEMS: JSON.stringify(HOME_PROJECT_MENU_ITEMS),
        DBX_HOME_SYNC_PROJECT_ACTION: JSON.stringify(HOME_SYNC_PROJECT_ACTION),
    };
    for (const [placeholder, file] of STYLE_PLACEHOLDERS) {
        replacements[placeholder] = styleUri(file);
    }
    return replaceStringTokens(homeHtml, replacements);
}

/** Validate a message from the webview before acting on it. */
export function parseHomeAction(value: unknown): HomeAction | undefined {
    if (typeof value !== 'object' || value === null) return undefined;
    const record = value as Record<string, unknown>;
    const type = record.type;
    if (typeof type !== 'string') return undefined;
    if (SIMPLE_ACTIONS.has(type as HomeAction['type'])) {
        return { type } as HomeAction;
    }
    if (DIR_ACTIONS.has(type as HomeAction['type'])) {
        const dir = record.dir;
        if (typeof dir !== 'string' || !dir) return undefined;
        return { type, dir } as HomeAction;
    }
    if (type === 'runCommand' && isCommandId(record.command)) {
        return { type, command: record.command };
    }
    if (
        type === 'setHorizontal' &&
        (typeof record.value === 'boolean' || record.value === 'auto')
    ) {
        return { type, value: record.value };
    }
    return undefined;
}

/** Whether a webview-provided value is a full command id from the manifest. */
function isCommandId(value: unknown): value is ExtensionCommandId {
    const commandIds: readonly string[] = extensionManifest.ctx.meta.commandIds;
    return typeof value === 'string' && commandIds.includes(value);
}

/** A compact, theme-aware Home dashboard shown above the Projects tree. */
export class HomeViewProvider implements vscode.WebviewViewProvider {
    private view?: vscode.WebviewView;

    constructor(
        private readonly extensionUri: vscode.Uri,
        private readonly getModel: () => HomeModel,
        private readonly onAction: (action: HomeAction) => void | Promise<void>
    ) {}

    resolveWebviewView(view: vscode.WebviewView): void {
        this.view = view;
        view.webview.options = { enableScripts: true, localResourceRoots: [this.extensionUri] };
        view.webview.html = this.html(view.webview);
        view.onDidChangeVisibility(() => {
            if (view.visible) this.refresh();
        });
        view.webview.onDidReceiveMessage(async (message: unknown) => {
            const action = parseHomeAction(message);
            if (!action) return;
            if (action.type === 'ready') {
                this.refresh();
                return;
            }
            // Only act on a project the dashboard actually listed.
            if (
                'dir' in action &&
                !this.getModel().projects.some(project => project.dir === action.dir)
            ) {
                return;
            }
            try {
                await this.onAction(action);
            } finally {
                void view.webview.postMessage({ type: 'done' });
            }
        });
    }

    refresh(): void {
        void this.view?.webview.postMessage({ type: 'model', model: this.getModel() });
    }

    private html(webview: vscode.Webview): string {
        const stylesPath = `${this.extensionUri.path.replace(/\/$/, '')}/dist/styles`;
        return renderHomeHtml({
            nonce: getNonce(),
            cspSource: webview.cspSource,
            styleUri: file =>
                webview
                    .asWebviewUri(this.extensionUri.with({ path: `${stylesPath}/${file}` }))
                    .toString(),
        });
    }
}

function getNonce(): string {
    return randomBytes(16).toString('hex');
}
