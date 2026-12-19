import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { describe, expect, it } from 'vite-plus/test';

import { buildSummary, deriveBump, filterCommits, runChangelog } from '../src/index.js';

const RECORDS = [
    {
        hash: 'a'.repeat(40),
        subject: 'feat(api): add endpoint',
        body: 'Handles the new route.',
        author: 'A',
        authorEmail: 'a@example.com',
    },
    {
        hash: 'b'.repeat(40),
        subject: 'docs: explain usage',
        body: '',
        author: 'B',
        authorEmail: 'b@example.com',
    },
    {
        hash: 'c'.repeat(40),
        subject: 'fix(ui): correct button',
        body: 'Fixes the hover state.',
        author: 'C',
        authorEmail: 'c@example.com',
    },
];

describe('changelog filters', () => {
    it('ignores commits by type, scope and pattern for display only', () => {
        const summary = buildSummary(RECORDS, {
            filters: {
                ignore: [{ type: 'docs' }, { scope: 'ui' }],
            },
        });
        expect(summary).toContain('Add endpoint');
        expect(summary).not.toContain('Explain usage');
        expect(summary).not.toContain('Correct button');
        // Bump derivation still sees all commits (feat -> minor).
        expect(deriveBump(RECORDS)).toBe('minor');
    });

    it('supports an include allow-list and regex patterns', () => {
        const summary = buildSummary(RECORDS, {
            filters: {
                include: [{ type: ['feat', 'fix'] }],
                ignore: [{ pattern: '/hover state/i' }],
            },
        });
        expect(summary).toContain('Add endpoint');
        expect(summary).not.toContain('Correct button');
        expect(summary).not.toContain('Explain usage');
    });

    it('filters the rendered entry in runChangelog but still bumps from every commit', () => {
        const originalCwd = process.cwd();
        const previousNoGh = process.env.DBX_NO_GH;
        const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dbx-filters-run-'));
        try {
            process.env.DBX_NO_GH = '1';
            const git = (args: string[]) =>
                execFileSync('git', args, { cwd: root, stdio: 'ignore' });
            fs.writeFileSync(
                path.join(root, 'package.json'),
                JSON.stringify({ name: 'app', version: '1.0.0' }, null, 2)
            );
            git(['init']);
            git(['config', 'user.name', 'Test']);
            git(['config', 'user.email', 'test@example.com']);
            git(['add', '-A']);
            git(['commit', '-m', 'chore: init']);
            fs.writeFileSync(path.join(root, 'a.txt'), 'a\n');
            git(['add', '-A']);
            git(['commit', '-m', 'feat(api): visible feature']);
            fs.writeFileSync(path.join(root, 'b.txt'), 'b\n');
            git(['add', '-A']);
            git(['commit', '-m', 'docs: hidden change']);
            process.chdir(root);
            runChangelog(['--range', 'HEAD~2..HEAD'], {
                filters: { ignore: [{ type: 'docs' }] },
            });
            const changelog = fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8');
            expect(changelog).toContain('Visible feature');
            expect(changelog).not.toContain('Hidden change');
            const version = JSON.parse(
                fs.readFileSync(path.join(root, 'package.json'), 'utf8')
            ).version;
            expect(version).toBe('1.1.0');
        } finally {
            process.chdir(originalCwd);
            if (previousNoGh === undefined) delete process.env.DBX_NO_GH;
            else process.env.DBX_NO_GH = previousNoGh;
            fs.rmSync(root, { recursive: true, force: true });
        }
    });

    it('matches changed paths with globs', () => {
        const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dbx-filters-'));
        try {
            const git = (args: string[]) =>
                execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
            git(['init']);
            git(['config', 'user.name', 'Test']);
            git(['config', 'user.email', 'test@example.com']);
            fs.mkdirSync(path.join(root, 'src'), { recursive: true });
            fs.writeFileSync(path.join(root, 'src', 'api.ts'), 'export const a = 1;\n');
            git(['add', '-A']);
            git(['commit', '-m', 'feat(api): add endpoint']);
            fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
            fs.writeFileSync(path.join(root, 'docs', 'guide.md'), '# Guide\n');
            git(['add', '-A']);
            git(['commit', '-m', 'docs: add guide']);
            const commits = [
                { subject: 'feat(api): add endpoint', hash: git(['rev-parse', 'HEAD~1']) },
                { subject: 'docs: add guide', hash: git(['rev-parse', 'HEAD']) },
            ].map(item => ({
                ...item,
                body: '',
                author: 'Test',
                authorEmail: 'test@example.com',
            }));
            const filtered = filterCommits(commits, { include: [{ path: 'src/**' }] }, root);
            expect(filtered.map(record => record.subject)).toEqual(['feat(api): add endpoint']);
        } finally {
            fs.rmSync(root, { recursive: true, force: true });
        }
    });
});
