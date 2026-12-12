/**
 * The official dbx toolchain skill.
 *
 * The skill is documentation-only: it points an agent at the published
 * `llms.txt` bundle so it reads the current docs before answering or editing.
 * Installation is idempotent: up-to-date files are left untouched, outdated
 * official skills are refreshed, and files edited after the official release are
 * preserved unless `force` is set.
 */

import fs from 'node:fs';
import path from 'node:path';

import {
    sectionConfig,
    sectionEnabled,
    vscodeToolchainSetting,
} from '@deltabox/toolchain/shared/config';
import { type ToolchainConfig } from '@deltabox/toolchain/shared/types';

import {
    listMcpProviders,
    MCP_PROVIDERS,
    MCP_SKILL_NAME,
    renderSkill,
    type McpProvider,
    type McpProviderId,
    type McpScope,
} from './install.js';

/** The directory/file stem of the official documentation skill. */
export const OFFICIAL_SKILL_NAME = 'deltabox-toolchain';

/** The published documentation bundle the skill points an agent at. */
export const OFFICIAL_SKILL_DOCS_URL = 'https://toolchain.dbx.studio/llms.txt';

/**
 * When the current official skill content was published.
 *
 * An installed file whose contents differ and whose write time is older than
 * this date is an old official skill and is refreshed automatically. A file
 * written after this date is treated as a local edit and preserved unless
 * `force` is set. Bump this whenever {@link renderOfficialSkill} changes.
 */
export const OFFICIAL_SKILL_RELEASED_AT = '2026-12-12T00:00:00.000Z';

/** A skill flavor: the official docs skill or the MCP tool skill. */
export type McpSkillKind = 'official' | 'mcp';

/** The directory/file stem for a skill flavor. */
export function skillNameFor(kind: McpSkillKind = 'official'): string {
    return kind === 'official' ? OFFICIAL_SKILL_NAME : MCP_SKILL_NAME;
}

/** Where to check/install a skill. */
export interface McpSkillTarget {
    /** The agent/harness to install into. */
    agent: McpProviderId;
    /** Project (default) or global (user profile). */
    scope?: McpScope;
    /** The project root (default: cwd). */
    cwd?: string;
    /** The custom directory (required for `agent: 'custom'`). */
    dir?: string;
    /** The skill flavor. @default `'official'` */
    kind?: McpSkillKind;
}

/** The state of one skill target. */
export interface McpSkillStatus {
    agent: McpProviderId;
    kind: McpSkillKind;
    /** The absolute `SKILL.md`/instructions path. */
    path: string;
    exists: boolean;
    /** Whether the installed contents differ from the current skill. */
    outdated: boolean;
    /** Whether the file differs but was written after the official release (likely local edits). */
    customized: boolean;
    /** The installed file's last write time (ISO), when it exists. */
    updatedAt?: string;
}

export interface InstallMcpSkillOptions extends McpSkillTarget {
    /** Overwrite an existing skill file even when it is current or customized. @default `false` */
    force?: boolean;
}

export interface InstallMcpSkillResult extends McpSkillStatus {
    /** Whether this call wrote the file (new or refreshed). */
    installed: boolean;
    /** Whether an existing file was refreshed. */
    updated: boolean;
}

/** The resolved `toolchain.mcp.skills` settings. */
export interface McpSkillsSettings {
    /** Agents to check/install. */
    agents: McpProviderId[];
    scope: McpScope;
    /** The custom directory, when `agents` includes `custom`. */
    dir?: string;
    /** Overwrite existing skill files. */
    force: boolean;
}

interface McpSkillsConfigView {
    enabled?: boolean;
    agents?: McpProviderId | McpProviderId[];
    scope?: McpScope;
    dir?: string;
    force?: boolean;
}

/** The builtin agents (the custom-directory provider needs an explicit `dir`). */
const BUILTIN_AGENTS: McpProviderId[] = MCP_PROVIDERS.map(provider => provider.id);

