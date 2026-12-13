import path from 'node:path';

import { cancel, confirm, isCancel, select } from '@clack/prompts';

import { ensureToolingDependencies, loadToolchainConfig } from '@deltabox/toolchain/core';
import { writeDockerFiles } from '@deltabox/toolchain/docker';
import { DEFAULT_PACKAGE_MANAGER_VERSIONS, sectionConfig } from '@deltabox/toolchain/shared/config';
import { logger, withSpinner } from '@deltabox/toolchain/shared/node';
import { parseToolVersions } from '@deltabox/toolchain/shared/tooling';
import {
    defineCliCommand,
    type ProjectType,
    type ToolchainCommandContext,
} from '@deltabox/toolchain/shared/types';
import { type Replacements } from '@deltabox/toolchain/shared/utils';
import { tsconfigFileNames, type TsconfigExtendsOptions } from '@deltabox/toolchain/tsconfig';

import { hasCatalog } from '../catalogs.js';
import { generateProjectConfigs } from '../config.js';
import type { ConfigExtension, ConfigLanguage } from '../types/index.js';
import {
    createMonorepoRootFiles,
    createRootProjectFiles,
    createWorkspaceFiles,
    findRootOxcFiles,
    isConfigExtension,
    isValidNpmScope,
    isValidPackageName,
    SCAFFOLD_CATALOG,
    upsertWorkspaceTsconfig,
    workspaceDirForTsconfig,
    writeGeneratedFiles,
} from '../typescript.js';

const CONFIG_OPTIONS = [
    {
        flags: '--no-project-config',
        description: 'Skip the generated vite.config.ts file (the project config).',
    },
    {
        flags: '--type <type>',
        description: 'Project type: project | monorepo-root | monorepo-workspace.',
    },
    { flags: '--force', description: 'Overwrite existing files in the output directory.' },
];

/** The package manager to scaffold for (writes a catalog file when supported). */
const PACKAGE_MANAGER_OPTION = {
    flags: '--package-manager <pm>',
    description: 'Package manager: yarn (default) | pnpm | npm | bun.',
};

/** Override a provisioned formatter/linter dependency version (repeatable). */
const TOOL_VERSION_OPTION = {
    flags: '--tool-version <name@range>',
    description: 'Override a formatter/linter dependency version, eg. `oxfmt@^0.80.0`.',
    multiple: true,
};

/** The valid `project.type` values. */
const PROJECT_TYPES: ProjectType[] = ['project', 'monorepo-root', 'monorepo-workspace'];

/** Whether the CLI may prompt (an interactive terminal, and not machine output). */
function canPrompt(opts: Record<string, unknown>): boolean {
    return Boolean(process.stdin.isTTY && process.stdout.isTTY) && opts.json !== true;
}

/** Print a clack cancel line and mark the run as failed. */
function abortPrompt(): void {
    cancel('Cancelled.');
    process.exitCode = 1;
}

/** Parse `--language` (`ts`/`typescript`, `js`/`javascript`). */
function configLanguageOption(value: unknown): ConfigLanguage | undefined {
    if (value === undefined || value === null || value === '') return undefined;
    const normalized = String(value).toLowerCase();
    if (normalized === 'ts' || normalized === 'typescript') return 'ts';
    if (normalized === 'js' || normalized === 'javascript') return 'js';
    throw new Error(`invalid config language "${value}" (expected: ts | js).`);
}

/** Parse `--config-extension`. */
function configExtensionOption(value: unknown): ConfigExtension | undefined {
    if (value === undefined || value === null || value === '') return undefined;
    const normalized = String(value).toLowerCase().replace(/^\./, '');
    if (!isConfigExtension(normalized)) {
        throw new Error(
            `invalid config extension "${value}" (expected: ts | mts | js | mjs | cjs).`
        );
    }
    return normalized;
}

/** Read a token as a non-empty string. */
function tokenText(value: unknown): string | undefined {
    if (value === undefined || value === null || value === '') return undefined;
    return String(value);
}

