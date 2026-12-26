import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it } from 'vite-plus/test';

import type { ReleaseNpmPublishOptions } from '@deltabox/toolchain/shared/types';

import { DEFAULT_WORKFLOW_TOKENS, defaultWorkflows } from '../src/workflows.js';

const hasBash = spawnSync('bash', ['-c', 'exit 0']).status === 0;
const dirs: string[] = [];

afterEach(() => {
    for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

function writeJson(file: string, value: unknown): void {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(value));
}

/** A workspace: a public root, two public workspaces and a private one. */
function fixture(root: Record<string, unknown> = {}): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dbx-npm-publish-'));
    dirs.push(dir);
    writeJson(path.join(dir, 'package.json'), {
        name: '@o/root',
        version: '1.0.0',
        workspaces: ['packages/*', '!packages/skip'],
        ...root,
    });
    writeJson(path.join(dir, 'packages/a/package.json'), { name: '@o/a', version: '1.0.0' });
    writeJson(path.join(dir, 'packages/b/package.json'), { name: '@o/b', version: '2.0.0-rc.1' });
    writeJson(path.join(dir, 'packages/skip/package.json'), { name: '@o/skip', version: '1.0.0' });
    writeJson(path.join(dir, 'packages/priv/package.json'), {
        name: '@o/priv',
        version: '1.0.0',
        private: true,
    });
    return dir;
}

function stepRun(
    job: 'publish' | 'create-release-pr',
    name: string,
    npm: ReleaseNpmPublishOptions
) {
    const workflow = defaultWorkflows(DEFAULT_WORKFLOW_TOKENS, {
        releasePublish: { npm },
    }).release;
    const step = workflow.jobs[job]!.steps.find(item => item.name === name);
    return String(step?.run).replace('${{ steps.release.outputs.version }}', '1.0.0');
}

/**
 * Run a generated script with fake `npm` / `yarn` commands: `npm view` succeeds
 * for the `published` specs, `npm publish` and `yarn pack` are logged.
 */
function run(script: string, cwd: string, published: string[]) {
    const log = path.join(cwd, 'calls.log');
    const list = path.join(cwd, 'published.txt');
    fs.writeFileSync(list, published.map(spec => `${spec}\n`).join(''));
    const fakes = [
        `npm() { case "$1" in view) grep -qxF "$2" ${JSON.stringify(list)} ;; publish) echo "npm $*" >> ${JSON.stringify(log)} ;; esac; }`,
        `yarn() { echo "yarn $*" >> ${JSON.stringify(log)}; touch "$3"; }`,
        'export -f npm yarn',
    ];
    // Run from a file: a Windows command line would mangle the backslashes.
    const file = path.join(cwd, 'step.sh');
    fs.writeFileSync(file, [...fakes, script].join('\n'));
    const result = spawnSync('bash', ['step.sh'], {
        cwd,
        encoding: 'utf8',
        env: { ...process.env, GITHUB_OUTPUT: path.join(cwd, 'output') },
    });
    const calls = fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n') : [];
    return { status: result.status, stdout: result.stdout + result.stderr, calls };
}

describe.skipIf(!hasBash)('npm publish preset', () => {
    it('publishes every unpublished package, even when the root is published', () => {
        const cwd = fixture();
        const result = run(stepRun('publish', 'Publish to npm', { workspaces: true }), cwd, [
            '@o/root@1.0.0',
        ]);
        expect(result.status).toBe(0);
        expect(result.stdout).toContain('@o/root@1.0.0 is already published; skipping it.');
        const publishes = result.calls.filter(call => call.startsWith('npm publish'));
        expect(publishes).toHaveLength(2);
        expect(publishes[0]).toMatch(/package\.tgz --access public --provenance --tag latest$/);
        // Each package keeps its own version and prerelease dist-tag.
        expect(publishes[1]).toMatch(/--tag rc$/);
        expect(result.calls.filter(call => call.startsWith('yarn pack'))).toHaveLength(2);
        expect(result.stdout).not.toContain('@o/skip');
        expect(result.stdout).not.toContain('@o/priv');
    });

    it('skips the step only when every package is published', () => {
        const cwd = fixture();
        const result = run(stepRun('publish', 'Publish to npm', { workspaces: true }), cwd, [
            '@o/root@1.0.0',
            '@o/a@1.0.0',
            '@o/b@2.0.0-rc.1',
        ]);
        expect(result.status).toBe(0);
        expect(result.stdout).toContain('Every npm package is already published; skipping.');
        expect(result.calls).toEqual([]);
    });

    it('selects workspaces by name and keeps the root-only default', () => {
        const cwd = fixture();
        const named = run(stepRun('publish', 'Publish to npm', { workspaces: ['@o/b'] }), cwd, []);
        expect(named.stdout).toContain('@o/b@2.0.0-rc.1 will be published.');
        expect(named.stdout).not.toContain('@o/a@');

        const rootOnly = run(stepRun('publish', 'Publish to npm', {}), fixture(), []);
        expect(rootOnly.calls).toEqual(['npm publish --access public --provenance --tag latest']);
    });

    it('runs a custom command once with the unpublished directories', () => {
        const cwd = fixture();
        const result = run(
            stepRun('publish', 'Publish to npm', {
                workspaces: true,
                command: 'echo "pending=[$DBX_NPM_PENDING] tag=$tag"',
            }),
            cwd,
            ['@o/a@1.0.0']
        );
        expect(result.status).toBe(0);
        expect(result.stdout).toContain('pending=[.\npackages/b] tag=latest');
    });

    it('warns instead of publishing when no package is publishable', () => {
        const cwd = fixture({ private: true });
        const result = run(stepRun('publish', 'Publish to npm', {}), cwd, []);
        expect(result.status).toBe(0);
        expect(result.stdout).toContain('::warning::No npm package to publish');
        expect(result.calls).toEqual([]);
    });

    it('treats a merge as released only when every package is published', () => {
        const script = stepRun('create-release-pr', 'Open release PR', { workspaces: true });
        // Only the "already versioned" branch: no staged changes, no release branch.
        const check = [
            'git() { case "$1" in diff) return 0 ;; ls-remote) return 1 ;; *) return 0 ;; esac; }',
            script,
        ].join('\n');
        const partial = run(check, fixture(), ['@o/root@1.0.0']);
        expect(partial.stdout).toContain('@o/a@1.0.0 will be published.');
        expect(fs.readFileSync(path.join(dirs.at(-1)!, 'output'), 'utf8')).toContain(
            'publish=true'
        );

        const done = run(check, fixture(), ['@o/root@1.0.0', '@o/a@1.0.0', '@o/b@2.0.0-rc.1']);
        expect(done.stdout).toContain(
            'Every npm package is already published; nothing to publish.'
        );
        expect(fs.existsSync(path.join(dirs.at(-1)!, 'output'))).toBe(false);
    });
});
