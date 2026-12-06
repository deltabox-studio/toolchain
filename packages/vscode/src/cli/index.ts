import { type ChildProcess, spawn, type SpawnOptions } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import * as vscode from 'vscode';

import { extensionManifest } from '../manifest/index.js';
import type { CapturedResult, CliCommand, DbxSource } from '../types/index.js';
import { isCmdShim, windowsShimCommand } from '../utils/win-spawn.js';

const IS_WINDOWS = process.platform === 'win32';

/**
 * The running extension's path + version, captured at activation. The extension
 * id is `<publisher>.<name>` and must not be hardcoded (the name has changed
 * before), so it is read from the live extension object instead.
 */
let extensionInfo: { path: string; version?: string } | undefined;

/** Capture the running extension's path + version (call from `activate`). */
export function setExtensionInfo(extension: vscode.Extension<unknown> | undefined): void {
    if (!extension) {
        extensionInfo = undefined;
        return;
    }
    const version = (extension.packageJSON as { version?: unknown } | undefined)?.version;
    extensionInfo = {
        path: extension.extensionPath,
        ...(typeof version === 'string' && version ? { version } : {}),
    };
}

/** The open workspace folders' filesystem paths. */
export function workspaceRoots(): string[] {
    return (vscode.workspace.workspaceFolders ?? []).map(folder => folder.uri.fsPath);
}

/**
 * The directories to search for a project `dbx`: `cwd` and every workspace
 * root, walking up to the repository boundary (the nearest `.git`) so a
 * toolchain hoisted to a monorepo root is found from a nested workspace. Every
 * workspace root is considered, not just the first one.
 */
function searchDirs(cwd: string): string[] {
    const dirs: string[] = [];
    const seen = new Set<string>();
    const add = (start: string): void => {
        let dir = path.resolve(start);
        for (;;) {
            if (seen.has(dir)) break;
            seen.add(dir);
            dirs.push(dir);
            if (fs.existsSync(path.join(dir, '.git'))) break;
            const parent = path.dirname(dir);
            if (parent === dir) break;
            dir = parent;
        }
    };
    for (const root of [cwd, ...workspaceRoots()]) add(root);
    return dirs;
}

/** The built entry of a workspace-local `@deltabox/toolchain` in `dir`, if installed. */
function localCliEntry(dir: string): string | undefined {
    const entry = path.join(
        dir,
        'node_modules',
        '@deltabox',
        'toolchain',
        'dist',
        'cli',
        'index.js'
    );
    return fs.existsSync(entry) ? entry : undefined;
}

/**
 * The self-contained CLI bundle shipped inside the extension
 * (`<extensionPath>/dist/dbx.cjs`), if present. This is preferred over any
 * workspace-local install or the `npx` fallback so a consumer never has to
 * install `@deltabox/toolchain`.
 */
export function bundledCliEntry(): string | undefined {
    if (!extensionInfo) return undefined;
    const entry = path.join(extensionInfo.path, 'dist', 'dbx.cjs');
    return fs.existsSync(entry) ? entry : undefined;
}

/**
 * The `@deltabox/toolchain` spec the `npx` fallback installs. The extension is
 * versioned in lockstep with the toolchain, so it pins its own version rather
 * than resolving `@latest` (which could drift from the workspace's generated
 * files). Falls back to the unpinned name only when the version is unavailable.
 */
export function pinnedToolchainSpec(): string {
    return extensionInfo?.version
        ? `@deltabox/toolchain@${extensionInfo.version}`
        : '@deltabox/toolchain';
}

/** The workspace setting that pins a specific `@deltabox/toolchain` version. */
const SETTINGS_SECTION = extensionManifest.ctx.constants.EXTENSION_CONFIGURATION_SECTION;

/** The version the user picked for this workspace (`''` = auto). */
function configuredVersion(): string {
    return vscode.workspace.getConfiguration(SETTINGS_SECTION).get<string>('version')?.trim() ?? '';
}

/** The env var the CLI reads to toggle the resolved `sortImports` groups. */
const FORMAT_IMPORT_GROUP_DEFAULTS_ENV = 'DBX_ENABLE_FORMAT_IMPORT_GROUP_DEFAULTS';

/**
 * The env var that tells CLI commands which VS Code setting scope is running.
 * Mirrors `VSCODE_SCOPE_ENV` in `@deltabox/toolchain/shared`; kept local so the
 * extension bundle does not pull the shared package in.
 */
const VSCODE_SCOPE_ENV = 'DBX_VSCODE_SCOPE';

/**
 * Mirror `deltabox.toolchain.enableFormatImportGroupDefaults` into the CLI's
 * environment so its sync/generate actions (and the generated configs) honour
 * the VS Code user/workspace setting.
 */
