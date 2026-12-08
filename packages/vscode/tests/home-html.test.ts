import { describe, expect, it } from 'vite-plus/test';

import { renderHomeHtml, parseHomeAction } from '../src/views/home/index.js';

describe('Home HTML template', () => {
    const html = renderHomeHtml({
        nonce: 'test-nonce',
        cspSource: 'vscode-resource:',
        styleUri: file => `vscode-resource:///dist/styles/${file}`,
    });

    it('replaces every template placeholder', () => {
        expect(html).not.toContain('DBX_');
        expect(html).toContain('nonce="test-nonce"');
        expect(html).toContain("style-src vscode-resource: 'unsafe-inline'");
    });

    it('links the shared and Home stylesheets in cascade order', () => {
        const hrefs = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(
            match => match[1]
        );
        expect(hrefs).toEqual([
            'vscode-resource:///dist/styles/tokens.css',
            'vscode-resource:///dist/styles/common.css',
            'vscode-resource:///dist/styles/component.css',
            'vscode-resource:///dist/styles/home.css',
        ]);
    });

    it('wraps the content in an inner 1500px shell', () => {
        expect(html).toMatch(
            /class="dbx-shell"[\s\S]*class="dbx-shell__inner"[\s\S]*id="homePanels"/
        );
    });

    it('keeps the footer links and version slot, and omits Appearance', () => {
        expect(html).toContain('Need help? Go to documentation');
        expect(html).toContain('Configure extension settings');
        expect(html).toContain('id="versions"');
        expect(html).toContain('class="dbx-footer__versions"');
        expect(html).not.toContain('Appearance');
        expect(html).not.toContain('appearanceRow');
    });

    it('uses the secondary style for the enabled/disabled toggle by default', () => {
        expect(html).toMatch(/id="toggleToolchain"[^>]*dbx-button--secondary/);
    });

    it('renders the mask as separate gradient and label containers', () => {
        expect(html).toContain('dbx-mask__gradient');
        expect(html).toContain('dbx-mask__label');
        expect(html).toContain('getBoundingClientRect().height + 20');
        expect(html).toContain('--dbx-mask-inset');
        expect(html).toContain("mask.textContent = 'Show less'");
    });

    it('fades only the previous and next active project cards', () => {
        expect(html).toContain('dbx-project--switching');
        expect(html).toContain('markProjectSwitch');
        expect(html).toContain('previousActiveDir');
        expect(html).not.toContain('dbx-projects--fading');
    });

    it('keeps the overflow masks mounted across model updates', () => {
        expect(html).not.toContain('if (showMoreOverlay) showMoreOverlay.hidden = true;');
        expect(html).not.toContain('if (quickMoreOverlay) quickMoreOverlay.hidden = true;');
        expect(html).toContain('lastQuickActionsKey');
    });

    it('renders the project menu as a body-level portal', () => {
        expect(html).toContain('dbx-menu--portal');
        expect(html).toContain('document.body.append(projectMenuEl)');
        expect(html).toContain('showProjectMenu');
        expect(html).toContain('getBoundingClientRect()');
        expect(html).not.toContain('main.append(menuBtn, projectMenu(project.dir))');
    });

    it('labels the auto-sync menu as a toggle', () => {
        expect(html).toContain('Toggle auto-sync');
        expect(html).not.toContain('Disable auto-sync');
        expect(html).not.toContain('Enable auto-sync');
    });

    it('keeps More actions primary and lets quick actions collapse again', () => {
        expect(html).toMatch(/id="moreActions"[^>]*dbx-button--primary/);
        expect(html).toContain("classList.toggle('dbx-quick-actions--expanded')");
    });

    it('injects the typed Home action lists with ASCII ellipses', () => {
        expect(html).not.toContain('\\u2026');
        expect(html).not.toContain(String.fromCharCode(0x2026));
        expect(html).toContain('const SYNC_ACTIONS = ["syncAll","syncActive"');
        expect(html).toContain('"title":"Run workflow..."');
        expect(html).toContain('"action":"syncProject"');
    });

    it('only uses valid Home action ids in the markup', () => {
        const actions = [...html.matchAll(/data-action="([^"]+)"/g)].map(match => match[1]);
        expect(actions.length).toBeGreaterThan(0);
        for (const action of actions) {
            expect(parseHomeAction({ type: action })).toBeDefined();
        }
    });
});