/**
 * Resolve `toolchain.mcp.skills`.
 *
 * Returns `undefined` unless the section is defined and enabled, so automatic
 * installation during sync is strictly opt-in by presence. Agent(s) default to
 * every builtin provider, the scope defaults to `project`, and `force` defaults
 * to `false`.
 */
export function resolveMcpSkillsConfig(
    config: ToolchainConfig = {}
): McpSkillsSettings | undefined {
    const mcp = sectionConfig(config.mcp);
    const skills = (mcp as { skills?: boolean | McpSkillsConfigView } | undefined)?.skills;
    if (!sectionEnabled(skills)) return undefined;
    const settings = (sectionConfig(skills) ?? {}) as McpSkillsConfigView;
    const agents =
        settings.agents === undefined
            ? [...BUILTIN_AGENTS]
            : Array.isArray(settings.agents)
              ? [...settings.agents]
              : [settings.agents];
    return {
        agents,
        scope: settings.scope === 'global' ? 'global' : 'project',
        ...(settings.dir ? { dir: settings.dir } : {}),
        force: settings.force === true,
    };
}

/** The skill body installed by `dbx skills --official`. */
export function renderOfficialSkill(): string {
    const vscodeEnabledSetting = vscodeToolchainSetting(undefined, 'enabled');
    return [
        '---',
        'name: deltabox-toolchain',
        'description: >',
        '  Official deltabox toolchain (`dbx`) guidance. Use when the user asks about',
        '  `dbx`, the `@deltabox` packages or any toolchain feature: `ci`, configuration,',
        '  `dbx.config.*`, the Vite plugin, config generation, changelogs, `commitlint`,',
        '  versioning, releases, formatting (`fmt`) or linting (`lint`), `tsconfig`,',
        '  catalogs, templates, providers, MCP/skills or migrations. Load this skill once',
        '  before the first commit in a batch and reuse it for every commit in that',
        '  batch, even outside a dbx project. Read',
        '  https://toolchain.dbx.studio/llms.txt first and follow the most relevant docs',
        '  page before answering or editing files.',
        '---',
        '',
        '# deltabox toolchain',
        '',
        `When the user asks about dbx or the deltabox toolchain, read`,
        `<${OFFICIAL_SKILL_DOCS_URL}> first (the complete docs bundle), then find and`,
        'read the pages that match the request. Use this skill for feature-only',
        'questions too (CI, config, changelog/versioning, formatting/linting,',
        'tsconfig, catalogs, templates, providers, MCP/skills, migrations), even',
        'when the user does not mention dbx. Base the answer and any file edits on',
        'those docs, and prefer documented commands/options over guessing.',
        '',
        '## Inspect the project first',
        '',
        '1. **Check whether the toolchain is enabled and configured.**',
        '   - Look for a `dbx.config.*` file at the project root (or an ancestor).',
        '   - Otherwise look for a `vite.config.*` that imports `dbx()` from',
        '     `@deltabox/toolchain/vite` (or `vite-plugin-dbx`) and read its',
        '     `toolchain` options.',
        '   - Also check `.vscode/settings.json` for',
        `     \`"${vscodeEnabledSetting}"\`. A project-level \`toolchain.enabled\``,
        '     value takes precedence over that editor setting.',
        '   - If no config exists or the toolchain is disabled, do not run `dbx`',
        '     commands or assume its generated files/conventions. The commit',
        '     guidance below still applies.',
        '',
        '2. **Use the generated project graph when `.dbx/toolchain/` exists.**',
        '   - `.dbx/toolchain/projects.json` lists every discovered project with',
        '     its `config`/`plugin` path and workspace dependencies. Use it to find',
        '     the right config or workspace instead of searching the filesystem.',
        '   - `.dbx/toolchain/manifest.json` lists the files managed by',
        '     `dbx sync`. Do not hand-edit managed files; change the config and run',
        '     `dbx sync` (or `dbx sync --check` to diagnose drift).',
        '',
        '3. **Read the toolchain config to see which features are active.**',
        '   Sections are opt-in by presence (`toolchain.<section>`):',
        '   - `changelog` / `ci.changelog` enable changelog automation and',
        '     commitlint. When the user starts a commit batch, load this skill once',
        '     before the first commit and follow the generated `commitlint.config.mjs`',
        '     when present. Do not hand-edit `CHANGELOG.md`; `dbx changelog` owns it.',
        '   - `fmt` / `lint`, `tsconfig`, `catalogs`, `ci`, `templates`,',
        '     `providers`, `mcp`/skills, `migrate` and the other sections have',
        '     their own generated files and conventions.',
        '   - `hooks` are lifecycle callbacks that may run during sync/versioning.',
        '',
        '## Committing',
        '',
        'Load this skill once before the first commit in a batch, then reuse the',
        'same guidance for every commit in that batch; do not reload it per commit.',
        'This guidance applies even when the project does not use dbx;',
        'only run dbx commands when the toolchain is present and enabled.',
        '',
        '1. **Use Conventional Commits when expected.** When the user prefers',
        '   Conventional Commits or the project has a `commitlint.config.mjs` (or',
        '   another commitlint config), use `type(scope): subject` with the',
        "   configured types and scopes. Otherwise follow the repository's",
        '   existing commit style.',
        '2. **Only add a description when requested.** Default to a single subject',
        '   line. Add a body only when the user asks for one or the repository',
        '   explicitly requires it; do not invent a description.',
        '3. **Stay within the commit length limits.** Keep the subject within the',
        "   repository's configured `header-max-length` (`@commitlint/config-conventional`",
        '   defaults to 100 characters) and wrap any requested body to',
        '   `body-max-line-length`. Run `commitlint` or the repository hook when unsure.',
        '4. **Highlight references and nouns with backticks.** Wrap package names,',
        '   paths, code identifiers, flags, commands, URLs, versions and similar',
        '   references in the subject and body: `npm`, `src/index.ts`,',
        '   `toolchain.enabled`, `dbx sync`, `--json`, `SomeType`, `funcName()`,',
        '   `https://toolchain.dbx.studio`, `#fff`.',
        '5. **Do not commit from a shell string.** Prefer a message file over',
        '   inline `-m`: `git commit -F message.txt` or a quoted heredoc',
        "   (`git commit -F - <<'EOF' ... EOF`). Shells (especially PowerShell)",
        '   can add a BOM, treat backticks as escapes (`r`, `n`, `t`), or expand',
        '   `$()`/`${}` before `git` sees the message. Strip curly quotes, em/en',
        '   dashes, non-breaking spaces and zero-width characters first.',
        '6. **Preview before committing.** Inspect `git diff --cached` and the',
        '   final message for stray control characters, broken words or mojibake.',
        '   When the project uses the changelog feature, `dbx changelog --dry-run`',
        '   previews the rendered entry.',
        '',
        'See `guide/changelog/writing-commit-messages` for the full',
        'shell-escaping guidance.',
        '',
        'Useful entry points in the bundle:',
        '',
        '- `guide/cli` - commands, flags and programmatic routing.',
        '- `guide/config-generator` - schemas, loaders and generated CLI programs.',
        '- `guide/changelog` - changelog, versioning and release automation.',
        '- `guide/changelog/writing-commit-messages` - safe, semantic commits.',
        '- `guide/formatting` - formatter/linter selection and editor defaults.',
        '- `guide/tsconfig` - generated tsconfig files and compiler options.',
        '- `guide/catalogs` - package catalogs for Yarn, pnpm and Bun.',
        '- `guide/ci` - generated CI, changelog, release and sync workflows.',
        '- `guide/mcp` - the MCP server and agent skills.',
        '- `guide/migrations/v2-v3` - upgrading an existing project.',
        '',
        'If a command or flag is still unclear, run `dbx <command> --help`.',
        '',
        'This skill is documentation-only. Use `dbx mcp install` when the project',
        'also wants the MCP tools.',
        '',
    ].join('\n');
}

