import { type ChildProcess, spawn, type SpawnOptions } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import * as vscode from 'vscode';

import { SKIP_MANIFEST_VERSIONS_ENV, VSCODE_SCOPE_ENV } from '@deltabox/toolchain/shared/cli';

import { readManifest } from '../core/manifest.js';
import { orderWorkspaceRoots, resolveProjectRoot } from '../core/root.js';
import { extensionManifest } from '../manifest/index.js';
import type { CapturedResult, CliCommand, DbxSource } from '../types/index.js';
import { isCmdShim, windowsShimCommand } from '../utils/win-spawn.js';
import { BUNDLED_DBX_VERSION, EXTENSION_VERSION, extensionVersionMatches } from '../versions.js';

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

/**
 * The open workspace folders' filesystem paths, with the folder the active file
 * belongs to first. In a multi-root workspace the `.code-workspace` order is
 * arbitrary; `[0]` callers mean "the project the user is working in".
 */
export function workspaceRoots(): string[] {
    const folders = (vscode.workspace.workspaceFolders ?? []).map(folder => folder.uri.fsPath);
    return orderWorkspaceRoots(folders, activeFilePath());
}

let lastActiveFile: string | undefined;

/**
 * Remember the last file the user had active. When every editor is closed, the
 * next action should still run in the project the user was working in.
 */
export function rememberActiveFile(file: string | undefined): void {
    if (file) lastActiveFile = file;
}

/**
 * A file the user is working on: the active editor, another visible editor, an
 * open document, or the last remembered file. Used to pick the project root
 * when several workspace folders are open.
 */
function activeFilePath(): string | undefined {
    const editor = vscode.window?.activeTextEditor ?? vscode.window?.visibleTextEditors?.[0];
    let file = editor?.document.uri.scheme === 'file' ? editor.document.uri.fsPath : undefined;
    if (!file) {
        for (const document of vscode.workspace?.textDocuments ?? []) {
            if (document.uri.scheme === 'file') {
                file = document.uri.fsPath;
                break;
            }
        }
    }
    if (file) lastActiveFile = file;
    return file ?? lastActiveFile;
}

/**
 * The root of the project the user is working in. Unlike `workspaceRoots()[0]`
 * this can descend into a workspace folder that is only a parent of the
 * checkout (eg. a folder containing several projects).
 */
export function projectRoot(): string | undefined {
    return resolveProjectRoot(workspaceRoots(), activeFilePath());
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
    const version = bundledToolchainVersion();
    return version ? `@deltabox/toolchain@${version}` : '@deltabox/toolchain';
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

/**
 * A project with its own dbx owns the manifest versions: a manual/CI `dbx sync`
 * writes them. Extension-triggered runs (possibly through the bundled CLI) must
 * not overwrite that record with a different build's baked versions.
 */
function manifestVersionsEnv(cwd: string): NodeJS.ProcessEnv {
    return projectDbx(cwd) ? { [SKIP_MANIFEST_VERSIONS_ENV]: '1' } : {};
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

/** The installed extension's own version (when known). */
export function extensionVersion(): string | undefined {
    return extensionInfo?.version ?? EXTENSION_VERSION;
}

/**
 * The version of the `dbx` CLI bundled into the VSIX. It is built from the
 * repository root, so it is distinct from the VS Code extension version.
 */
export function bundledToolchainVersion(): string | undefined {
    return BUNDLED_DBX_VERSION;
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
    bundledVersion?: string
): Promise<DbxSource | undefined> {
    const useProject = projectVersion
        ? `Use the project's dbx (${projectVersion})`
        : "Use the project's dbx";
    const useExtension = bundledVersion
        ? `Use the extension's dbx (${bundledVersion})`
        : "Use the extension's bundled dbx";
    const message =
        projectVersion && bundledVersion
            ? `deltabox: this workspace uses @deltabox/toolchain@${projectVersion}, but the extension bundles dbx ${bundledVersion}. Which should run?`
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
    const root = projectRoot() ?? process.cwd();
    const project = projectToolchainVersion(root);
    const bundled = bundledToolchainVersion();
    const current = configuredVersion();

    type Item = vscode.QuickPickItem & { value?: string };
    const items: Item[] = [
        { label: 'Auto', description: 'project or extension', value: '', picked: current === '' },
    ];
    if (bundled)
        items.push({
            label: `Extension (${bundled})`,
            description: 'dbx bundled with the extension',
            value: bundled,
            picked: current === bundled,
        });
    if (project && project !== bundled)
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
            value: current || bundled || '',
        });
        if (input === undefined) return;
        value = input.trim();
    }
    await vscode.workspace
        .getConfiguration(SETTINGS_SECTION)
        .update('version', value || undefined, vscode.ConfigurationTarget.Workspace);
    vscode.window.showInformationMessage(`deltabox: using @deltabox/toolchain@${value || 'auto'}.`);
}

/** The versions a workspace's `dbx` records in its manifest (`dbx version --json`). */
interface WorkspaceToolchainVersions {
    dbx?: string;
    vscode?: string;
}

/**
 * The versions the selected `dbx` reports. Ask the CLI first: the manifest is
 * only a record of the last sync, and an older/bundled CLI may have written it.
 * Keep the manifest as a fallback for CLIs that predate `version --json`.
 */
