import { describe, expect, it } from 'vite-plus/test';

import { buildSummary, type CommitRecord, deriveBump, isBreakingCommit } from '../src/index.js';

function record(subject: string, body = ''): CommitRecord {
    return {
        hash: 'a'.repeat(40),
        subject,
        body,
        author: 'A',
        authorEmail: 'a@example.com',
    };
}

describe('isBreakingCommit', () => {
    it('uses Conventional Commits by default', () => {
        expect(isBreakingCommit({ subject: 'feat!: drop', body: '' })).toBe(true);
        expect(isBreakingCommit({ subject: 'feat(api)!: drop', body: '' })).toBe(true);
        expect(
            isBreakingCommit({ subject: 'fix: change', body: 'BREAKING CHANGE: api changed' })
        ).toBe(true);
        expect(
            isBreakingCommit({ subject: 'fix: change', body: 'BREAKING-CHANGE: api changed' })
        ).toBe(true);
        expect(
            isBreakingCommit({
                subject: 'docs: document breaking changes group order',
                body: 'Note the default Breaking Changes -> feat -> fix order.',
            })
        ).toBe(false);
        expect(
            isBreakingCommit({
                subject: 'fix: change',
                body: 'This mentions BREAKING CHANGE in prose.',
            })
        ).toBe(false);
    });

    it('supports custom detection', () => {
        const commit = { subject: 'docs: note', body: 'Breaking Changes' };
        expect(isBreakingCommit(commit, true)).toBe(false);
        expect(isBreakingCommit({ subject: 'feat!: drop', body: '' }, true)).toBe(true);
        expect(isBreakingCommit(commit, 'any')).toBe(true);
        expect(isBreakingCommit(commit, false)).toBe(false);
        expect(isBreakingCommit(commit, { pattern: 'Breaking Changes' })).toBe(true);
        expect(isBreakingCommit(commit, { match: 'Breaking Changes' })).toBe(true);
        expect(
            isBreakingCommit({ subject: 'feat: add', body: '' }, ({ subject }) =>
                subject.startsWith('feat')
            )
        ).toBe(true);
    });
});

describe('breaking-change bumps', () => {
    it('does not treat prose as breaking by default', () => {
        expect(
            deriveBump([
                record(
                    'docs: document breaking changes group order',
                    'Note the default Breaking Changes -> feat -> fix order.'
                ),
            ])
        ).toBe('patch');
        expect(
            deriveBump([
                record('fix: mention footer', 'Detect subject and BREAKING CHANGE footer breaks'),
            ])
        ).toBe('patch');
    });

    it('bumps major for a real footer and honours overrides', () => {
        expect(deriveBump([record('fix: change', 'BREAKING CHANGE: api')])).toBe('major');
        expect(deriveBump([record('fix: change', 'BREAKING CHANGE: api')], true)).toBe('major');
        expect(deriveBump([record('docs: note', 'Breaking Changes')], 'any')).toBe('major');
        expect(deriveBump([record('docs: note', 'Breaking Changes')], false)).toBe('patch');
    });
});

describe('breaking-change grouping', () => {
    it('groups only real breaking changes by default', () => {
        const summary = buildSummary([
            record(
                'docs: document breaking changes group order',
                'Note the default Breaking Changes -> feat -> fix order.'
            ),
            record('feat: add'),
        ]);
        expect(summary).not.toContain('### Breaking Changes');
        expect(summary).toContain('### New features');
    });

    it('honours the breaking override', () => {
        const summary = buildSummary([record('docs: note', 'Breaking Changes')], {
            breaking: 'any',
        });
        expect(summary).toContain('### Breaking Changes');
    });

    it('does not force a raw ! into Breaking Changes when breaking is disabled', () => {
        const summary = buildSummary([record('fix!: drop node 18')], { breaking: false });
        expect(summary).not.toContain('### Breaking Changes');
        expect(summary).toContain('### Bug fixes');
        expect(summary).toContain('Drop node 18');
        expect(deriveBump([record('fix!: drop node 18')], false)).toBe('patch');
    });

    it('keeps the feat bump for feat! when breaking detection is disabled or custom', () => {
        expect(deriveBump([record('feat!: redesign')], false)).toBe('minor');
        expect(deriveBump([record('feat!: redesign')], { pattern: 'NEVER-MATCHES' })).toBe('minor');

        const summary = buildSummary([record('feat!: redesign')], {
            breaking: { pattern: 'NEVER-MATCHES' },
        });
        expect(summary).not.toContain('### Breaking Changes');
        expect(summary).toContain('### New features');
        expect(summary).toContain('Redesign');
    });

    it('honours a custom matcher instead of the raw !', () => {
        const summary = buildSummary(
            [record('feat!: redesign'), record('fix: normal', 'BREAKING CHANGE: api')],
            { breaking: ({ body }) => body.includes('BREAKING CHANGE') }
        );
        expect(summary).toContain('### Breaking Changes');
        expect(summary).toContain('Normal');
        expect(summary).toContain('### New features');
        expect(summary).toContain('Redesign');
    });

    it('keeps the fallback bump groups consistent without commitlint', () => {
        const summary = buildSummary([record('feat!: redesign')], {
            commitlint: false,
            breaking: false,
        });
        expect(summary).toContain('### Minor changes');
        expect(summary).not.toContain('### Major changes');
        expect(summary).toContain('Redesign');
    });
});