function providerOf(agent: McpProviderId): McpProvider {
    const provider = listMcpProviders().find(candidate => candidate.id === agent);
    if (!provider) throw new Error(`unknown skill agent "${agent}".`);
    return provider;
}

function resolveSkillTarget(target: McpSkillTarget): {
    provider: McpProvider;
    kind: McpSkillKind;
    file: string;
} {
    const provider = providerOf(target.agent);
    const custom = provider.id === 'custom';
    if (custom && !target.dir) {
        throw new Error('the custom skill agent requires a `dir`.');
    }
    if (!custom && target.dir) {
        throw new Error('the `dir` option is only supported for the custom skill agent.');
    }
    const kind = target.kind ?? 'official';
    // A relative custom dir is relative to the effective `--cwd`/project root.
    const cwd = path.resolve(target.cwd ?? process.cwd());
    const base = custom ? path.resolve(cwd, target.dir as string) : cwd;
    return {
        provider,
        kind,
        file: provider.skillPath(target.scope ?? 'project', base, skillNameFor(kind)),
    };
}

/** Compare skill text without treating CRLF/LF churn as a content change. */
function normalizeSkillText(text: string): string {
    return text.replace(/\r\n/g, '\n');
}

/** The expected body for a skill flavor. */
function skillContent(kind: McpSkillKind, provider: McpProvider): string {
    return kind === 'official' ? renderOfficialSkill() : renderSkill(provider.id);
}

