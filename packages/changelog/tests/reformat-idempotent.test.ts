import { describe, expect, it, vi } from 'vite-plus/test';

// `--format-only` re-parses the rendered entry and looks the original commit up
// to rebuild the CC grouping. Provide deterministic subjects so the test does
// not depend on the checkout's git history.
const knownCommits: Record<string, { subject: string; body: string }> = {
    aaaaaaa: {
        subject: 'feat(core): add a thing',
        body: 'A longer explanation of the thing.',
    },
    bbbbbbb: {
        subject: 'fix(cli): fix another thing',
        body: 'Another explanation.',
    },
    ddddddd: {
        subject: 'build(deps): bump the group',
        body: [
            'Bumps the group with one update:',
            '',
            '| Package | From | To |',
            '| --- | --- | --- |',
            '| a | `1.0.0` | `1.0.1` |',
        ].join('\n'),
    },
};

vi.mock('../src/utils/git.js', async importOriginal => {
    const actual = await importOriginal<typeof import('../src/utils/git.js')>();
    const readCommit = (hash: string) =>
        knownCommits[hash] ?? knownCommits[hash.slice(0, 7)] ?? actual.readCommit(hash);
    return { ...actual, readCommit };
});

import { applyDetailsToEntry, resolveDetails } from '../src/utils/details.js';
import { reformatChangelogContent } from '../src/utils/reformat.js';
import { buildSummary } from '../src/utils/summary.js';
import { renderChangelogEntry } from '../src/utils/version.js';

const records = [
    {
        hash: 'a'.repeat(40),
        subject: 'feat(core): add a thing',
        body: 'A longer explanation of the thing.',
        author: 'Test',
        authorEmail: 'test@example.com',
    },
    {
        hash: 'b'.repeat(40),
        subject: 'fix(cli): fix another thing',
        body: 'Another explanation.',
        author: 'Test',
        authorEmail: 'test@example.com',
    },
];

/** A changelog entry as the pipeline writes it, with details applied. */
function generatedEntry(details: unknown): string {
    const summary = buildSummary(records, { commit: { details } });
    const raw = renderChangelogEntry('1.0.0', summary);
    const resolved = resolveDetails(details);
    const entry = resolved.lifecycle === 'after' ? applyDetailsToEntry(raw, resolved) : raw;
    return `# Changelog\n\n${entry}\n`;
}

describe('--format-only details idempotency', () => {
    it('does not nest a second details wrapper around descriptions', () => {
        const generated = generatedEntry(true);
        const first = reformatChangelogContent(
            generated,
            'x/y',
            true,
            false,
            undefined,
            undefined,
            true
        );
        const second = reformatChangelogContent(
            first,
            'x/y',
            true,
            false,
            undefined,
            undefined,
            true
        );

        expect(second).toBe(first);
        // The grouping survives re-parsing the details-wrapped entry.
        expect(first).toContain('<summary>New features</summary>');
        expect(first).toContain('<summary>Bug fixes</summary>');
        expect(first).not.toContain('<summary>Chores</summary>');
        // Exactly one commit collapsible per commit, not one per run.
        expect(first.match(/^<ul>$/gm)).toHaveLength(records.length);
        expect(first.match(/^<li>$/gm)).toHaveLength(records.length);
        expect(first).toContain('<summary>Add a thing');
        expect(first).toContain('<summary>Fix another thing');
    });
});

describe('--format-only table idempotency', () => {
    it('keeps a description table across reformats', () => {
        const tableRecords = [
            {
                hash: 'c'.repeat(40),
                subject: 'build(deps): bump the group',
                body: [
                    'Bumps the group with 2 updates:',
                    '',
                    '| Package | From | To |',
                    '| --- | --- | --- |',
                    '| cross-spawn | `7.0.6` | `7.1.2` |',
                    '| postcss | `8.5.33` | `8.5.34` |',
                ].join('\n'),
                author: 'Test',
                authorEmail: 'test@example.com',
            },
        ];
        const details = {
            releaseNotes: false,
            breaking: false,
            types: false,
            descriptions: true,
        };
        const summary = buildSummary(tableRecords, { commit: { details } });
        const raw = renderChangelogEntry('1.0.0', summary);
        const generated = `# Changelog\n\n${applyDetailsToEntry(raw, resolveDetails(details))}\n`;
        expect(generated).toContain('| Package | From | To |');
        expect(generated).not.toContain('- | Package');

        const first = reformatChangelogContent(
            generated,
            undefined,
            true,
            false,
            undefined,
            undefined,
            details
        );
        const second = reformatChangelogContent(
            first,
            undefined,
            true,
            false,
            undefined,
            undefined,
            details
        );

        expect(second).toBe(first);
        expect(first).toContain(
            '| Package | From | To |\n| --- | --- | --- |\n| cross-spawn | `7.0.6` | `7.1.2` |\n| postcss | `8.5.33` | `8.5.34` |'
        );
        expect(first).not.toContain('- | Package');
    });
});