/** The project metadata a scaffold inherits from the resolved tokens. */
function projectDefaults(
    tokens: Replacements,
    options: { description?: boolean } = {}
): Record<string, string> {
    const description = tokenText(tokens.description);
    return {
        ...(options.description !== false && description ? { description } : {}),
        ...(tokenText(tokens.author) ? { author: tokenText(tokens.author)! } : {}),
        ...(tokenText(tokens.license) ? { license: tokenText(tokens.license)! } : {}),
        ...(tokenText(tokens.homepage) ? { homepage: tokenText(tokens.homepage)! } : {}),
        ...(tokenText(tokens.repo) ? { repo: tokenText(tokens.repo)! } : {}),
        ...(tokenText(tokens.nodeVersion) ? { nodeVersion: tokenText(tokens.nodeVersion)! } : {}),
    };
}

/** Whether `out` is exactly the current project root (not a descendant). */
function scaffoldInPlace(out: string, cwd: string): boolean {
    return path.resolve(out) === path.resolve(cwd);
}

/**
 * Metadata a scaffold inherits. Only a project scaffolded **into** the current
 * project inherits its identity (description, author, repo, ...); `--out`
 * elsewhere keeps just the environment settings and never stamps the wrong
 * scope/author onto an unrelated project.
 */
function scaffoldDefaults(
    context: ToolchainCommandContext,
    out: string,
    options: { description?: boolean } = {}
): Record<string, string> {
    if (scaffoldInPlace(out, context.cwd)) return projectDefaults(context.tokens, options);
    const nodeVersion = tokenText(context.tokens.nodeVersion);
    return nodeVersion ? { nodeVersion } : {};
}

/** Resolve the scaffold's package manager (+ its matching version). */
function scaffoldPackageManager(
    opts: Record<string, unknown>,
    tokens: Replacements
): Record<string, string> {
    const configured = tokenText(tokens.packageManager);
    const packageManager = (opts.packageManager as string | undefined) ?? configured ?? 'yarn';
    const supported = Object.keys(DEFAULT_PACKAGE_MANAGER_VERSIONS);
    if (!supported.includes(packageManager)) {
        throw new Error(
            `invalid package manager "${packageManager}" (expected ${supported.join(' | ')}).`
        );
    }
    const version =
        packageManager === configured
            ? (tokenText(tokens.packageManagerVersion) ?? tokenText(tokens.yarnVersion))
            : undefined;
    return {
        packageManager,
        ...(version ? { packageManagerVersion: version } : {}),
    };
}

/**
 * Resolve the project name for a scaffold. An explicit `--name` always wins;
 * otherwise a scaffold **into** the current project inherits `project.name` from
 * `dbx.config.*`. A scaffold `--out` elsewhere never inherits the parent
 * project's name — it uses the target directory basename instead.
 */
function requireName(
    opts: Record<string, unknown>,
    config: ToolchainCommandContext['config'],
    out: string,
    cwd: string
): string {
    const explicit = tokenText(opts.name);
    if (explicit) return explicit;
    if (scaffoldInPlace(out, cwd)) {
        const configured = String(config.project?.name ?? '').trim();
        if (configured) return configured;
    }
    const base = path.basename(path.resolve(out));
    if (base) return base;
    throw new Error(
        'a project name is required: pass `--name <name>` or set `project.name` in dbx.config.*.'
    );
}

/**
 * Resolve a scaffold name: a name of `.` means "use the directory I am being
 * created in", so it becomes that directory's basename (eg. `--name . --out
 * ./my-app` → `my-app`).
 */
function resolveName(name: string, dir: string): string {
    return name === '.' ? path.basename(path.resolve(dir)) : name;
}