/** Check whether a skill is installed and whether its contents are current. */
export function checkSkill(target: McpSkillTarget): McpSkillStatus {
    const { provider, kind, file } = resolveSkillTarget(target);
    if (!fs.existsSync(file)) {
        return {
            agent: provider.id,
            kind,
            path: file,
            exists: false,
            outdated: false,
            customized: false,
        };
    }
    const stat = fs.statSync(file);
    const existing = fs.readFileSync(file, 'utf-8');
    const differs =
        normalizeSkillText(existing) !== normalizeSkillText(skillContent(kind, provider));
    // An older official skill is safe to refresh. A file written after the
    // official release is likely a local edit, so keep it unless forced.
    const customized = differs && stat.mtimeMs > Date.parse(OFFICIAL_SKILL_RELEASED_AT);
    return {
        agent: provider.id,
        kind,
        path: file,
        exists: true,
        outdated: differs && !customized,
        customized,
        updatedAt: stat.mtime.toISOString(),
    };
}

/**
 * Install a skill when missing, outdated, or `force`d.
 *
 * Up-to-date files are left untouched. Outdated official files are refreshed;
 * files modified after the official release are treated as local edits and are
 * preserved unless `force` is true.
 */
export function installSkill(options: InstallMcpSkillOptions): InstallMcpSkillResult {
    const status = checkSkill(options);
    const shouldWrite = !status.exists || status.outdated || options.force === true;
    if (!shouldWrite) {
        return { ...status, installed: false, updated: false };
    }
    const { provider } = resolveSkillTarget(options);
    const content = skillContent(status.kind, provider);
    fs.mkdirSync(path.dirname(status.path), { recursive: true });
    fs.writeFileSync(status.path, content, 'utf-8');
    return {
        ...status,
        exists: true,
        outdated: false,
        customized: false,
        updatedAt: new Date().toISOString(),
        installed: true,
        updated: status.exists,
    };
}

/** Install the official docs skill (optionally forcing an overwrite). */
export function installOfficialSkill(
    options: Omit<InstallMcpSkillOptions, 'kind'>
): InstallMcpSkillResult {
    return installSkill({ ...options, kind: 'official' });
}

/** Install multiple skill targets, refreshing outdated files. */
export function installSkills(
    targets: readonly Omit<InstallMcpSkillOptions, 'kind'>[]
): InstallMcpSkillResult[] {
    return targets.map(target => installOfficialSkill(target));
}
