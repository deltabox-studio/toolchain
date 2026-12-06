import { randomBytes } from 'node:crypto';

import type * as vscode from 'vscode';

import type { HomeAction, HomeModel } from '../types/index.js';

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
]);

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
    if (
        type === 'setHorizontal' &&
        (typeof record.value === 'boolean' || record.value === 'auto')
    ) {
        return { type, value: record.value };
    }
    return undefined;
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
        const nonce = getNonce();
        const csp = [
            `default-src 'none'`,
            `style-src ${webview.cspSource} 'unsafe-inline'`,
            `script-src 'nonce-${nonce}'`,
        ].join('; ');

        return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="${csp}">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>deltabox toolchain</title>
  <style>
    :root { color-scheme: light dark; }
    * { box-sizing: border-box; }
    [hidden] { display: none !important; }
    body {
      margin: 0;
      padding: 10px 10px 16px;
      color: var(--vscode-foreground);
      background: var(--vscode-sideBar-background);
      font-family: var(--vscode-font-family);
      font-size: var(--vscode-font-size);
    }
    .docsLink { margin:0 1px 4px; font-size:11px; }
    .lastSync { margin:0 1px 8px; color:var(--vscode-descriptionForeground); font-size:11px; }
    .status {
      display:flex; align-items:center; gap:7px; margin:0 0 12px; padding:8px 9px;
      border:1px solid var(--vscode-panel-border); border-radius:7px;
      background:var(--vscode-sideBarSectionHeader-background);
    }
    .dot { width:8px; height:8px; border-radius:50%; background:var(--vscode-testing-iconPassed); }
    .dot.off { background:var(--vscode-descriptionForeground); }
    .statusText { flex:1; font-weight:600; }
    .autoSync { position:relative; margin:-4px 0 12px; }
    .autoSync > button { display:block; width:100%; }
    #toggleToolchain { display:block; width:100%; margin:-4px 0 12px; }
    #toggleToolchain.toolchainOn {
      color:var(--vscode-button-foreground); background:var(--vscode-button-background);
      border-color:var(--vscode-button-border, transparent);
    }
    #toggleToolchain.toolchainOn:hover { background:var(--vscode-button-hoverBackground); }
    #toggleToolchain.toolchainOff {
      color:var(--vscode-errorForeground, #f48771);
      background:var(--vscode-inputValidation-errorBackground, #5a1d1d);
      border-color:var(--vscode-inputValidation-errorBorder, #be1100);
    }
    #toggleToolchain.toolchainOff:hover { filter:brightness(1.15); }
    .muted { color:var(--vscode-descriptionForeground); font-size:11px; }
    .homeShell { width:100%; max-width:1500px; margin:0 auto; overflow-x:hidden; }
    .homePanels { display:flex; flex-direction:column; min-width:0; }
    .homePanels.horizontal { flex-direction:row; align-items:flex-start; flex-wrap:wrap; gap:16px; }
    .homePanel { min-width:0; }
    .homePanels.horizontal .homePanel { flex:1 1 340px; }
    .section { margin-top:15px; }
    .sectionHead { display:flex; align-items:center; justify-content:space-between; margin:0 1px 8px; }
    h2 { margin:0; text-transform:uppercase; letter-spacing:.07em; font-size:10px; font-weight:700; color:var(--vscode-descriptionForeground); }
    .actions, .projectList {
      display:grid;
      grid-template-columns:repeat(
        auto-fit,
        minmax(max(200px, calc(100% / var(--dbx-columns, 1) - 7px)), 1fr)
      );
      grid-auto-columns:minmax(200px, 1fr);
      gap:7px;
    }
    .actionsPrimary { margin-bottom:7px; }
    .quickActionsWrap { position:relative; min-width:0; }
    .quickActionsWrap .actions { max-height:var(--dbx-clip-height, 300px); overflow:hidden; }
    .quickActionsWrap.expanded .actions { max-height:none; overflow:visible; }
    button {
      position:relative; overflow:hidden;
      min-height:30px; padding:6px 8px; border:1px solid var(--vscode-button-border, transparent);
      border-radius:5px; color:var(--vscode-button-foreground); background:var(--vscode-button-background);
      font:inherit; font-size:11px; font-weight:600; cursor:pointer;
    }
    .actions button, .moreActions button, .autoSync > button, #toggleToolchain, #moreActions { min-width:200px; }
    #moreActions { width:100%; }
    .appearanceRow {
      display:flex; align-items:center; justify-content:space-between; gap:12px;
      padding:8px 9px; border:1px solid var(--vscode-panel-border); border-radius:6px;
      background:var(--vscode-editor-background);
    }
    .appearanceRow select {
      min-width:120px; padding:3px 6px; color:var(--vscode-dropdown-foreground);
      background:var(--vscode-dropdown-background); border:1px solid var(--vscode-dropdown-border, transparent);
      border-radius:4px; font:inherit; font-size:11px;
    }
    button:hover { background:var(--vscode-button-hoverBackground); }
    button:disabled { opacity:.5; cursor:not-allowed; }
    button:disabled:hover { background:var(--vscode-button-background); }
    button.secondary { color:var(--vscode-foreground); background:var(--vscode-button-secondaryBackground); }
    button.secondary:hover { background:var(--vscode-button-secondaryHoverBackground); }
    button.secondary:disabled:hover { background:var(--vscode-button-secondaryBackground); }
    /* Indeterminate loading bar: a 50%-wide bar sweeping across the button's
       bottom edge until the action completes. */
    button.loading { cursor:progress; }
    button.loading::after {
      content:''; position:absolute; left:0; bottom:0; height:1.5px; width:50%;
      background:var(--vscode-button-background);
      animation:dbx-progress 1.1s linear infinite;
    }
    /* On a primary button the bar would match the button, so use white. */
    button:not(.secondary).loading::after { background:#ffffff; }
    @keyframes dbx-progress {
      0% { transform:translateX(-100%); }
      100% { transform:translateX(200%); }
    }
    .accordion {
      width:100%; display:flex; align-items:center; justify-content:space-between; text-align:left;
      color:var(--vscode-foreground); background:var(--vscode-button-secondaryBackground);
    }
    .accordion:hover { background:var(--vscode-button-secondaryHoverBackground); }
    .accordion .chev { transition:transform .12s ease; }
    .accordion.open .chev { transform:rotate(180deg); }
    .moreActions { display:flex; flex-direction:column; gap:6px; margin-top:7px; }
    .moreActions button { width:100%; text-align:left; display:flex; align-items:center; gap:7px; }
    /* Prefix action buttons with an outline play glyph (like the Providers
       command items) so they read as actions, not as the header card. */
    .moreActions button::before {
      content:'\u25B7'; flex:none; width:1em; display:inline-flex; align-items:center;
      justify-content:center; font-size:12px; line-height:1; opacity:.9;
    }
    .projectListWrap { position:relative; min-width:0; }
    .projectList { max-height:var(--dbx-clip-height, 300px); overflow:hidden; }
    .projectListWrap.expanded .projectList { max-height:none; overflow:visible; }
    .projectListWrap.expanded .showMore { opacity:0; pointer-events:none; }
    .projectListWrap.expanded:hover .showMore { opacity:1; pointer-events:auto; }
    .project {
      position:relative; display:flex; flex-direction:column; padding:0; overflow:hidden;
      border:1px solid var(--vscode-panel-border); border-radius:6px;
      background:var(--vscode-editor-background); min-width:200px;
    }
    .projectMain { position:relative; display:flex; align-items:center; gap:9px; padding:8px 9px; min-width:0; }
    .projectIcon { color:var(--vscode-textLink-foreground); font-size:14px; flex:none; }
    .projectInfo { min-width:0; flex:1; }
    .projectName { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-weight:600; }
    .projectMeta { margin-top:2px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:var(--vscode-descriptionForeground); font-size:10px; }
    .projectSync { margin-top:2px; color:var(--vscode-descriptionForeground); font-size:10px; }
    .projectMain button { flex:none; min-height:26px; padding:3px 8px; }
    .projectFooter {
      display:flex; align-items:center; gap:6px; padding:5px 9px;
      border-top:1px solid var(--vscode-panel-border);
      color:var(--vscode-textLink-foreground); background:var(--vscode-sideBarSectionHeader-background);
      font-size:10px; font-weight:600;
    }
    .projectFooter::before { content:''; width:6px; height:6px; border-radius:50%; background:var(--vscode-textLink-foreground); }
    .showMore {
      position:absolute; left:0; right:0; bottom:0; width:100%; height:100px; min-height:100px; min-width:0;
      display:flex; align-items:flex-end; justify-content:center; padding:0 0 10px;
      border:0; border-radius:0 0 6px 6px; cursor:pointer;
      color:var(--vscode-textLink-foreground);
      background:linear-gradient(to bottom, transparent, var(--vscode-sideBar-background) 82%);
      font-weight:600;
    }
    .showMore:hover { background:linear-gradient(to bottom, transparent, var(--vscode-sideBar-background) 82%); }
    .menuBtn { flex:none; min-width:24px; min-height:26px; padding:0 4px; font-size:14px; line-height:1; }
    .menu {
      position:absolute; top:calc(100% - 4px); right:6px; z-index:10; min-width:170px;
      display:flex; flex-direction:column; padding:4px; gap:2px;
      border:1px solid var(--vscode-menu-border, var(--vscode-panel-border)); border-radius:6px;
      background:var(--vscode-menu-background, var(--vscode-editor-background));
      box-shadow:0 2px 8px var(--vscode-widget-shadow, rgba(0,0,0,.35));
    }
    .menu button {
      width:100%; text-align:left; min-height:26px;
      color:var(--vscode-menu-foreground, var(--vscode-foreground));
      background:transparent; border:1px solid transparent; font-weight:500;
    }
    .menu button:hover { background:var(--vscode-menu-selectionBackground, var(--vscode-list-hoverBackground)); color:var(--vscode-menu-selectionForeground, var(--vscode-foreground)); }
    .menu .sep { height:1px; margin:3px 2px; background:var(--vscode-menu-separatorBackground, var(--vscode-panel-border)); }
    .empty {
      padding:12px; border:1px dashed var(--vscode-panel-border); border-radius:6px;
      color:var(--vscode-descriptionForeground); line-height:1.45;
    }
    .empty button { margin-top:9px; width:100%; }
    .footer { margin-top:16px; padding-top:8px; border-top:1px solid var(--vscode-panel-border); color:var(--vscode-descriptionForeground); font-size:10px; line-height:1.45; }
    .link { color:var(--vscode-textLink-foreground); cursor:pointer; text-decoration:none; }
    .link:hover { text-decoration:underline; }
  </style>
</head>
<body>
  <div class="homeShell">
    <div class="homePanels" id="homePanels">
      <div class="homePanel">
        <div class="docsLink"><a class="link" data-action="openDocs">Need help? Go to documentation</a></div>
        <div class="docsLink"><a class="link" data-action="openSettings">Configure extension settings</a></div>
        <div id="lastSync" class="lastSync"></div>
        <div class="status"><span id="statusDot" class="dot"></span><span id="statusText" class="statusText">Ready</span><span id="manager" class="muted"></span></div>
        <button id="toggleToolchain" class="secondary" data-action="toggleToolchain">Disable toolchain</button>
        <div class="autoSync">
          <button id="autoSync" class="secondary" data-menu="autoSync">Auto-sync enabled</button>
          <div class="menu" hidden>
            <button data-action="toggleGlobal" id="toggleGlobal">Disable (global)</button>
            <button data-action="toggleWorkspace" id="toggleWorkspace">Disable (workspace)</button>
          </div>
        </div>
  <section class="section">
    <div class="sectionHead"><h2>Quick actions</h2></div>
    <div class="actions actionsPrimary">
      <button data-action="syncAll">Sync all</button>
      <button data-action="scaffold">Scaffold project</button>
    </div>
    <div id="quickActionsWrap" class="quickActionsWrap">
      <div id="quickActions" class="actions">
        <button class="secondary" data-action="addProvider">Add provider\u2026</button>
        <button class="secondary" data-action="templateAdd">Add template\u2026</button>
        <button class="secondary" data-action="syncCheck">Check sync</button>
        <button class="secondary" data-action="syncTsconfig">Sync tsconfig</button>
        <button class="secondary" data-action="fmt">Format project</button>
        <button class="secondary" data-action="lint">Lint project</button>
        <button class="secondary" data-action="refresh">Refresh projects</button>
        <button class="secondary" data-action="migrate">Migrate tooling\u2026</button>
        <button class="secondary" data-action="installMcp">Install MCP\u2026</button>
        <button class="secondary" data-action="installSkills">Install skill\u2026</button>
      </div>
      <button id="quickMore" class="showMore" hidden>Show more</button>
    </div>
  </section>
        <section class="section">
          <button id="moreActions" class="secondary" data-action="actions">More actions\u2026</button>
        </section>
      </div>
      <div class="homePanel">
        <section class="section">
          <div class="sectionHead"><h2>Projects</h2><span id="count" class="muted"></span></div>
          <div id="projectListWrap" class="projectListWrap">
            <div id="projects" class="projectList"></div>
            <button id="showMore" class="showMore" hidden>Show more</button>
          </div>
          <div id="empty" class="empty" hidden>
            No projects found in this workspace.<br>
            Scaffold a project to get started.
            <button data-action="scaffold">Scaffold project</button>
          </div>
        </section>
        <section class="section">
          <div class="sectionHead"><h2>Appearance</h2></div>
          <div class="appearanceRow">
            <span>Horizontal layout</span>
            <select id="horizontalLayout">
              <option value="auto">auto</option>
              <option value="false">false</option>
              <option value="true">true</option>
            </select>
          </div>
        </section>
        <div class="footer">
          Auto-sync watches config and tsconfig inputs only (no loops).<br>
          <a class="link" data-action="syncCheck">Check sync</a>
        </div>
      </div>
    </div>
  </div>
  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();
    const list = document.getElementById('projects');
    const empty = document.getElementById('empty');
    const panels = document.getElementById('homePanels');
    const projectListWrap = document.getElementById('projectListWrap');
    const showMore = document.getElementById('showMore');
    const quickActionsWrap = document.getElementById('quickActionsWrap');
    const quickActions = document.getElementById('quickActions');
    const quickMore = document.getElementById('quickMore');
    const horizontalLayout = document.getElementById('horizontalLayout');
    const toggleToolchain = document.getElementById('toggleToolchain');
    let maxColumns = 1;
    let breakpoints = [300, 450, 854, 1000];
    let clipHeight = 300;
    let horizontalMode = 'auto';

    function applyColumns() {
      const width = projectListWrap ? projectListWrap.clientWidth : window.innerWidth;
      const next = width <= breakpoints[0]
        ? 1
        : width <= breakpoints[1]
          ? 2
          : width <= breakpoints[2]
            ? 2
            : width <= breakpoints[3]
              ? 3
              : 4;
      if (next !== maxColumns) {
        maxColumns = next;
        document.documentElement.style.setProperty('--dbx-columns', String(maxColumns));
      }
      clipHeight = maxColumns === 1 ? 150 : 300;
      document.documentElement.style.setProperty('--dbx-clip-height', clipHeight + 'px');
    }

    function effectiveHorizontal() {
      if (horizontalMode !== 'auto') return horizontalMode === true;
      return window.innerWidth >= breakpoints[2] && window.innerWidth > window.innerHeight;
    }

    function applyLayout() {
      applyColumns();
      if (panels) panels.classList.toggle('horizontal', effectiveHorizontal());
    }

    function refreshProjectsOverflow() {
      if (!projectListWrap || !showMore) return;
      const expanded = projectListWrap.classList.contains('expanded');
      if (expanded) {
        showMore.hidden = false;
        showMore.textContent = 'Show less';
        return;
      }
      showMore.hidden = list.scrollHeight <= clipHeight + 1;
      showMore.textContent = 'Show more';
    }

    function refreshQuickActionsOverflow() {
      if (!quickActionsWrap || !quickActions || !quickMore) return;
      const expanded = quickActionsWrap.classList.contains('expanded');
      quickMore.hidden = expanded || quickActions.scrollHeight <= clipHeight + 1;
      quickMore.textContent = 'Show more';
    }

    function refreshOverflow() {
      refreshProjectsOverflow();
      refreshQuickActionsOverflow();
    }

    if (typeof ResizeObserver !== 'undefined' && (panels || projectListWrap)) {
      new ResizeObserver(() => {
        applyLayout();
        refreshOverflow();
      }).observe(panels || projectListWrap);
    }
    window.addEventListener('resize', () => {
      applyLayout();
      refreshOverflow();
    });

    showMore?.addEventListener('click', () => {
      projectListWrap?.classList.toggle('expanded');
      refreshProjectsOverflow();
    });
    quickMore?.addEventListener('click', () => {
      quickActionsWrap?.classList.add('expanded');
      refreshQuickActionsOverflow();
    });
    horizontalLayout?.addEventListener('change', () => {
      horizontalMode = horizontalLayout.value === 'true'
        ? true
        : horizontalLayout.value === 'false'
          ? false
          : 'auto';
      applyLayout();
      vscode.postMessage({ type: 'setHorizontal', value: horizontalMode });
    });

    function closeMenus() {
      for (const menu of document.querySelectorAll('.menu')) menu.hidden = true;
    }

    // Actions that need a project with a dbx.config.* to be meaningful.
    const SYNC_ACTIONS = ['syncAll','syncActive','syncSelected','syncCheck','syncTsconfig','syncProject','checkProject'];
    // Actions that need the Vite+ provider to be available.
    const VITE_ACTIONS = ['runVite','runProjectVite'];
    function applyEnablement(model) {
      for (const button of document.querySelectorAll('button[data-action]')) {
        const action = button.dataset.action;
        if (SYNC_ACTIONS.includes(action)) button.disabled = !model.canSync;
        if (VITE_ACTIONS.includes(action)) button.disabled = !model.hasVite;
      }
    }

    let pending = null;
    function setLoading(button) {
      if (!button || button.tagName !== 'BUTTON') return;
      clearLoading();
      button.classList.add('loading');
      pending = button;
    }
    function clearLoading() {
      if (pending) pending.classList.remove('loading');
      pending = null;
    }

    document.addEventListener('click', event => {
      const menuBtn = event.target.closest('[data-menu]');
      if (menuBtn) {
        const menu = menuBtn.parentElement.querySelector('.menu');
        const open = !menu.hidden;
        closeMenus();
        menu.hidden = open;
        return;
      }
      const toggle = event.target.closest('[data-toggle]');
      if (toggle) {
        const target = document.getElementById(toggle.dataset.toggle);
        if (target) target.hidden = !target.hidden;
        toggle.classList.toggle('open', target ? !target.hidden : false);
        return;
      }
      const button = event.target.closest('[data-action]');
      closeMenus();
      if (!button) return;
      setLoading(button);
      vscode.postMessage({ type: button.dataset.action, dir: button.dataset.dir });
    });

    function relativeTime(iso) {
      if (!iso) return 'never';
      const then = new Date(iso).getTime();
      if (Number.isNaN(then)) return 'unknown';
      const diff = Date.now() - then;
      const min = Math.round(diff / 60000);
      if (min < 1) return 'just now';
      if (min < 60) return min + 'm ago';
      const hr = Math.round(min / 60);
      if (hr < 24) return hr + 'h ago';
      const day = Math.round(hr / 24);
      if (day < 30) return day + 'd ago';
      return new Date(iso).toLocaleDateString();
    }

    function projectMenu(dir) {
      const menu = document.createElement('div');
      menu.className = 'menu';
      menu.hidden = true;
      const items = [
        ['syncProject', 'Sync'],
        ['checkProject', 'Check sync'],
        ['generateProjectConfig', 'Generate config'],
        ['runProjectWorkflow', 'Run workflow\\u2026'],
        ['runProjectVite', 'Run Vite+\\u2026'],
        ['sep'],
        ['resetProject', 'Reset tooling\\u2026'],
        ['goToProject', 'Go to project'],
      ];
      for (const item of items) {
        if (item[0] === 'sep') {
          const sep = document.createElement('div');
          sep.className = 'sep';
          menu.append(sep);
          continue;
        }
        const button = document.createElement('button');
        button.textContent = item[1];
        button.dataset.action = item[0];
        button.dataset.dir = dir;
        menu.append(button);
      }
      return menu;
    }

    window.addEventListener('message', event => {
      const message = event.data;
      if (message.type === 'done') {
        clearLoading();
        return;
      }
      if (message.type !== 'model') return;
      clearLoading();
      const model = message.model;
      const projects = model.projects || [];

      const style = model.style || {};
      breakpoints = Array.isArray(style.breakpoints) && style.breakpoints.length === 4
        ? style.breakpoints
        : [300, 450, 854, 1000];
      horizontalMode = style.horizontal === true || style.horizontal === false
        ? style.horizontal
        : 'auto';
      horizontalLayout.value = horizontalMode === true
        ? 'true'
        : horizontalMode === false
          ? 'false'
          : 'auto';
      applyLayout();

      const counterpart = model.companion || { label: 'counterpart', available: false };
      const counterpartName = counterpart.label.charAt(0).toUpperCase() + counterpart.label.slice(1);
      toggleToolchain.textContent = model.enabled ? 'Disable toolchain' : 'Enable toolchain';
      toggleToolchain.classList.toggle('toolchainOn', model.enabled === true);
      toggleToolchain.classList.toggle('toolchainOff', model.enabled !== true);
      toggleToolchain.disabled = model.enabledSource === 'config';
      toggleToolchain.title = model.enabledSource === 'config'
        ? 'This project config sets toolchain.enabled; only one of the stable and dev extensions can be enabled at once. Change it in the config file.'
        : (model.enabled ? 'Disable' : 'Enable') + ' the toolchain. This also ' +
          (model.enabled ? 're-enables' : 'disables') + ' the ' +
          counterpartName.toLowerCase() + ' extension when it is installed.';

      document.getElementById('statusDot').classList.toggle('off', !model.enabled);
      const autoSync = document.getElementById('autoSync');
      autoSync.textContent = model.enabled ? 'Auto-sync enabled' : 'Auto-sync paused';
      autoSync.title = 'Change auto-sync for the global or workspace scope';
      const globalOn = model.globalEnabled !== false;
      const workspaceOn = model.workspaceEnabled !== false;
      document.getElementById('toggleGlobal').textContent = globalOn ? 'Disable (global)' : 'Enable (global)';
      document.getElementById('toggleWorkspace').textContent = workspaceOn ? 'Disable (workspace)' : 'Enable (workspace)';
      document.getElementById('manager').textContent = model.packageManager || '';
      document.getElementById('count').textContent = String(projects.length);

      const lastSync = document.getElementById('lastSync');
      if (model.lastSync) {
        lastSync.textContent = 'Last sync: ' + relativeTime(model.lastSync);
        lastSync.title = new Date(model.lastSync).toLocaleString();
      } else {
        lastSync.textContent = 'Last sync: never';
        lastSync.title = '';
      }

      list.replaceChildren();
      empty.hidden = projects.length > 0;
      projectListWrap.classList.remove('expanded');
      quickActionsWrap.classList.remove('expanded');
      for (const project of projects) {
        const row = document.createElement('div');
        row.className = 'project';
        const main = document.createElement('div');
        main.className = 'projectMain';
        const icon = document.createElement('span');
        icon.className = 'projectIcon';
        icon.textContent = project.hasConfig || project.plugin ? '\\u25C6' : '\\u25C7';
        const info = document.createElement('div');
        info.className = 'projectInfo';
        const name = document.createElement('div');
        name.className = 'projectName';
        name.textContent = project.label;
        name.title = project.label;
        const meta = document.createElement('div');
        meta.className = 'projectMeta';
        meta.textContent = project.relativePath + (project.dependencies?.length ? ' \\u00B7 ' + project.dependencies.length + ' deps' : '');
        meta.title = meta.textContent;
        info.append(name, meta);
        if (project.hasConfig || project.plugin) {
          const syncInfo = document.createElement('div');
          syncInfo.className = 'projectSync';
          syncInfo.textContent = 'Last sync: ' + relativeTime(project.syncedAt);
          if (project.syncedAt) syncInfo.title = new Date(project.syncedAt).toLocaleString();
          info.append(syncInfo);
        }
        main.append(icon, info);

        if (project.hasConfig || project.plugin) {
          const sync = document.createElement('button');
          sync.className = 'secondary';
          sync.textContent = 'Sync';
          sync.dataset.action = 'syncProject';
          sync.dataset.dir = project.dir;
          main.append(sync);
        } else {
          const badge = document.createElement('span');
          badge.className = 'muted';
          badge.textContent = 'no config';
          main.append(badge);
        }

        const menuBtn = document.createElement('button');
        menuBtn.className = 'menuBtn secondary';
        menuBtn.textContent = '\\u22EE';
        menuBtn.dataset.menu = project.dir;
        menuBtn.title = 'More actions';
        main.append(menuBtn, projectMenu(project.dir));
        row.append(main);
        if (project.active) {
          const footer = document.createElement('div');
          footer.className = 'projectFooter';
          footer.textContent = 'Current project';
          row.append(footer);
        }
        list.append(row);
      }
      requestAnimationFrame(() => {
        applyLayout();
        refreshOverflow();
      });
      applyEnablement(model);
    });
    vscode.postMessage({ type: 'ready' });
  </script>
</body>
</html>`;
    }
}

function getNonce(): string {
    return randomBytes(16).toString('hex');
}