describe('--format-only damaged descriptions', () => {
    it('rebuilds a flattened table from the original commit body', () => {
        const content = [
            '# Changelog',
            '',
            '## 1.0.0',
            '',
            '- Bump the group ([#ddddddd](https://github.com/x/y/commit/ddddddd) by [dependabot[bot]](https://github.com/apps/dependabot))',
            '  - Bumps the group with one update:',
            '  - | Package | From | To | | --- | --- | --- | | a | `1.0.0` | `1.0.1` |',
            '',
        ].join('\n');
        const details = {
            releaseNotes: false,
            breaking: false,
            types: false,
            descriptions: true,
        };
        const out = reformatChangelogContent(
            content,
            'x/y',
            true,
            false,
            undefined,
            undefined,
            details
        );

        expect(out).toContain(
            '| Package | From | To |\n| --- | --- | --- |\n| a | `1.0.0` | `1.0.1` |'
        );
        expect(out).not.toContain('- | Package');
        expect(out).toContain('<a href="https://github.com/apps/dependabot">dependabot[bot]</a>');
    });
});

describe('--format-only missing historical commits', () => {
    it('preserves the existing group and scope when a commit hash is unavailable', () => {
        const content = [
            '# Changelog',
            '',
            '## 1.0.0 (January 2026)',
            '',
            '<details>',
            '<summary>New features</summary>',
            '',
            '#### Core',
            '<ul>',
            '<li>',
            '<details>',
            '<summary>Add a thing (<a href="https://github.com/x/y/commit/0123456789abcdef0123456789abcdef01234567">#0123456</a> by <a href="https://github.com/T">T</a>)</summary>',
            '',
            '- A description.',
            '',
            '</details>',
            '</li>',
            '</ul>',
            '',
            '</details>',
            '',
        ].join('\n');
        const out = reformatChangelogContent(content, 'x/y', true, false, undefined, undefined, {
            releaseNotes: false,
            breaking: false,
            types: true,
            descriptions: true,
        });

        expect(out).toContain('<summary>New features</summary>');
        expect(out).toContain('#### Core');
        expect(out).toContain('<summary>Add a thing');
        expect(out).not.toContain('<summary>Chores</summary>');
    });
});

describe('--format-only intro and outro preservation', () => {
    it('keeps a custom intro and outro paragraph across reformats', () => {
        const content = [
            '# Changelog',
            '',
            '## 1.0.0 (January 2026)',
            '',
            'Custom intro paragraph.',
            '',
            '<!-- release:start -->',
            '',
            '### New features',
            '- Add a thing',
            '',
            '<!-- release:end -->',
            '',
            'Custom outro paragraph.',
            '',
        ].join('\n');
        const details = {
            types: false,
            body: false,
            releaseNotes: false,
            breaking: false,
            descriptions: false,
        };
        const out = reformatChangelogContent(
            content,
            undefined,
            true,
            false,
            undefined,
            undefined,
            details
        );

        expect(out).toContain('Custom intro paragraph.');
        expect(out).toContain('Custom outro paragraph.');
        const entryStart = out.indexOf('## 1.0.0');
        const intro = out.indexOf('Custom intro paragraph.');
        const start = out.indexOf('<!-- release:start -->');
        const body = out.indexOf('- Add a thing');
        const outro = out.indexOf('Custom outro paragraph.');
        const end = out.indexOf('<!-- release:end -->');
        expect(entryStart).toBeLessThan(intro);
        expect(intro).toBeLessThan(start);
        expect(start).toBeLessThan(body);
        expect(body).toBeLessThan(outro);
        expect(outro).toBeLessThan(end);

        // Re-formatting the result is stable.
        expect(
            reformatChangelogContent(out, undefined, true, false, undefined, undefined, details)
        ).toBe(out);
    });
});