export function formatImportGroupDefaultsEnv(): NodeJS.ProcessEnv {
    const enabled = vscode.workspace
        .getConfiguration(SETTINGS_SECTION)
        .get<boolean>('enableFormatImportGroupDefaults', true);
    return { [FORMAT_IMPORT_GROUP_DEFAULTS_ENV]: enabled ? '1' : '0' };
}

/** Tell CLI commands which extension scope (`deltabox`/`deltabox.dev`) is running. */
export function vscodeScopeEnv(): NodeJS.ProcessEnv {
    return { [VSCODE_SCOPE_ENV]: extensionManifest.ctx.constants.EXTENSION_SCOPE };
}

/** The `@deltabox/toolchain` version installed in the project (if any). */
export function projectToolchainVersion(cwd: string = process.cwd()): string | undefined {
    for (const dir of searchDirs(cwd)) {
        try {
            const pkg = JSON.parse(
                fs
                    .readFileSync(
                        path.join(dir, 'node_modules', '@deltabox', 'toolchain', 'package.json'),
                        'utf-8'
                    )
                    .replace(/^\uFEFF/, '')
            ) as { version?: unknown };
            if (typeof pkg.version === 'string' && pkg.version) return pkg.version;
        } catch {
            // Try the next directory.
        }
    }
    return undefined;
}

/** The extension's own bundled version (when known). */
export function extensionVersion(): string | undefined {
    return extensionInfo?.version;
}

/** The `workspaceState` key the chosen source is persisted under. */
const DBX_SOURCE_KEY = `${extensionManifest.ctx.constants.EXTENSION_SCOPE}.dbxSource`;

let dbxSource: DbxSource = 'project';

/** Set the preferred `dbx` source (the extension persists it per workspace). */
export function setDbxSource(source: DbxSource): void {
    dbxSource = source;
}

/** The current `dbx` source preference. */
export function getDbxSource(): DbxSource {
    return dbxSource;
}

/** The workspace-local `dbx`: the built `@deltabox/toolchain` entry or a `.bin` shim. */
export function projectDbx(cwd: string): CliCommand | undefined {
    const names = IS_WINDOWS ? ['dbx.cmd', 'dbx.exe', 'dbx.ps1', 'dbx'] : ['dbx'];
    for (const dir of searchDirs(cwd)) {
        // Prefer a nearer install: a `.bin` shim in this directory must win over
        // a built hoisted entry further up.
        const entry = localCliEntry(dir);
        if (entry) return { exe: process.execPath, args: [entry] };
        for (const name of names) {
            const bin = path.join(dir, 'node_modules', '.bin', name);
            if (fs.existsSync(bin)) return { exe: bin, args: [] };
        }
    }
    return undefined;
}

/** Show the "project vs extension `dbx`" notification and return the choice. */
export async function promptDbxSource(
    projectVersion?: string,
    extension?: string
): Promise<DbxSource | undefined> {
    const useProject = projectVersion
        ? `Use the project's dbx (${projectVersion})`
        : "Use the project's dbx";
    const useExtension = extension
        ? `Use the extension's dbx (${extension})`
        : "Use the extension's bundled dbx";
    const message =
        projectVersion && extension
            ? `deltabox: this workspace has @deltabox/toolchain@${projectVersion}, but the extension ships ${extension}. Which should run?`
            : 'deltabox: this workspace has its own @deltabox/toolchain. Which dbx should the extension run?';
    const choice = await vscode.window.showInformationMessage(message, useProject, useExtension);
    if (choice === useProject) return 'project';
    if (choice === useExtension) return 'extension';
    return undefined;
}

/**
 * Let the user pick the `@deltabox/toolchain` version for this workspace (like
 * TypeScript's "Select TypeScript Version"). Writes `deltabox.toolchain.version`
 * to the project-scoped `.vscode/settings.json`; an empty value means "auto".
 */
