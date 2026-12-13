import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { VSCODE_SCOPE_ENV } from '@deltabox/toolchain/shared/config';
import { logger } from '@deltabox/toolchain/shared/node';
import { type SyncContext, type ToolchainConfig } from '@deltabox/toolchain/shared/types';

import { mcpCommands } from '../src/cli/index.js';
import { MCP_PROVIDERS } from '../src/install.js';
import {
    checkSkill,
    installOfficialSkill,
    installSkill,
    OFFICIAL_SKILL_DOCS_URL,
    OFFICIAL_SKILL_NAME,
    OFFICIAL_SKILL_RELEASED_AT,
    renderOfficialSkill,
    resolveMcpSkillsConfig,
} from '../src/skills.js';
import { skillsSyncTask } from '../src/sync.js';

const dirs: string[] = [];

function makeTmp(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dbx-skills-'));
    dirs.push(dir);
    return dir;
}

afterEach(() => {
    for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

describe('official skill', () => {
    it('points agents at the published llms.txt bundle', () => {
        const skill = renderOfficialSkill();
        expect(skill.startsWith('---\n')).toBe(true);
        expect(skill).toContain(`<${OFFICIAL_SKILL_DOCS_URL}>`);
        expect(skill).toContain('name: deltabox-toolchain');
        expect(skill).toContain('guide/config-generator');
        expect(skill).toContain('dbx <command> --help');
    });

    it('tells agents to inspect the project config and graph first', () => {
        const skill = renderOfficialSkill();
        expect(skill).toContain('dbx.config.*');
        expect(skill).toContain('vite.config.*');
        expect(skill).toContain('toolchain.enabled');
        expect(skill).toContain('.vscode/settings.json');
        expect(skill).toContain('deltabox.toolchain.enabled');
        expect(skill).toContain('.dbx/toolchain/projects.json');
        expect(skill).toContain('.dbx/toolchain/manifest.json');
        expect(skill).toContain('commitlint.config.mjs');
        expect(skill).toContain('Conventional Commits');
        expect(skill).toContain('dbx sync --check');
    });

    it('advertises toolchain features and commit loading in the frontmatter', () => {
        const skill = renderOfficialSkill();
        const frontmatter = skill.slice(4, skill.indexOf('\n---', 4)).toLowerCase();
        for (const keyword of [
            'ci',
            'config',
            'changelog',
            'versioning',
            'formatting',
            'linting',
            'tsconfig',
            'catalogs',
            'load this skill once',
            'before the first commit in a batch',
        ]) {
            expect(frontmatter).toContain(keyword);
        }
    });

    it('teaches safe, semantic commit messages', () => {
        const skill = renderOfficialSkill();
        expect(skill).toContain('Load this skill once before the first commit in a batch');
        expect(skill).toContain('same guidance for every commit in that batch');
        expect(skill).toContain('Only add a description when requested');
        expect(skill).toContain('single subject');
        expect(skill).toContain('header-max-length');
        expect(skill).toContain('body-max-line-length');
        expect(skill).toContain('100 characters');
        expect(skill).toContain('Conventional Commits');
        expect(skill).toContain('commitlint.config.mjs');
        expect(skill).toContain('backticks');
        expect(skill).toContain('`src/index.ts`');
        expect(skill).toContain('`--json`');
        expect(skill).toContain('git commit -F message.txt');
        expect(skill).toContain("git commit -F - <<'EOF'");
        expect(skill).toContain('BOM');
        expect(skill).toContain('PowerShell');
        expect(skill).toContain('guide/changelog/writing-commit-messages');
    });

    it('scopes dbx commands to projects that use the toolchain', () => {
        const skill = renderOfficialSkill();
        expect(skill).toContain(
            'If no config exists or the toolchain is disabled, do not run `dbx`'
        );
        expect(skill).toContain('guidance applies even when the project does not use dbx');
        expect(skill).toContain('only run dbx');
    });

    it('uses the running extension setting scope', () => {
        process.env[VSCODE_SCOPE_ENV] = 'deltabox.dev';
        try {
            const skill = renderOfficialSkill();
            expect(skill).toContain('deltabox.dev.toolchain.enabled');
            expect(skill).not.toContain('"deltabox.toolchain.enabled"');
        } finally {
            delete process.env[VSCODE_SCOPE_ENV];
        }
    });

    it('checks contents and write time before reporting a skill as current', () => {
        const cwd = makeTmp();
        const target = { agent: 'claude' as const, cwd };
        const released = new Date(OFFICIAL_SKILL_RELEASED_AT);
        const beforeRelease = new Date(released.getTime() - 60_000);
        const afterRelease = new Date(released.getTime() + 60_000);

        expect(checkSkill(target)).toMatchObject({
            path: path.join(cwd, '.claude', 'skills', OFFICIAL_SKILL_NAME, 'SKILL.md'),
            exists: false,
            outdated: false,
            customized: false,
        });

        const first = installOfficialSkill(target);
        expect(first).toMatchObject({ installed: true, updated: false, exists: true });
        expect(fs.readFileSync(first.path, 'utf-8')).toContain(OFFICIAL_SKILL_DOCS_URL);
        expect(fs.readFileSync(first.path, 'utf-8')).toContain('git commit -F message.txt');

        // Same contents: report current without rewriting.
        const current = installOfficialSkill(target);
        expect(current).toMatchObject({ installed: false, updated: false, outdated: false });
        expect(checkSkill(target)).toMatchObject({
            exists: true,
            outdated: false,
            customized: false,
        });

        // A file written after the official release is treated as a local edit.
        fs.writeFileSync(first.path, 'edited by the user', 'utf-8');
        fs.utimesSync(first.path, afterRelease, afterRelease);
        expect(checkSkill(target)).toMatchObject({
            exists: true,
            outdated: false,
            customized: true,
        });
        expect(checkSkill(target).updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
        const kept = installOfficialSkill(target);
        expect(kept).toMatchObject({ installed: false, updated: false, customized: true });
        expect(fs.readFileSync(first.path, 'utf-8')).toBe('edited by the user');

        // An older file with different contents is an outdated official skill.
        fs.writeFileSync(first.path, 'old official skill', 'utf-8');
        fs.utimesSync(first.path, beforeRelease, beforeRelease);
        expect(checkSkill(target)).toMatchObject({
            exists: true,
            outdated: true,
            customized: false,
        });
        const refreshed = installOfficialSkill(target);
        expect(refreshed).toMatchObject({ installed: true, updated: true, outdated: false });
        expect(fs.readFileSync(first.path, 'utf-8')).toContain(OFFICIAL_SKILL_DOCS_URL);

        // `--force` rewrites even a local edit.
        fs.writeFileSync(first.path, 'edited again', 'utf-8');
        fs.utimesSync(first.path, afterRelease, afterRelease);
        const forced = installOfficialSkill({ ...target, force: true });
        expect(forced).toMatchObject({ installed: true, updated: true, customized: false });
        expect(fs.readFileSync(first.path, 'utf-8')).toContain(OFFICIAL_SKILL_DOCS_URL);
    });

    it('writes provider-specific paths, including VS Code instructions', () => {
        const cwd = makeTmp();
        const vscode = installOfficialSkill({ agent: 'vscode', cwd });
        expect(vscode.path).toBe(
            path.join(cwd, '.github', 'instructions', `${OFFICIAL_SKILL_NAME}.instructions.md`)
        );

        const custom = installOfficialSkill({ agent: 'custom', cwd, dir: path.join(cwd, 'agent') });
        expect(custom.path).toBe(path.join(cwd, 'agent', OFFICIAL_SKILL_NAME, 'SKILL.md'));
        expect(() => installOfficialSkill({ agent: 'custom', cwd })).toThrow(/requires a `dir`/);
        expect(() => checkSkill({ agent: 'nope' as never, cwd })).toThrow(/unknown skill agent/);

        const relative = installOfficialSkill({ agent: 'custom', cwd, dir: './relative-agent' });
        expect(relative.path).toBe(
            path.join(cwd, 'relative-agent', OFFICIAL_SKILL_NAME, 'SKILL.md')
        );
        expect(() => installOfficialSkill({ agent: 'claude', cwd, dir: './agent' })).toThrow(
            /only supported for the custom skill agent/
        );
    });

    it('can install the MCP skill flavor at the deltabox stem', () => {
        const cwd = makeTmp();
        const result = installSkill({ agent: 'claude', cwd, kind: 'mcp' });
        expect(result.path).toBe(path.join(cwd, '.claude', 'skills', 'deltabox', 'SKILL.md'));
        expect(fs.readFileSync(result.path, 'utf-8')).toContain('dbx_sync');
    });
});

describe('mcp.skills config', () => {
    it('is opt-in and defaults to every builtin agent in the project scope', () => {
        expect(resolveMcpSkillsConfig({})).toBeUndefined();
        expect(resolveMcpSkillsConfig({ mcp: true })).toBeUndefined();
        expect(resolveMcpSkillsConfig({ mcp: { skills: false } })).toBeUndefined();
        expect(resolveMcpSkillsConfig({ mcp: { skills: { enabled: false } } })).toBeUndefined();

        expect(resolveMcpSkillsConfig({ mcp: { skills: {} } })).toEqual({
            agents: MCP_PROVIDERS.map(provider => provider.id),
            scope: 'project',
            force: false,
        });
        expect(resolveMcpSkillsConfig({ mcp: { skills: true } })).toEqual({
            agents: MCP_PROVIDERS.map(provider => provider.id),
            scope: 'project',
            force: false,
        });
        expect(
            resolveMcpSkillsConfig({
                mcp: {
                    skills: {
                        enabled: true,
                        agents: ['claude', 'vscode'],
                        scope: 'global',
                        dir: './agent',
                        force: true,
                    },
                },
            })
        ).toEqual({
            agents: ['claude', 'vscode'],
            scope: 'global',
            dir: './agent',
            force: true,
        });

        // A single agent string is accepted and an empty dir is ignored.
        expect(resolveMcpSkillsConfig({ mcp: { skills: { agents: 'claude', dir: '' } } })).toEqual({
            agents: ['claude'],
            scope: 'project',
            force: false,
        });
    });

    it('installs missing skills from the sync task and respects check mode', async () => {
        const task = skillsSyncTask();
        expect(task.enabled?.({})).toBe(false);
        expect(task.enabled?.({ mcp: { skills: false } })).toBe(false);
        expect(task.enabled?.({ mcp: { skills: { enabled: false } } })).toBe(false);

        const config = {
            mcp: { skills: { agents: ['claude'] } },
        } satisfies ToolchainConfig;
        expect(task.enabled?.(config)).toBe(true);

        const cwd = makeTmp();
        const ctx = {
            cwd,
            projectType: 'project',
            config,
            tokens: {},
            log: () => {},
            warn: () => {},
        } as unknown as SyncContext;
        await task.run(ctx);
        const skillPath = path.join(cwd, '.claude', 'skills', OFFICIAL_SKILL_NAME, 'SKILL.md');
        expect(fs.existsSync(skillPath)).toBe(true);

        const released = new Date(OFFICIAL_SKILL_RELEASED_AT);
        const beforeRelease = new Date(released.getTime() - 60_000);
        const afterRelease = new Date(released.getTime() + 60_000);

        // A local edit newer than the official release is preserved.
        fs.writeFileSync(skillPath, 'edited by the user', 'utf-8');
        fs.utimesSync(skillPath, afterRelease, afterRelease);
        await task.run(ctx);
        expect(fs.readFileSync(skillPath, 'utf-8')).toBe('edited by the user');

        // An older file whose contents differ is outdated: check warns, sync refreshes.
        fs.writeFileSync(skillPath, 'old official skill', 'utf-8');
        fs.utimesSync(skillPath, beforeRelease, beforeRelease);
        const warnings: { message: string; id?: string }[] = [];
        await task.run({
            ...ctx,
            check: true,
            warn: (message: string, id?: string) => warnings.push({ message, id }),
        } as SyncContext);
        expect(warnings).toContainEqual({
            message: expect.stringContaining('outdated'),
            id: 'skills.outdated',
        });
        expect(fs.readFileSync(skillPath, 'utf-8')).toBe('old official skill');
        await task.run(ctx);
        expect(fs.readFileSync(skillPath, 'utf-8')).toContain(OFFICIAL_SKILL_DOCS_URL);

        // `force` rewrites even a newer local edit.
        fs.writeFileSync(skillPath, 'edited again', 'utf-8');
        fs.utimesSync(skillPath, afterRelease, afterRelease);
        await task.run({
            ...ctx,
            config: { mcp: { skills: { agents: ['claude'], force: true } } },
        } as SyncContext);
        expect(fs.readFileSync(skillPath, 'utf-8')).toContain(OFFICIAL_SKILL_DOCS_URL);

        const checkCwd = makeTmp();
        await task.run({ ...ctx, cwd: checkCwd, check: true } as SyncContext);
        expect(
            fs.existsSync(path.join(checkCwd, '.claude', 'skills', OFFICIAL_SKILL_NAME, 'SKILL.md'))
        ).toBe(false);

        // Check mode never writes, even when the config forces an overwrite.
        fs.writeFileSync(skillPath, 'kept in check mode', 'utf-8');
        await task.run({
            ...ctx,
            config: { mcp: { skills: { agents: ['claude'], force: true } } },
            check: true,
        } as SyncContext);
        expect(fs.readFileSync(skillPath, 'utf-8')).toBe('kept in check mode');
    });

    it('installs custom-agent skills and rejects a missing custom dir', async () => {
        const task = skillsSyncTask();
        const cwd = makeTmp();
        const dir = path.join(cwd, 'agent');
        await task.run({
            cwd,
            projectType: 'project',
            config: { mcp: { skills: { agents: ['custom'], dir } } },
            tokens: {},
            log: () => {},
            warn: () => {},
        } as unknown as SyncContext);
        expect(fs.existsSync(path.join(dir, OFFICIAL_SKILL_NAME, 'SKILL.md'))).toBe(true);

        expect(() =>
            task.run({
                cwd,
                projectType: 'project',
                config: { mcp: { skills: { agents: ['custom'] } } },
                tokens: {},
                log: () => {},
                warn: () => {},
            } as unknown as SyncContext)
        ).toThrow(/requires a `dir`/);
    });

    it('is exposed as the dbx skills command', async () => {
        expect(mcpCommands().map(command => command.name)).toContain('skills');

        const command = mcpCommands().find(candidate => candidate.name === 'skills')!;
        const cwd = makeTmp();
        await command.run?.({ official: true, cwd }, {
            cwd,
            config: { mcp: { skills: { agents: 'claude' } } },
        } as never);
        expect(
            fs.existsSync(path.join(cwd, '.claude', 'skills', OFFICIAL_SKILL_NAME, 'SKILL.md'))
        ).toBe(true);
        expect(fs.existsSync(path.join(cwd, '.codex'))).toBe(false);
    });

    it('installs a custom-agent skill through the command', async () => {
        const command = mcpCommands().find(candidate => candidate.name === 'skills')!;
        const cwd = makeTmp();
        await command.run?.({ official: true, provider: 'custom', dir: './agent', cwd }, {
            cwd,
            config: {},
        } as never);
        expect(fs.existsSync(path.join(cwd, 'agent', OFFICIAL_SKILL_NAME, 'SKILL.md'))).toBe(true);
    });

    it('reports skill status through the command when --official is omitted', async () => {
        const command = mcpCommands().find(candidate => candidate.name === 'skills')!;
        const cwd = makeTmp();
        const raw = vi.spyOn(logger, 'raw').mockImplementation(() => {});
        try {
            await command.run?.({ json: true, provider: 'claude', cwd }, {
                cwd,
                config: {},
            } as never);
            const statuses = JSON.parse(raw.mock.calls[0]![0] as string) as {
                agent: string;
                kind: string;
                exists: boolean;
                path: string;
            }[];
            expect(statuses).toEqual([
                {
                    agent: 'claude',
                    kind: 'official',
                    path: path.join(cwd, '.claude', 'skills', OFFICIAL_SKILL_NAME, 'SKILL.md'),
                    exists: false,
                    outdated: false,
                    customized: false,
                },
            ]);
        } finally {
            raw.mockRestore();
        }
    });

    it('validates the command provider and scope', async () => {
        const command = mcpCommands().find(candidate => candidate.name === 'skills')!;
        const cwd = makeTmp();
        await expect(
            Promise.resolve(
                command.run?.({ official: true, provider: 'nope', cwd }, {
                    cwd,
                    config: {},
                } as never)
            )
        ).rejects.toThrow(/unknown provider/);
        await expect(
            Promise.resolve(
                command.run?.({ official: true, provider: 'claude', scope: 'workspace', cwd }, {
                    cwd,
                    config: {},
                } as never)
            )
        ).rejects.toThrow(/--scope must be/);
    });
});
