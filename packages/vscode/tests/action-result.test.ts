import { describe, expect, it } from 'vite-plus/test';

import { formatActionResult } from '../src/runtime/action-result.js';

describe('formatActionResult', () => {
    it('formats the version pair', () => {
        expect(
            formatActionResult(
                ['version', '--json'],
                '{\n  "dbx": "3.0.0-beta.31",\n  "vscode": "3.0.0-beta.18"\n}'
            )
        ).toBe('dbx 3.0.0-beta.31 · VS Code 3.0.0-beta.18');
    });

    it('formats the enabled state', () => {
        expect(
            formatActionResult(
                ['enabled', '--json'],
                '{"enabled": true, "scope": "workspace", "source": "default"}'
            )
        ).toBe('toolchain enabled (workspace)');
    });

    it('formats a recursive sync result', () => {
        expect(
            formatActionResult(
                ['sync', '--json'],
                JSON.stringify({
                    results: [
                        { result: { written: ['a'], removed: [], upToDate: false } },
                        { result: { written: [], removed: ['b'], upToDate: false } },
                    ],
                })
            )
        ).toBe('synced 2 projects, wrote 1 file, removed 1 file');
    });

    it('formats a recursive sync check', () => {
        expect(
            formatActionResult(
                ['sync', '--recursive', '--check', '--json'],
                JSON.stringify({
                    results: [
                        { result: { written: [], removed: [], upToDate: true } },
                        { result: { written: [], removed: ['b'], upToDate: false } },
                    ],
                })
            )
        ).toBe('1 project out of date');
    });

    it('formats a project graph', () => {
        expect(
            formatActionResult(
                ['projects', '--json'],
                JSON.stringify({ packageManager: 'yarn', projects: [{}, {}, {}] })
            )
        ).toBe('3 projects · yarn');
    });

    it('formats provider and template lists', () => {
        expect(formatActionResult(['providers', '--json'], '[{}, {}]')).toBe(
            '2 providers available'
        );
        expect(formatActionResult(['template', 'list', '--json'], '[]')).toBe(
            '0 templates available'
        );
    });

    it('formats a cleanup result', () => {
        expect(
            formatActionResult(['cleanup', '--json'], '{"removed": ["dist", "a.tsbuildinfo"]}')
        ).toBe('2 files removed');
    });

    it('formats non-JSON output as a single sentence', () => {
        const output = [
            '> dbx sync',
            '●  syncing',
            'wrote a.txt',
            'removed b.txt',
            '[dbx exited 0]',
            'Done.',
        ].join('\n');
        expect(formatActionResult(['sync'], output)).toBe('syncing; wrote a.txt; removed b.txt.');
    });

    it('ignores surrounding log lines around JSON', () => {
        expect(
            formatActionResult(
                ['version', '--json'],
                '● loading\n{"dbx":"1.0.0","vscode":"2.0.0"}\nDone.'
            )
        ).toBe('dbx 1.0.0 · VS Code 2.0.0');
    });

    it('returns undefined for empty output', () => {
        expect(formatActionResult(['version', '--json'], '\n \n')).toBeUndefined();
    });
});