async function workspaceToolchainVersions(
    root: string
): Promise<WorkspaceToolchainVersions | undefined> {
    const result = await captureCli(root, ['version', '--json']);
    if (result.code === 0) {
        try {
            const parsed = JSON.parse(result.stdout) as { dbx?: unknown; vscode?: unknown };
            if (typeof parsed.dbx === 'string' || typeof parsed.vscode === 'string') {
                return {
                    ...(typeof parsed.dbx === 'string' ? { dbx: parsed.dbx } : {}),
                    ...(typeof parsed.vscode === 'string' ? { vscode: parsed.vscode } : {}),
                };
            }
        } catch {
            // Fall through to the manifest for a legacy CLI.
        }
    }
    const recorded = readManifest(root).versions;
    return recorded && (recorded.dbx || recorded.vscode) ? recorded : undefined;
}

export interface InitDbxSourceOptions {
    /**
     * Whether this extension context is enabled. A disabled extension must not
     * prompt about a version mismatch; it also avoids spawning the CLI.
     */
    isEnabled?: () => boolean;
}

/**
 * Detect the current workspace's own `dbx` and default to it. When the extension
 * also ships a bundled one and the *CLI* versions differ, ask the user once
 * which to run; dismissing the notification keeps the project's CLI. The choice
 * is remembered per workspace.
 *
 * The installed VS Code extension version is checked first, against the
 * extension version the workspace's dbx expects (recorded in the manifest or
 * reported by `dbx version --json`). The extension and CLI are versioned
 * separately, so comparing the CLI version to the extension package version
 * would produce a false mismatch.
 */
export async function initDbxSource(
    context: vscode.ExtensionContext,
    options: InitDbxSourceOptions = {}
): Promise<void> {
    const bundled = bundledCliEntry();
    const root = projectRoot() ?? process.cwd();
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
    const remembered = stored === 'project' || stored === 'extension';
    // The project's own CLI is the default. Only a version mismatch needs the
    // user's attention, and dismissing the prompt keeps the project's version.
    dbxSource = stored === 'extension' ? 'extension' : 'project';
    if (options.isEnabled && !options.isEnabled()) {
        if (!remembered) await context.workspaceState.update(DBX_SOURCE_KEY, dbxSource);
        return;
    }
    if (!vscode.workspace.workspaceFolders?.length) return;

    const versions = await workspaceToolchainVersions(root);
    const installed = extensionVersion();
    // 1. The installed extension must match the extension the workspace's dbx
    //    expects. Do not compare it to the CLI version (they are independent).
    if (versions?.vscode && installed && !extensionVersionMatches(versions.vscode, installed)) {
        const source = versions.dbx ? `dbx ${versions.dbx}` : 'dbx';
        void vscode.window.showWarningMessage(
            `deltabox: this workspace's ${source} expects the VS Code extension ${versions.vscode}, but ${installed} is installed. Using the project's dbx.`
        );
        if (!remembered) await context.workspaceState.update(DBX_SOURCE_KEY, dbxSource);
        return;
    }
    // A remembered source means the user already answered the CLI prompt.
    if (remembered) return;
    // 2. Then compare the two CLI versions (project vs bundled).
    const projectVersion = projectToolchainVersion(root) ?? versions?.dbx;
    const bundledVersion = bundledToolchainVersion();
    if (projectVersion && bundledVersion && projectVersion !== bundledVersion) {
        dbxSource = (await promptDbxSource(projectVersion, bundledVersion)) ?? 'project';
    }
    await context.workspaceState.update(DBX_SOURCE_KEY, dbxSource);
}

/** Re-prompt for the `dbx` source (the `deltabox.chooseDbxSource` command). */
export async function chooseDbxSource(
    context: vscode.ExtensionContext
): Promise<DbxSource | undefined> {
    const root = projectRoot() ?? process.cwd();
    const choice = await promptDbxSource(projectToolchainVersion(root), bundledToolchainVersion());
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
        if (bundled && bundledToolchainVersion() === pinned)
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
        ...manifestVersionsEnv(cwd),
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
            // Never create a visible console window when the extension host (a
            // GUI process) spawns the CLI or a `.cmd` shim.
            windowsHide: true,
        });
    }
    return spawn(resolved.exe, fullArgs, {
        cwd,
        ...options,
        env,
        shell: false,
        windowsHide: true,
    });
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
        if (bundled && bundledToolchainVersion() === pinned) return `node "${bundled}"`;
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
export function killCliProcess(child: ChildProcess): void {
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
    env?: NodeJS.ProcessEnv,
    signal?: AbortSignal
): Promise<CapturedResult> {
    return new Promise<CapturedResult>(resolve => {
        if (signal?.aborted) {
            resolve({ code: 1, stdout: '', stderr: 'dbx action cancelled' });
            return;
        }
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
        const onAbort = (): void => killCliProcess(child);
        signal?.addEventListener('abort', onAbort, { once: true });
        const done = (result: CapturedResult): void => {
            if (timer) clearTimeout(timer);
            signal?.removeEventListener('abort', onAbort);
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
                killCliProcess(child);
            }, timeoutMs);
            timer.unref?.();
        }
    });
}