export async function selectVersion(): Promise<void> {
    const root = workspaceRoots()[0] ?? process.cwd();
    const project = projectToolchainVersion(root);
    const extension = extensionVersion();
    const current = configuredVersion();

    type Item = vscode.QuickPickItem & { value?: string };
    const items: Item[] = [
        { label: 'Auto', description: 'project or extension', value: '', picked: current === '' },
    ];
    if (extension)
        items.push({
            label: `Extension (${extension})`,
            description: 'bundled with the extension',
            value: extension,
            picked: current === extension,
        });
    if (project && project !== extension)
        items.push({
            label: `Project (${project})`,
            description: 'installed in this workspace',
            value: project,
            picked: current === project,
        });
    items.push({
        label: '$(cloud-download) Enter a version...',
        description: 'run via npx',
        value: '__custom__',
    });

    const picked = await vscode.window.showQuickPick(items, {
        placeHolder: 'Which @deltabox/toolchain version should run?',
    });
    if (!picked) return;

    let value = picked.value ?? '';
    if (value === '__custom__') {
        const input = await vscode.window.showInputBox({
            prompt: 'Version (eg. 1.11.4)',
            value: current || extension || '',
        });
        if (input === undefined) return;
        value = input.trim();
    }
    await vscode.workspace
        .getConfiguration(SETTINGS_SECTION)
        .update('version', value || undefined, vscode.ConfigurationTarget.Workspace);
    vscode.window.showInformationMessage(`deltabox: using @deltabox/toolchain@${value || 'auto'}.`);
}

/**
 * Detect the current workspace's own `dbx` and default to it. When the extension
 * also ships a bundled one and the versions differ, ask the user once which to
 * run; dismissing the notification keeps the project's CLI. The choice is
 * remembered per workspace.
 */
export async function initDbxSource(context: vscode.ExtensionContext): Promise<void> {
    const bundled = bundledCliEntry();
    const root = workspaceRoots()[0] ?? process.cwd();
    const project = projectDbx(root);
    if (!project) {
        dbxSource = 'extension';
        return;
    }
    if (!bundled) {
        dbxSource = 'project';
        return;
    }
    const stored = context.workspaceState.get<DbxSource>(DBX_SOURCE_KEY);
    if (stored === 'project' || stored === 'extension') {
        dbxSource = stored;
        return;
    }
    // The project's own CLI is the default. Only a version mismatch needs the
    // user's attention, and dismissing the prompt keeps the project's version.
    const projectVersion = projectToolchainVersion(root);
    const extension = extensionVersion();
    dbxSource = 'project';
    if (projectVersion && extension && projectVersion !== extension) {
        dbxSource = (await promptDbxSource(projectVersion, extension)) ?? 'project';
    }
    await context.workspaceState.update(DBX_SOURCE_KEY, dbxSource);
}

/** Re-prompt for the `dbx` source (the `deltabox.chooseDbxSource` command). */
export async function chooseDbxSource(
    context: vscode.ExtensionContext
): Promise<DbxSource | undefined> {
    const root = workspaceRoots()[0] ?? process.cwd();
    const choice = await promptDbxSource(projectToolchainVersion(root), extensionVersion());
    if (!choice) return undefined;
    dbxSource = choice;
    await context.workspaceState.update(DBX_SOURCE_KEY, choice);
    vscode.window.showInformationMessage(
        `deltabox: using the ${choice === 'project' ? "project's" : "extension's"} dbx.`
    );
    return choice;
}

/**
 * Resolve the CLI to run. The project's own (built) entry, or the extension's
 * bundled `dbx.cjs`, is preferred per {@link getDbxSource}; anything unresolved
 * falls back to the extension, then the project, then a pinned `npx`.
 */
export function resolveCliCommand(cwd: string): CliCommand {
    const bundled = bundledCliEntry();
    const project = projectDbx(cwd);
    const pinned = configuredVersion();
    if (pinned) {
        if (project && projectToolchainVersion(cwd) === pinned) return project;
        if (bundled && extensionVersion() === pinned)
            return { exe: process.execPath, args: [bundled] };
        return {
            exe: IS_WINDOWS ? 'npx.cmd' : 'npx',
            args: ['--yes', `@deltabox/toolchain@${pinned}`],
        };
    }
    if (dbxSource === 'project' && project) return project;
    if (bundled) return { exe: process.execPath, args: [bundled] };
    if (project) return project;
    return { exe: IS_WINDOWS ? 'npx.cmd' : 'npx', args: ['--yes', pinnedToolchainSpec()] };
}

/**
 * Spawn the resolved `dbx` CLI in `cwd`, cross-platform safe. On Windows a
 * `.cmd`/`.bat` shim is run through cmd.exe (avoiding the `EINVAL` throw).
 * Returns the child process; the caller owns the stdio wiring.
 */
export function spawnCli(cwd: string, args: string[], options: SpawnOptions = {}): ChildProcess {
    const resolved = resolveCliCommand(cwd);
    const fullArgs = [...resolved.args, ...args];
    const env = {
        ...process.env,
        ...formatImportGroupDefaultsEnv(),
        ...vscodeScopeEnv(),
        ...options.env,
    };
    if (IS_WINDOWS && isCmdShim(resolved.exe)) {
        const command = windowsShimCommand(resolved.exe, fullArgs);
        return spawn(process.env.ComSpec ?? 'cmd.exe', ['/d', '/s', '/c', `"${command}"`], {
            cwd,
            ...options,
            env,
            shell: false,
            windowsVerbatimArguments: true,
        });
    }
    return spawn(resolved.exe, fullArgs, { cwd, ...options, env, shell: false });
}