/**
 * Resolve + validate the project type for a scaffold: an explicit `--type` wins,
 * otherwise the command's implied default is used.
 *
 * The loaded config's `project.type` is deliberately **ignored**: a scaffold runs
 * with the config of the directory it is invoked from, which is usually the
 * *parent* (a monorepo root when adding a workspace). Honouring it would tag the
 * new project with the wrong kind — eg. a workspace scaffolded as
 * `monorepo-root`, which then generates root-only CI/hooks/vscode files inside
 * the workspace.
 */
function resolveType(opts: Record<string, unknown>, fallback: ProjectType): ProjectType {
    return projectTypeOption(opts.type) ?? fallback;
}

/** Parse an optional `--type`, rejecting an undocumented value. */
function projectTypeOption(value: unknown): ProjectType | undefined {
    if (value === undefined || value === null || value === '') return undefined;
    const type = String(value);
    if (!PROJECT_TYPES.includes(type as ProjectType)) {
        throw new Error(
            `invalid project type "${type}" (expected one of: ${PROJECT_TYPES.join(', ')}).`
        );
    }
    return type as ProjectType;
}

/** Reject an invalid package name before any file is written. */
function validatePackageName(name: string): void {
    if (!isValidPackageName(name)) {
        throw new Error(
            `invalid project name "${name}" (use a lowercase npm package name: letters, digits, ".", "_" or "-").`
        );
    }
}

/** Reject an invalid npm scope before any file is written. */
function validateScope(scope: string | undefined): void {
    if (scope !== undefined && !isValidNpmScope(scope)) {
        throw new Error(`invalid npm scope "${scope}" (expected @scope with a lowercase name).`);
    }
}

/** Reject a workspace directory whose segments cannot form a package path. */
function validateWorkspaceDir(dir: string): void {
    const invalid = dir.split('/').find(segment => !isValidPackageName(segment));
    if (invalid !== undefined) {
        throw new Error(
            `invalid workspace directory "${dir}" (segments must be lowercase npm package name segments).`
        );
    }
}

/** The `tsconfig.extends` overrides to write into scaffolded tsconfig templates. */
function scaffoldTsconfigExtends(
    config: ToolchainCommandContext['config']
): TsconfigExtendsOptions | undefined {
    const tsconfig = sectionConfig(config.tsconfig) as
        | { extends?: TsconfigExtendsOptions }
        | undefined;
    return tsconfig?.extends;
}

