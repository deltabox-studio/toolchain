import { describe, expect, it } from 'vite-plus/test';

import {
    applyDetailsToEntry,
    renderCommitDetails,
    resolveDetails,
    wrapCustomDetails,
} from '../src/utils/details.js';
import { reformatChangelogContent } from '../src/utils/reformat.js';
import { buildSummary } from '../src/utils/summary.js';
import { renderChangelogEntry } from '../src/utils/version.js';

const records = [
    {
        hash: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
        subject: 'feat(core): add a thing',
        body: 'A longer explanation of the thing.\n\nBREAKING CHANGE: old API removed',
        author: 'Test',
        authorEmail: 'test@example.com',
    },
];

const manyRecords = [
    records[0]!,
    ...Array.from({ length: 9 }, (_, index) => ({
        hash: String(index + 1).padStart(40, '0'),
        subject: `fix(core): fix ${index}`,
        body: '',
        author: 'Test',
        authorEmail: 'test@example.com',
    })),
];

describe('changelog details', () => {
    it('folds the description into the commit item instead of adding a See more collapsible', () => {
        const entry = applyDetailsToEntry(
            renderChangelogEntry(
                '1.0.0',
                [
                    '### New features',
                    '',
                    '- Add **bold** `code` ([#abc1234](https://github.com/x/y/commit/abc1234) by [T](https://github.com/T))',
                    '  - The description body.',
                ].join('\n')
            ),
            resolveDetails({
                releaseNotes: false,
                breaking: false,
                types: false,
                descriptions: true,
            })
        );

        expect(entry).toContain(
            [
                '<ul>',
                '<li>',
                '<details>',
                '<summary>Add <strong>bold</strong> <code>code</code> (<a href="https://github.com/x/y/commit/abc1234">#abc1234</a> by <a href="https://github.com/T">T</a>)</summary>',
                '',
                '- The description body.',
                '',
                '</details>',
                '</li>',
                '</ul>',
            ].join('\n')
        );
        expect(entry).not.toContain('See more');
        expect(entry).not.toContain('See description');
    });

    it('separates a collapsed commit from the following markdown bullet', () => {
        const entry = applyDetailsToEntry(
            renderChangelogEntry(
                '1.0.0',
                [
                    '### New features',
                    '',
                    '- With description ([#aaa1111](https://github.com/x/y/commit/aaa1111) by [T](https://github.com/T))',
                    '  - The description body.',
                    '- Plain bullet ([#bbb2222](https://github.com/x/y/commit/bbb2222) by [T](https://github.com/T))',
                    '- Another plain bullet ([#ccc3333](https://github.com/x/y/commit/ccc3333) by [T](https://github.com/T))',
                ].join('\n')
            ),
            resolveDetails({
                releaseNotes: false,
                breaking: false,
                types: true,
                descriptions: true,
            })
        );

        expect(entry).toContain('</ul>\n\n- Plain bullet');
        expect(entry).toContain('\n- Another plain bullet');
        expect(entry).not.toContain('</ul>\n- Plain bullet');
    });

    it('keeps every described commit inside its section details', () => {
        const summary = [
            '### Bug fixes',
            '',
            '- one ([#aaa1111](https://github.com/x/y/commit/aaa1111) by [T](https://github.com/T))',
            '  - The first description.',
            '',
            '- two ([#bbb2222](https://github.com/x/y/commit/bbb2222) by [T](https://github.com/T))',
            '  - The second description.',
        ].join('\n');
        const entry = applyDetailsToEntry(
            renderChangelogEntry('1.0.0', summary),
            resolveDetails({
                types: true,
                descriptions: true,
                releaseNotes: false,
                breaking: false,
            })
        );

        const depths: number[] = [];
        let depth = 0;
        for (const line of entry.split('\n')) {
            if (/^<details\b/.test(line)) depth += 1;
            else if (line.startsWith('</details>')) depth -= 1;
            else if (/<summary>.*#(?:aaa1111|bbb2222)/.test(line)) depths.push(depth);
        }

        expect(depths).toEqual([2, 2]);
    });

    it('keeps the body opt-in and gates it at 10 commits', () => {
        const one = applyDetailsToEntry(
            renderChangelogEntry('1.0.0', buildSummary(records)),
            resolveDetails(true)
        );
        expect(one).toContain('## 1.0.0');
        expect(one).not.toContain('<summary><strong>Release notes</strong></summary>');
        expect(one).toContain('<summary><strong>BREAKING CHANGES</strong></summary>');
        expect(one).toContain('<ul>');
        expect(one).toContain('<li>');
        expect(one).toContain('<summary>Add a thing');
        expect(one).not.toContain('See description');
        expect(one).toContain('A longer explanation of the thing.');

        const ten = applyDetailsToEntry(
            renderChangelogEntry('1.0.0', buildSummary(manyRecords)),
            resolveDetails({ body: true })
        );
        expect(ten).toContain('<summary><strong>Release notes</strong></summary>');
        expect(ten).not.toMatch(/<summary><h[1-6]>/);
    });

    it('keeps the body opt-out with release body wrapping and opt-in otherwise', () => {
        expect(resolveDetails(true, true).body).toMatchObject({
            enabled: true,
            title: '**Release notes**',
        });
        expect(resolveDetails(true).body.enabled).toBe(false);
        expect(resolveDetails({ body: false }, true).body.enabled).toBe(false);

        const entry = [
            '## 1.0.0',
            '',
            ...Array.from({ length: 10 }, (_, index) => `- thing ${index}`),
        ].join('\n');
        const releaseBody = applyDetailsToEntry(
            entry,
            resolveDetails({ releaseNotes: false, breaking: false, descriptions: false }, true)
        );
        expect(releaseBody).toContain('<summary><strong>Release notes</strong></summary>');

        const normalBody = applyDetailsToEntry(
            entry,
            resolveDetails({ releaseNotes: false, breaking: false, descriptions: false })
        );
        expect(normalBody).not.toContain('<summary><strong>Release notes</strong></summary>');
    });

    it('keeps release markers outside the section details', () => {
        const output = applyDetailsToEntry(
            renderChangelogEntry('1.0.0', buildSummary(records)),
            resolveDetails(true)
        );

        const start = output.indexOf('<!-- release:start -->');
        const end = output.indexOf('<!-- release:end -->');
        expect(start).toBeGreaterThan(-1);
        expect(end).toBeGreaterThan(-1);
        expect(start).toBeLessThan(output.indexOf('<details>'));
        expect(end).toBeGreaterThan(output.lastIndexOf('</details>'));
    });

    it('uses Release notes with release body wrapping only', () => {
        const release = applyDetailsToEntry(
            renderChangelogEntry('1.0.0', buildSummary(records, { release: true })),
            resolveDetails(true, true)
        );
        expect(release).toContain('## 1.0.0');
        expect(release).toContain('<summary><strong>Release notes</strong></summary>');
        expect(release).not.toContain('<summary>1.0.0</summary>');
        expect(release).not.toMatch(/<summary><h[1-6]>/);

        const normal = applyDetailsToEntry(
            renderChangelogEntry('1.0.0', buildSummary(records)),
            resolveDetails(true)
        );
        expect(normal).toContain('## 1.0.0');
        expect(normal).not.toContain('<summary><strong>Release notes</strong></summary>');
        expect(normal).not.toContain('<summary>1.0.0</summary>');
    });

    it('can be disabled with details: false', () => {
        const summary = applyDetailsToEntry(
            buildSummary(records, { commit: { details: false } }),
            resolveDetails(false)
        );
        expect(summary).not.toContain('<details>');
        expect(summary).toContain('A longer explanation of the thing.');
    });

    it('supports custom titles and expanded state', () => {
        const summary = applyDetailsToEntry(
            renderChangelogEntry(
                '1.0.0',
                buildSummary(records, {
                    commit: {
                        details: {
                            releaseNotes: { title: 'Notes', expanded: true },
                            breaking: false,
                            descriptions: { title: 'More' },
                        },
                    },
                })
            ),
            resolveDetails(
                {
                    releaseNotes: { title: 'Notes', expanded: true },
                    breaking: false,
                    descriptions: { title: 'More' },
                },
                true
            )
        );
        expect(summary).toContain('<details open>');
        expect(summary).toContain('<summary>Notes</summary>');
        expect(summary).toContain('<summary>Add a thing');
        expect(summary).not.toContain('<summary>More</summary>');
        expect(summary).not.toContain('BREAKING CHANGES');
    });

    it('wraps custom markers with the start match as the summary', () => {
        const details = resolveDetails({
            releaseNotes: false,
            breaking: false,
            descriptions: false,
            custom: { start: 'START', end: 'END' },
        });
        const wrapped = wrapCustomDetails('before START middle END after', details);
        expect(wrapped).toContain('<summary>START</summary>');
        expect(wrapped).toContain('START middle END');
        expect(wrapped).toContain('before');
        expect(wrapped).toContain('after');
    });

    it('opts out of the release-body-wrapping wrapper with body: false', () => {
        const entry = renderChangelogEntry('1.0.0', '- one\n- two');
        const optedOut = applyDetailsToEntry(entry, resolveDetails({ body: false }, true));
        expect(optedOut).not.toContain('<summary><strong>Release notes</strong></summary>');
        expect(optedOut).not.toContain('<details>');
        expect(optedOut).toContain('- one');

        const defaultRelease = applyDetailsToEntry(entry, resolveDetails(true, true));
        expect(
            defaultRelease.match(/<summary><strong>Release notes<\/strong><\/summary>/g)
        ).toHaveLength(1);
    });

    it('wraps a body opt-in with lifecycle: before and release markers', () => {
        const entry = renderChangelogEntry('1.0.0', 'Body', undefined, true, '', '', '', {
            lifecycle: 'before',
            body: { minCommits: 0 },
        });
        expect(entry.match(/<summary><strong>Release notes<\/strong><\/summary>/g)).toHaveLength(1);
        expect(entry).toContain('Body');
        expect(entry.indexOf('<!-- release:start -->')).toBeLessThan(entry.indexOf('<details>'));
        expect(entry.indexOf('</details>')).toBeLessThan(entry.indexOf('<!-- release:end -->'));
    });

    it('wraps the whole version body with details.body', () => {
        const entry = applyDetailsToEntry(
            renderChangelogEntry('1.2.3', 'Body', undefined, false),
            resolveDetails({
                body: { minCommits: 0 },
                releaseNotes: false,
                breaking: false,
                descriptions: false,
            })
        );
        expect(entry).toContain('## 1.2.3');
        expect(entry).toContain('<summary><strong>Release notes</strong></summary>');
        expect(entry).toContain('Body');
    });

    it('drops the section heading inside a wrapped type section', () => {
        const entry = [
            '## 1.0.0',
            '',
            '### New features',
            '- one',
            '',
            '### Bug fixes',
            '- two',
        ].join('\n');
        const wrapped = applyDetailsToEntry(
            entry,
            resolveDetails({
                types: true,
                body: false,
                releaseNotes: false,
                breaking: false,
                descriptions: false,
            })
        );
        expect(wrapped).toContain('<summary>New features</summary>');
        expect(wrapped).toContain('<summary>Bug fixes</summary>');
        expect(wrapped).not.toContain('### New features');
        expect(wrapped).not.toContain('### Bug fixes');
    });

    it('can apply details before formatting with lifecycle: before', () => {
        const summary = buildSummary(records, {
            release: true,
            commit: {
                details: {
                    lifecycle: 'before',
                    releaseNotes: true,
                    breaking: true,
                    descriptions: true,
                },
            },
        });
        expect(summary).toContain('<details>');
        expect(summary).toContain('<summary><strong>Release notes</strong></summary>');
        expect(summary).toContain('<summary><strong>BREAKING CHANGES</strong></summary>');
        expect(summary).toContain('<summary>Add a thing');
        expect(summary).not.toContain('### Breaking Changes');
    });

    it('wraps intro/outro/footer text through renderChangelogEntry', () => {
        const entry = renderChangelogEntry(
            '1.0.0',
            'Body',
            undefined,
            false,
            'Footer text',
            'Intro text',
            'Outro text',
            {
                intro: true,
                outro: true,
                footer: true,
                releaseNotes: false,
                breaking: false,
                descriptions: false,
            }
        );
        expect(entry).toContain('<summary><strong>Intro</strong></summary>');
        expect(entry).toContain('<summary><strong>Outro</strong></summary>');
        expect(entry).toContain('<summary><strong>Footer</strong></summary>');
    });

    it('places a plain or wrapped outro after the last section details', () => {
        const sectionSummary = '<summary><strong>BREAKING CHANGES</strong></summary>';
        const plain = applyDetailsToEntry(
            renderChangelogEntry(
                '1.0.0',
                buildSummary(records),
                undefined,
                true,
                '',
                '',
                'PLAIN OUTRO'
            ),
            resolveDetails(true)
        );
        const plainSectionClose = plain.indexOf('</details>', plain.indexOf(sectionSummary));
        expect(plainSectionClose).toBeGreaterThan(-1);
        expect(plain.indexOf('PLAIN OUTRO')).toBeGreaterThan(plainSectionClose);

        const wrapped = applyDetailsToEntry(
            renderChangelogEntry(
                '1.0.0',
                buildSummary(records),
                undefined,
                true,
                '',
                '',
                'WRAPPED OUTRO',
                { outro: true }
            ),
            resolveDetails({ outro: true })
        );
        const wrappedSectionClose = wrapped.indexOf('</details>', wrapped.indexOf(sectionSummary));
        const outroSummary = '<summary><strong>Outro</strong></summary>';
        expect(wrappedSectionClose).toBeGreaterThan(-1);
        expect(wrapped.indexOf(outroSummary)).toBeGreaterThan(wrappedSectionClose);
        expect(wrapped.indexOf('WRAPPED OUTRO')).toBeGreaterThan(wrapped.indexOf(outroSummary));
    });

    it('renders inline Markdown in summaries as HTML', () => {
        const entry = applyDetailsToEntry(
            renderChangelogEntry('1.0.0', 'Body'),
            resolveDetails({
                body: {
                    title: '**feat**: [link](https://example.com) and `code`',
                    minCommits: 0,
                },
                releaseNotes: false,
                breaking: false,
                descriptions: false,
            })
        );
        expect(entry).toContain(
            '<summary><strong>feat</strong>: <a href="https://example.com">link</a> and <code>code</code></summary>'
        );
    });

    it('renders links with nested brackets in summaries', () => {
        const html = renderCommitDetails(
            'Bump deps ([#abc1234](https://github.com/x/y/commit/abc1234) by [dependabot[bot]](https://github.com/apps/dependabot))',
            '  - A description.'
        ).join('\n');
        expect(html).toContain('<a href="https://github.com/apps/dependabot">dependabot[bot]</a>');
        expect(html).not.toContain('[dependabot[bot]](');

        // Destinations may contain balanced parentheses too.
        expect(
            renderCommitDetails(
                'See [the docs](https://example.com/guide_(advanced))',
                '  - A description.'
            ).join('\n')
        ).toContain('<a href="https://example.com/guide_(advanced)">the docs</a>');
    });

    it('escapes raw HTML in summaries', () => {
        const entry = applyDetailsToEntry(
            renderChangelogEntry('1.0.0', 'Body'),
            resolveDetails({
                body: { title: '<script>alert(1)</script>*em* ~~gone~~', minCommits: 0 },
                releaseNotes: false,
                breaking: false,
                descriptions: false,
            })
        );
        expect(entry).toContain('&lt;script&gt;alert(1)&lt;/script&gt;<em>em</em> <del>gone</del>');
        expect(entry).not.toContain('<script>');
    });
});

describe('details after formatting', () => {
    it('applies details to --format-only output', () => {
        const content = [
            '# Changelog',
            '',
            '## 1.0.0 (January 2026)',
            '',
            '- add a thing',
            '',
            '  - a description',
        ].join('\n');
        const formatted = reformatChangelogContent(
            content,
            undefined,
            false,
            false,
            undefined,
            undefined,
            { body: { minCommits: 0 }, releaseNotes: false, breaking: false, descriptions: true }
        );
        expect(formatted).toContain('## 1.0.0');
        expect(formatted).toContain('<summary><strong>Release notes</strong></summary>');
        expect(formatted).toContain('<summary>Add a thing');
        expect(formatted).toContain('- a description');
        expect(formatted).not.toContain('See description');
    });

    it('matches custom regex against the formatted text', () => {
        const content = ['# Changelog', '', '## 1.0.0', '', '- **important** change'].join('\n');
        const formatted = reformatChangelogContent(
            content,
            undefined,
            false,
            false,
            undefined,
            undefined,
            {
                releaseNotes: false,
                breaking: false,
                descriptions: false,
                custom: /Important change/,
            }
        );
        expect(formatted).toContain('<summary>Important change</summary>');
    });
});

describe('changelog section spacing', () => {
    it('puts a blank line before scope and type headings', () => {
        const summary = buildSummary([
            {
                hash: 'a'.repeat(40),
                subject: 'feat(api): add api',
                body: '',
                author: 'A',
                authorEmail: '',
            },
            {
                hash: 'b'.repeat(40),
                subject: 'feat(core): add core',
                body: '',
                author: 'A',
                authorEmail: '',
            },
            {
                hash: 'c'.repeat(40),
                subject: 'fix(cli): fix cli',
                body: '',
                author: 'A',
                authorEmail: '',
            },
        ]);
        expect(summary).toContain(')\n\n#### Core');
        expect(summary).toContain(')\n\n### Bug fixes');
    });

    it('puts a blank line between fallback bump groups', () => {
        const summary = buildSummary(
            [
                {
                    hash: 'a'.repeat(40),
                    subject: 'feat: add',
                    body: '',
                    author: 'A',
                    authorEmail: '',
                },
                {
                    hash: 'b'.repeat(40),
                    subject: 'fix: fix',
                    body: '',
                    author: 'A',
                    authorEmail: '',
                },
            ],
            { commitlint: false }
        );
        expect(summary).toContain(')\n\n### Patch changes');
    });
});

describe('details minCommits', () => {
    it('defaults the body to 10 and applies the top-level default to sections', () => {
        expect(resolveDetails(true).body.minCommits).toBe(10);
        expect(resolveDetails({}).body.minCommits).toBe(10);
        expect(resolveDetails({ minCommits: 3 }).body.minCommits).toBe(3);

        const defaults = resolveDetails({
            minCommits: 5,
            breaking: true,
            descriptions: true,
            types: true,
        });
        expect(defaults.breaking.minCommits).toBe(5);
        expect(defaults.types.minCommits).toBe(5);
        expect(defaults.descriptions.minCommits).toBe(5);

        const overrides = resolveDetails({
            minCommits: 5,
            breaking: { minCommits: 1 },
            body: { minCommits: 0 },
            types: { minCommits: 2 },
        });
        expect(overrides.breaking.minCommits).toBe(1);
        expect(overrides.body.minCommits).toBe(0);
        expect(overrides.types.minCommits).toBe(2);
    });

    it('gates a type section by its own entry count', () => {
        const entry = [
            '## 1.0.0',
            '',
            '### New features',
            '- one',
            '',
            '### Bug fixes',
            '- two',
            '- three',
        ].join('\n');
        const wrapped = applyDetailsToEntry(
            entry,
            resolveDetails({
                types: { minCommits: 2 },
                body: false,
                releaseNotes: false,
                breaking: false,
                descriptions: false,
            })
        );
        expect(wrapped).toContain('### New features');
        expect(wrapped).not.toContain('<summary>New features</summary>');
        expect(wrapped).toContain('<summary>Bug fixes</summary>');
    });

    it('gates breaking and descriptions by their entry counts', () => {
        const entry = [
            '## 1.0.0',
            '',
            '### Breaking Changes',
            '- break',
            '',
            '### New features',
            '- Add a thing',
            '  - one',
            '  - two',
        ].join('\n');
        const wrapped = applyDetailsToEntry(
            entry,
            resolveDetails({
                breaking: { minCommits: 2 },
                descriptions: { minCommits: 3 },
                body: false,
                releaseNotes: false,
                types: false,
            })
        );
        expect(wrapped).toContain('### Breaking Changes');
        expect(wrapped).not.toContain('<summary><strong>BREAKING CHANGES</strong></summary>');
        expect(wrapped).toContain('- Add a thing');
        expect(wrapped).not.toContain('<summary>Add a thing');
        expect(wrapped).toContain('  - one');
    });

    it('gates release notes by the commit count', () => {
        const one = applyDetailsToEntry(
            renderChangelogEntry('1.0.0', '- one'),
            resolveDetails({ releaseNotes: { minCommits: 2 } }, true)
        );
        expect(one).not.toContain('<summary><strong>Release notes</strong></summary>');

        const two = applyDetailsToEntry(
            renderChangelogEntry('1.0.0', '- one\n- two'),
            resolveDetails({ releaseNotes: { minCommits: 2 } }, true)
        );
        expect(two).toContain('<summary><strong>Release notes</strong></summary>');
    });
});

describe('release body wrapping with an explicit body', () => {
    it('does not nest two identical Release notes summaries', () => {
        const entry = [
            '## 1.0.0',
            '',
            ...Array.from({ length: 10 }, (_, index) => `- thing ${index}`),
        ].join('\n');
        const out = applyDetailsToEntry(
            entry,
            resolveDetails({ body: { minCommits: 0 }, releaseNotes: { minCommits: 0 } }, true)
        );
        expect(out.match(/<summary><strong>Release notes<\/strong><\/summary>/g)).toHaveLength(1);
        expect(out.match(/<details>/g)).toHaveLength(1);
    });
});