/**
 * Quote a path for an integrated-terminal command line. The terminal runs a
 * shell, unlike {@link spawnCli}, so a local `.cmd`/`.bin` shim with spaces in
 * its path must be quoted to stay one token.
 */
function shellPath(value: string): string {
    return /\s/u.test(value) ? `"${value}"` : value;
}

/**
 * The shell command that runs the resolved CLI in `cwd`, for an integrated
 * terminal. Unlike `spawnCli`, which runs inside the extension host (where VS
 * Code sets `ELECTRON_RUN_AS_NODE=1`, so `process.execPath` executes as Node),
 * the terminal is a separate process without that variable: there
 * `process.execPath` is the VS Code GUI binary and cannot run the CLI. The
 * bundled entry is therefore reached through a real `node`, and the fallbacks
 * through the project's local `dbx` bin (`npx`) or a published
 * `@deltabox/toolchain`.
 */
export function cliInvocation(cwd: string): string {
    const project = projectDbx(cwd);
    const pinned = configuredVersion();
    if (pinned) {
        if (project && projectToolchainVersion(cwd) === pinned) return projectInvocation(project);
        const bundled = bundledCliEntry();
        if (bundled && extensionVersion() === pinned) return `node "${bundled}"`;
        return `${IS_WINDOWS ? 'npx.cmd' : 'npx'} --yes @deltabox/toolchain@${pinned}`;
    }
    if (dbxSource === 'project' && project) return projectInvocation(project);
    const bundled = bundledCliEntry();
    if (bundled) return `node "${bundled}"`;
    if (project) return projectInvocation(project);
    return `${IS_WINDOWS ? 'npx.cmd' : 'npx'} --yes ${pinnedToolchainSpec()}`;
}

/** The terminal command for a resolved project CLI. */
function projectInvocation(project: CliCommand): string {
    return project.args.length ? `node "${project.args[0]}"` : shellPath(project.exe);
}

/** Default deadline for a captured `dbx` command — a stall is killed, not left hanging. */
export const CLI_TIMEOUT_MS = 5 * 60 * 1000;

/**
 * A child's exit code. Node reports `code === null` when a process was killed by
 * a signal (including our own timeout kill), which must not look like success.
 */
export function exitCodeOf(
    code: number | null | undefined,
    signal: NodeJS.Signals | null | undefined
): number {
    return code ?? (signal ? 1 : 0);
}

/** Kill the child and its descendants (a Windows `cmd.exe` wrapper needs `taskkill /t`). */
function killTree(child: ChildProcess): void {
    const pid = child.pid;
    if (pid === undefined) return;
    if (IS_WINDOWS) {
        try {
            spawn('taskkill', ['/pid', String(pid), '/t', '/f'], { stdio: 'ignore' });
            return;
        } catch {
            // fall through to a plain kill
        }
    }
    try {
        child.kill('SIGKILL');
    } catch {
        // already gone
    }
}

/** Run `dbx <args>` in `cwd`, capturing stdout/stderr. Never rejects. */
export function captureCli(
    cwd: string,
    args: string[],
    timeoutMs: number = CLI_TIMEOUT_MS,
    env?: NodeJS.ProcessEnv
): Promise<CapturedResult> {
    return new Promise<CapturedResult>(resolve => {
        let stdout = '';
        let stderr = '';
        let child: ChildProcess;
        try {
            child = spawnCli(cwd, args, env ? { env } : {});
        } catch (error) {
            resolve({ code: 1, stdout, stderr: String(error) });
            return;
        }

        let timer: NodeJS.Timeout | undefined;
        const done = (result: CapturedResult): void => {
            if (timer) clearTimeout(timer);
            resolve(result);
        };

        child.stdout?.setEncoding('utf8');
        child.stderr?.setEncoding('utf8');
        child.stdout?.on('data', chunk => {
            stdout += chunk;
        });
        child.stderr?.on('data', chunk => {
            stderr += chunk;
        });
        child.on('error', error => {
            done({ code: 1, stdout, stderr: `${stderr}${String(error)}` });
        });
        child.on('close', (code, signal) => {
            done({ code: exitCodeOf(code, signal), stdout, stderr });
        });

        if (timeoutMs > 0) {
            timer = setTimeout(() => {
                stderr += `\ndbx timed out after ${timeoutMs}ms`;
                killTree(child);
            }, timeoutMs);
            timer.unref?.();
        }
    });
}
