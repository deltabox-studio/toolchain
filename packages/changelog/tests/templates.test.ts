import { describe, expect, it } from 'vite-plus/test';

import { renderCommitlintConfig } from '../src/index.js';

describe('renderCommitlintConfig', () => {
    it('keeps the enums expanded so Oxfmt cannot collapse them', () => {
        // A short scope list would fit on one line and be collapsed by Oxfmt if
        // the array were not held open by an inert comment — that collapse would
        // reformat the generated file and make `dbx sync --check` drift.
        const out = renderCommitlintConfig({ scopes: ['core', 'ci'] });
        expect(out).toContain(
            "                // allowed commit scopes\n                'core',\n                'ci',"
        );
    });

    it('renders the configured types + scopes', () => {
        const out = renderCommitlintConfig({ types: ['feat'], scopes: ['api'] });
        expect(out).toContain('// allowed commit types');
        expect(out).toContain("                'feat',");
        expect(out).toContain('// allowed commit scopes');
        expect(out).toContain("                'api',");
    });

    it('extends additional configs and merges custom rules', () => {
        const out = renderCommitlintConfig({
            extends: ['@commitlint/config-angular', '@commitlint/config-conventional'],
            rules: {
                'header-max-length': [2, 'always', 72],
                'subject-case': [0],
                'signed-off-by': [2, 'always', 'Signed-off-by:'],
            },
        });
        expect(out).toContain(
            "extends: ['@commitlint/config-conventional', '@commitlint/config-angular'],"
        );
        expect(out).toContain("'header-max-length': [2, 'always', 72],");
        expect(out).toContain("'subject-case': [0],");
        expect(out).toContain("'signed-off-by': [2, 'always', 'Signed-off-by:'],");
    });
});