/** Build the project scaffolding commands. */
export function projectCommands() {
    return [
        defineCliCommand({
            name: 'project init',
            description: 'Scaffold a single-package TypeScript project.',
            options: [
                { flags: '-n, --name <name>', description: 'Project name.' },
                { flags: '-s, --scope <scope>', description: 'npm scope, eg. @org.' },
                { flags: '-o, --out <dir>', description: 'Output directory (default: cwd).' },
                PACKAGE_MANAGER_OPTION,
                TOOL_VERSION_OPTION,
                {
                    flags: '--containerize',
                    description: 'Also generate Docker artifacts (Dockerfile + .dockerignore).',
                },
                ...CONFIG_OPTIONS,
            ],
            run: async (opts, context) => {
                const out = (opts.out as string) ?? context.cwd;
                const name = resolveName(requireName(opts, context.config, out, context.cwd), out);
                const tsconfigExtends = scaffoldTsconfigExtends(context.config);
                const scope =
                    (opts.scope as string | undefined) ??
                    (scaffoldInPlace(out, context.cwd)
                        ? tokenText(context.tokens.scope)
                        : undefined);
                validatePackageName(name);
                validateScope(scope);
                const packageManager = scaffoldPackageManager(opts, context.tokens);
                const files = createRootProjectFiles({
                    ...scaffoldDefaults(context, out),
                    name,
                    ...(scope ? { scope } : {}),
                    ...packageManager,
                    type: resolveType(opts, 'project'),
                    includeConfig: (opts.projectConfig as boolean | undefined) ?? true,
                    rootOxc: findRootOxcFiles(out),
                    ...(tsconfigExtends ? { tsconfigExtends } : {}),
                });
                const written = await withSpinner(
                    async () => writeGeneratedFiles(files, out, { force: Boolean(opts.force) }),
                    { start: 'Writing project files...', success: 'Wrote project files.' }
                );
                if (opts.containerize) {
                    // `project init` scaffolds a library/root (no server entry
                    // point), so a Node server image would exit immediately.
                    const docker = writeDockerFiles({
                        cwd: out,
                        projectName: name,
                        vitePlus: true,
                        runtime: 'node',
                        runnableServer: false,
                        ...(packageManager.packageManager
                            ? { packageManager: packageManager.packageManager }
                            : {}),
                        compose: true,
                        force: Boolean(opts.force),
                    });
                    if (docker.length === 0) {
                        logger.warn(
                            'no Docker artifacts written: this project has no server entry point (use a server template, eg. `dbx create --template express`).'
                        );
                    }
                    written.push(...docker);
                }
                ensureToolingDependencies({
                    cwd: out,
                    selection: { fmt: 'oxc', lint: 'oxc' },
                    versions: parseToolVersions(opts.toolVersion as string[] | undefined),
                });
                for (const file of written) logger.info(`Created ${file}`);
            },
        }),
        defineCliCommand({
            name: 'project init monorepo',
            description: 'Scaffold a monorepo root (add --example for one example workspace).',
            options: [
                { flags: '-n, --name <name>', description: 'Project name.' },
                { flags: '-s, --scope <scope>', description: 'npm scope, eg. @org.' },
                { flags: '-o, --out <dir>', description: 'Output directory (default: cwd).' },
                { flags: '--example', description: 'Also scaffold one example workspace package.' },
                PACKAGE_MANAGER_OPTION,
                TOOL_VERSION_OPTION,
                ...CONFIG_OPTIONS,
            ],
            run: async (opts, context) => {
                const out = (opts.out as string) ?? context.cwd;
                const name = resolveName(requireName(opts, context.config, out, context.cwd), out);
                const scope =
                    (opts.scope as string | undefined) ??
                    (scaffoldInPlace(out, context.cwd)
                        ? tokenText(context.tokens.scope)
                        : undefined) ??
                    `@${name}`;
                validatePackageName(name);
                validateScope(scope);
                const includeConfig = (opts.projectConfig as boolean | undefined) ?? true;
                const rootType = resolveType(opts, 'monorepo-root');
                const withExample = Boolean(opts.example);
                const packageManager = scaffoldPackageManager(opts, context.tokens);
                const tsconfigExtends = scaffoldTsconfigExtends(context.config);

                const files = createMonorepoRootFiles({
                    ...scaffoldDefaults(context, out),
                    name,
                    scope,
                    type: rootType,
                    includeConfig,
                    ...packageManager,
                    ...(tsconfigExtends ? { tsconfigExtends } : {}),
                    workspaces: withExample ? [{ alias: 'core', dir: 'packages/core' }] : [],
                });
                if (withExample) {
                    files.push(
                        ...createWorkspaceFiles({
                            ...scaffoldDefaults(context, out, { description: false }),
                            name,
                            scope,
                            wsName: 'core',
                            wsDir: 'packages/core',
                            type: 'monorepo-workspace',
                            includeConfig,
                            useCatalog: true,
                            ...packageManager,
                            ...(tsconfigExtends ? { tsconfigExtends } : {}),
                        }).map(f => ({ ...f, path: `packages/core/${f.path}` }))
                    );
                }
                const written = await withSpinner(
                    async () => writeGeneratedFiles(files, out, { force: Boolean(opts.force) }),
                    { start: 'Writing project files...', success: 'Wrote project files.' }
                );
                ensureToolingDependencies({
                    cwd: out,
                    selection: { fmt: 'oxc', lint: 'oxc' },
                    versions: parseToolVersions(opts.toolVersion as string[] | undefined),
                });
                for (const file of written) logger.info(`Created ${file}`);
            },
        }),
        defineCliCommand({
            name: 'project init workspace',
            description: 'Scaffold a monorepo workspace package into an existing monorepo root.',
            options: [
                { flags: '-n, --name <name>', description: 'Workspace package name (unscoped).' },
                { flags: '-s, --scope <scope>', description: 'npm scope, eg. @org.' },
                { flags: '-r, --root <dir>', description: 'Monorepo root (default: cwd).' },
                {
                    flags: '-d, --dir <dir>',
                    description: 'Workspace dir relative to the root (default: packages/<name>).',
                },
                PACKAGE_MANAGER_OPTION,
                TOOL_VERSION_OPTION,
                ...CONFIG_OPTIONS,
            ],
            run: async (opts, context) => {
                const root = (opts.root as string | undefined) ?? context.cwd;
                // `--root` may point at a different monorepo than the cwd; use that
                // root's config/tokens (scope, package manager, author, ...), not the cwd's.
                const loaded =
                    path.resolve(root) === path.resolve(context.cwd)
                        ? { config: context.config, tokens: context.tokens }
                        : await loadToolchainConfig(root, {
                              tolerant: true,
                              skipHooks: true,
                              ...(context.noConfig ? { noConfig: true } : {}),
                          });
                const { config, tokens: rootTokens } = loaded;
                const workspaceName = String(opts.name ?? '').trim();
                if (!workspaceName) {
                    throw new Error(
                        'a workspace name is required: pass `--name <name>` (the root project name is not the workspace name).'
                    );
                }
                const name = resolveName(workspaceName, root);
                const rootName = tokenText(rootTokens.name) ?? path.basename(path.resolve(root));
                const scope =
                    (opts.scope as string | undefined) ??
                    tokenText(rootTokens.scope) ??
                    `@${rootName}`;
                const wsDir = ((opts.dir as string | undefined) ?? `packages/${name}`)
                    .replace(/\\/g, '/')
                    .replace(/\/+$/, '');
                validatePackageName(name);
                validateScope(scope);
                validateWorkspaceDir(wsDir);
                // Validate before writing anything: `--dir .` / `..` must never
                // overwrite the monorepo root (or another package) with `--force`.
                workspaceDirForTsconfig(wsDir);
                const includeConfig = (opts.projectConfig as boolean | undefined) ?? true;
                const type = resolveType(opts, 'monorepo-workspace');
                const packageManager = scaffoldPackageManager(opts, rootTokens);
                const tsconfigExtends = scaffoldTsconfigExtends(config);

                const files = createWorkspaceFiles({
                    ...projectDefaults(rootTokens, { description: false }),
                    name,
                    scope,
                    wsName: name,
                    wsDir,
                    type,
                    includeConfig,
                    useCatalog: hasCatalog(
                        root,
                        packageManager.packageManager,
                        Object.keys(SCAFFOLD_CATALOG)
                    ),
                    ...packageManager,
                    ...(tsconfigExtends ? { tsconfigExtends } : {}),
                }).map(file => ({ ...file, path: `${wsDir}/${file.path}` }));

                const written = await withSpinner(
                    async () => writeGeneratedFiles(files, root, { force: Boolean(opts.force) }),
                    { start: 'Writing project files...', success: 'Wrote project files.' }
                );
                ensureToolingDependencies({
                    cwd: path.join(root, wsDir),
                    root,
                    selection: { fmt: 'oxc', lint: 'oxc' },
                    versions: parseToolVersions(opts.toolVersion as string[] | undefined),
                });
                upsertWorkspaceTsconfig(
                    root,
                    { alias: name, dir: wsDir },
                    scope,
                    tsconfigFileNames(config).rootFile
                );
                for (const file of written) logger.info(`Created ${file}`);
            },
        }),
        defineCliCommand({
            name: 'project config',
            description: 'Generate dbx.config.* for existing projects that are missing one.',
            options: [
                { flags: '--cwd <dir>', description: 'Root to scan (default: cwd).' },
                {
                    flags: '--include <pattern...>',
                    description: 'Only projects matching these patterns (glob or substring).',
                },
                {
                    flags: '--exclude <pattern...>',
                    description: 'Skip projects matching these patterns (glob or substring).',
                },
                { flags: '--type <type>', description: 'Force a project type for every config.' },
                {
                    flags: '--language <language>',
                    description: 'Config language: ts (default) | js.',
                },
                {
                    flags: '--config-extension <ext>',
                    description:
                        'Config extension: ts | mts | js | mjs | cjs (default inferred from the language and package type).',
                },
                {
                    flags: '--skip-config',
                    description:
                        'Only write .dbx/toolchain/projects.json; do not create dbx.config.* files.',
                },
                { flags: '--force', description: 'Overwrite configs that already exist.' },
                {
                    flags: '--dry-run',
                    description: 'Report what would be written without writing.',
                },
                { flags: '--json', description: 'Print the result as JSON.' },
            ],
            run: async (opts, context) => {
                const root = (opts.cwd as string | undefined) ?? context.cwd;
                let language = configLanguageOption(opts.language);
                const extension = configExtensionOption(opts.configExtension);
                const type = projectTypeOption(opts.type);
                let skipConfig = Boolean(opts.skipConfig);

                if (
                    canPrompt(opts as Record<string, unknown>) &&
                    opts.skipConfig === undefined &&
                    opts.language === undefined &&
                    opts.configExtension === undefined
                ) {
                    const create = await confirm({
                        message: 'Create dbx.config.* files for projects missing one?',
                        initialValue: true,
                    });
                    if (isCancel(create)) return abortPrompt();
                    if (!create) {
                        skipConfig = true;
                    } else {
                        const picked = await select({
                            message: 'Config language',
                            options: [
                                { value: 'ts', label: 'TypeScript', hint: 'dbx.config.ts' },
                                {
                                    value: 'js',
                                    label: 'JavaScript',
                                    hint: 'dbx.config.js / .mjs / .cjs',
                                },
                            ],
                        });
                        if (isCancel(picked)) return abortPrompt();
                        language = picked as ConfigLanguage;
                    }
                }

                const result = await withSpinner(
                    async () =>
                        generateProjectConfigs({
                            root,
                            ...(opts.include ? { include: opts.include as string[] } : {}),
                            ...(opts.exclude ? { exclude: opts.exclude as string[] } : {}),
                            ...(type ? { type } : {}),
                            force: Boolean(opts.force),
                            dryRun: Boolean(opts.dryRun),
                            ...(skipConfig ? { skipConfig: true } : {}),
                            ...(language ? { language } : {}),
                            ...(extension ? { extension } : {}),
                        }),
                    {
                        start: 'Generating project configs...',
                        success: 'Generated project configs.',
                    }
                );

                if (opts.json) {
                    logger.raw(JSON.stringify(result, null, 4));
                    return;
                }
                if (skipConfig) {
                    logger.info(
                        `wrote the project graph for ${result.configs.length} project(s); skipped config generation.`
                    );
                    return;
                }
                const verb = result.dryRun ? 'would create' : 'created';
                logger.info(
                    `${verb} ${result.created.length} config(s), skipped ${result.skipped.length}.`
                );
                for (const config of result.configs) {
                    if (!config.created) continue;
                    const name = path.basename(config.configPath);
                    logger.info(
                        `  + ${config.rel === '.' ? name : `${config.rel}/${name}`}  [${config.type}]`
                    );
                    if (config.removed) {
                        logger.info(`    removed old ${path.basename(config.removed)}`);
                    }
                    if (config.vite) {
                        logger.info(
                            config.vite.folded
                                ? `    vite: folded ${path.basename(config.vite.path)} into toolchain.vite (run \`dbx sync\`)`
                                : `    vite: left ${path.basename(config.vite.path)} alone (${config.vite.error})`
                        );
                    }
                }
            },
        }),
    ];
}
