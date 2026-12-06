import { describe, expect, it } from 'vite-plus/test';

import { renderHomeHtml } from '../src/views/home/index.js';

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
});
