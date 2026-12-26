/**
 * `dbx()` — run `@deltabox/toolchain` from inside the Vite / Vite+ pipeline, so
 * consumers who only use Vite+ can still drive dbx.
 *
 * ```ts
 * // vite.config.ts
 * import { defineConfig } from 'vite-plus';
 * import { dbx, DBX_TASKS } from '@deltabox/toolchain/vite';
 *
 * export default defineConfig({
 *     plugins: [dbx()],
 *     run: { tasks: { ...DBX_TASKS } },
 * });
 * ```
 *
 * The plugin runs `dbx sync` before the dev server / build (or `dbx sync --check`
 * in CI) and re-syncs when a dbx input file changes in watch mode. Vite+ reads
 * `run.tasks` from the **static** config (a plugin's `config` hook is ignored),
 * so spread {@link DBX_TASKS} into `run.tasks` to expose `vp run dbx:sync` /
 * `dbx:check`.
 */

import fs from 'node:fs';
import path from 'node:path';

import type { Plugin, ViteUserConfig } from 'vite-plus';

import {
    loadToolchainConfig,
    mergePluginLayer,
    resolveFmtCustomGroups,
} from '@deltabox/toolchain/core';
import { type ToolchainLogger } from '@deltabox/toolchain/shared/cli';
import {
    assertWorkspaceEnabledScope,
    DBX_PLUGIN_NAME,
    DBX_PLUGIN_SYMBOL,
    dbxToolingSection,
    resolveTokens,
    sectionConfig,
    sectionEnabled,
} from '@deltabox/toolchain/shared/config';
import {
    applyFmtCustomGroups,
    findOwnCliEntry,
    localToolchainVersion,
    logger,
    spawnCross,
    TOOLCHAIN_PACKAGE,
} from '@deltabox/toolchain/shared/node';
import {
    type DbxPluginDescriptor,
    type DbxPluginToolchain,
    type ToolchainConfig,
    type ToolchainOxfmtConfig,
    type ToolchainViteConfig,
} from '@deltabox/toolchain/shared/types';
import { applyReplacementsDeep, deepMerge, isPlainObject } from '@deltabox/toolchain/shared/utils';

import { viteConfigObject, viteToolingConfig } from './sync.js';
import { declaresVitePlus, which } from './vp.js';

const IS_WINDOWS = process.platform === 'win32';

/** Whether the "no project-local toolchain" npx-fallback warning was emitted. */
let warnedNpxFallback = false;

/** Whether the invalid-`DBX_BIN` warning was emitted. */
let warnedBadDbxBin = false;

/** How a `dbx` binary was resolved. */
export type DbxSource = 'local' | 'global' | 'npx';

/** A resolved `dbx` invocation. */
export interface ResolvedDbx {
    /** The executable to spawn. */
    exe: string;
    /** Leading args (eg. `--yes @deltabox/toolchain` for the npx fallback). */
    args: string[];
    /** Where the binary came from. */
    source: DbxSource;
}

/** The `.bin/dbx` shim candidates inside a project (Windows variants first). */
function localCandidates(cwd: string): string[] {
    const candidates: string[] = [];
    let dir = path.resolve(cwd);
    for (;;) {
        const base = path.join(dir, 'node_modules', '.bin', 'dbx');
        candidates.push(
            ...(IS_WINDOWS ? [`${base}.cmd`, `${base}.exe`, `${base}.ps1`, base] : [base])
        );
        // A hoisted workspace dependency lives at the repo root; never walk past it.
        if (fs.existsSync(path.join(dir, '.git'))) break;
        const parent = path.dirname(dir);
        if (parent === dir) break;
        dir = parent;
    }
    return candidates;
}

/**
 * Resolve the `dbx` binary, always preferring the project's own over a global
 * install: `DBX_BIN` override -> project-local shim -> the repo's own
 * `@deltabox/toolchain` bin -> (only for a project that pins nothing) global
 * `PATH` -> `npx` of the pinned version.
 *
 * A project-local binary is what the project pins, so a stale global `dbx` can
 * never be used by accident: when the project pins the toolchain but has no
 * resolvable local binary, the global install is skipped (with a warning) in
 * favour of `npx @deltabox/toolchain@<pinned>` — a stale global would otherwise
 * write older-format files and silently revert the project's generated ones.
 */
export function resolveDbx(cwd: string = process.cwd()): ResolvedDbx {
    const override = process.env.DBX_BIN;
    if (override) {
        if (fs.existsSync(override)) return { exe: override, args: [], source: 'local' };
        // A missing/typo'd DBX_BIN must not wedge every `dbx` call: warn once and
        // fall through to the normal resolution.
        if (!warnedBadDbxBin) {
            warnedBadDbxBin = true;
            logger.warn(`DBX_BIN points at ${override}, which does not exist; ignoring it.`);
        }
    }
    for (const candidate of localCandidates(cwd)) {
        if (fs.existsSync(candidate)) return { exe: candidate, args: [], source: 'local' };
    }
    const own = findOwnCliEntry(cwd);
    if (own) return { exe: process.execPath, args: [own], source: 'local' };

    const expected = localToolchainVersion(cwd);
    const global = which('dbx');
    if (global) {
        if (expected === undefined) return { exe: global, args: [], source: 'global' };
        logger.warn(
            `ignoring the global \`dbx\` at ${global} — this project pins ${TOOLCHAIN_PACKAGE}@${expected}.`
        );
    }
    const spec = expected ? `${TOOLCHAIN_PACKAGE}@${expected}` : TOOLCHAIN_PACKAGE;
    if (!warnedNpxFallback) {
        warnedNpxFallback = true;
        logger.warn(
            `no project-local ${TOOLCHAIN_PACKAGE} found — running \`npx --yes ${spec}\` (needs network).`
        );
    }
    return { exe: IS_WINDOWS ? 'npx.cmd' : 'npx', args: ['--yes', spec], source: 'npx' };
}

/**
 * Default deadline for a one-shot `dbx` call (`sync`/`--check`): a stalled run
 * is killed rather than left hanging. Long-running work streams its own output,
 * so this only bounds the plugin's own sync.
 */
export const DBX_TIMEOUT_MS = 5 * 60 * 1000;

/** Run `dbx <args>` in `cwd`, streaming output. Resolves with the exit code. */
export function runDbx(
    args: string[],
    cwd: string = process.cwd(),
    timeoutMs: number = DBX_TIMEOUT_MS
): Promise<number> {
    const resolved = resolveDbx(cwd);
    return new Promise<number>(resolve => {
        const child = spawnCross(resolved.exe, [...resolved.args, ...args], {
            cwd,
            env: process.env,
            stdio: 'inherit',
            ...(timeoutMs > 0 ? { timeoutMs } : {}),
        });
        child.on('error', () => resolve(1));
        child.on('exit', code => resolve(code ?? 0));
    });
}

/**
 * Wrap a one-shot run so a request that arrives while it is in flight triggers
 * exactly one more run when the current one finishes. Used by the plugin's
 * debounced watch sync: dropping such a request would leave the generated files
 * stale until the next change.
 */
export function createSerializedRunner(run: () => Promise<number>): () => Promise<number> {
    let busy = false;
    let pending = false;
    return async () => {
        if (busy) {
            pending = true;
            return 0;
        }
        busy = true;
        let code = 0;
        try {
            do {
                pending = false;
                code = await run();
            } while (pending);
        } finally {
            busy = false;
        }
        return code;
    };
}

/** Quote a value for a shell command line when it needs it. */
function shellPart(value: string): string {
    return /[\s"'&|<>^()]/.test(value) ? `"${value.replace(/"/g, '\\"')}"` : value;
}

/**
 * The shell command Vite Task runs for a `dbx` subcommand. Vite Task runs the
 * `command` string through a shell, so instead of relying on `dbx` being on
 * `PATH` (an env-dependent lookup that can miss or pick a stale global) the
 * command is built from {@link resolveDbx} — the project's own binary, or the
 * pinned `npx` fallback — resolved when the config loads. `resolveDbx` warns
 * when it has to fall back, so a missing environment is visible rather than
 * silent.
 */
export function dbxTaskCommand(subcommand: string, cwd: string = process.cwd()): string {
    const resolved = resolveDbx(cwd);
    return [...[resolved.exe, ...resolved.args].map(shellPart), subcommand].join(' ');
}

/** The Vite+ tasks the wrapper registers, keyed by task name. */
export interface DbxTask {
    /** The shell command Vite Task runs. */
    command: string;
}

/**
 * The Vite+ tasks the wrapper registers, keyed by task name. The `command`s are
 * computed **lazily** (as getters): spreading `{ ...DBX_TASKS }` into
 * `run.tasks` still resolves them at config-load time, but merely importing
 * `vite-plugin-dbx` no longer runs {@link resolveDbx} (which would warn
 * about `dbx` resolution for consumers that never use these tasks).
 */
export const DBX_TASKS: Record<'dbx:sync' | 'dbx:check', DbxTask> = {
    get 'dbx:sync'(): DbxTask {
        return { command: dbxTaskCommand('sync') };
    },
    get 'dbx:check'(): DbxTask {
        return { command: dbxTaskCommand('sync --check') };
    },
};

export interface DbxPluginOptions {
    /** Project root (default: the resolved Vite root). */
    cwd?: string;
    /** Run `dbx sync` before the dev server / build. @default `true` */
    sync?: boolean;
    /**
     * Run `dbx sync --check` and fail the build when generated files are out of
     * date (default: true when `CI` is set in the environment).
     */
    check?: boolean;
    /** Re-sync when a dbx input file changes in watch mode. @default `true` */
    watch?: boolean;
    /** Debounce (ms) for watch-triggered syncs. @default `150` */
    debounce?: number;
    /**
     * The toolchain config carried inline. This is what makes a `dbx.config.*`
     * optional in plugin mode. The `vite` section is deliberately omitted: the
     * Vite config is the user config here, so the plugin never tries to own it.
     */
    toolchain?: DbxPluginToolchain;
}

/** dbx input files whose change should trigger a re-sync in watch mode. */
const WATCH_INPUTS = [
    /dbx\.config\.(?:json|[cm]?[jt]s)$/,
    /vite\.config\.[cm]?[jt]s$/,
    /tsconfig\.(?:default|workspaces|monorepo)\.json$/,
];

/** Whether a changed file should trigger the plugin's debounced re-sync. */
export function isDbxWatchInput(id: string): boolean {
    return WATCH_INPUTS.some(pattern => pattern.test(id));
}

/** A Vite log level for a dbx logger level (`success` -> `info`). */
function viteLogLevel(level: string | undefined): 'info' | 'warn' | 'error' | 'silent' | undefined {
    if (level === 'debug' || level === 'success' || level === 'info') return 'info';
    if (level === 'warn' || level === 'error' || level === 'silent') return level;
    return undefined;
}

/** Adapt a custom {@link ToolchainLogger} to Vite's `Logger`. */
function viteLogger(custom: ToolchainLogger) {
    return {
        hasWarned: false,
        info: (message: string) => custom.info(message),
        warn: (message: string) => custom.warn(message),
        warnOnce: (message: string) => custom.warn(message),
        error: (message: string) => custom.error(message),
        clearScreen: () => {},
        hasErrorLogged: () => false,
        hasInfo: () => true,
        hasWarn: () => true,
        hasError: () => true,
        debug: (message: string) => custom.debug(message),
    };
}

/**
 * The Vite config derived from the dbx sections via plugin lifecycles:
 * `logger` -> `logLevel`/`customLogger`, `watch` -> `server.watch`, and (only on
 * Vite+) `fmt`/`lint` -> the Vite+ formatter/linter. Pure Vite gets just the
 * standard options; nothing Vite+ specific is required.
 */
async function pluginViteConfig(
    toolchain: ToolchainConfig,
    userConfig: Record<string, unknown>,
    root: string
): Promise<ViteUserConfig | undefined> {
    const out: Record<string, unknown> = {};

    const loggerSetting = sectionEnabled(toolchain.logger)
        ? sectionConfig(toolchain.logger)
        : undefined;
    if (loggerSetting) {
        const level = viteLogLevel(loggerSetting.level);
        if (level) out.logLevel = level;
        if (loggerSetting.logger) out.customLogger = viteLogger(loggerSetting.logger);
    }

    const watchSetting = sectionEnabled(toolchain.watch)
        ? sectionConfig(toolchain.watch)
        : undefined;
    if (watchSetting?.exclude !== undefined) {
        const server = isPlainObject(userConfig.server) ? userConfig.server : {};
        const existing = isPlainObject(server.watch) ? server.watch : {};
        out.server = { ...server, watch: { ...existing, ignored: watchSetting.exclude } };
    }

    const result =
        Object.keys(out).length > 0
            ? (applyReplacementsDeep(out, resolveTokens(toolchain)) as Record<string, unknown>)
            : {};
    Object.assign(result, await pluginToolingConfig(toolchain, userConfig, root));
    return Object.keys(result).length > 0 ? (result as ViteUserConfig) : undefined;
}

/**
 * The Vite+ `fmt` / `lint` the dbx sections resolve to, merged over the user's
 * own top-level `fmt` / `lint`. Empty for a project that does not declare Vite+:
 * pure Vite must not receive unknown options just because a global `vp` exists.
 * A top-level value built by `viteFmt()` / `viteLint()` is already resolved, so it
 * is left as it is.
 */
async function pluginToolingConfig(
    toolchain: ToolchainConfig,
    userConfig: Record<string, unknown>,
    root: string
): Promise<{ fmt?: unknown; lint?: unknown }> {
    if (!declaresVitePlus(root)) return {};
    // Oxc is used only when it is the active formatter/linter. A bare
    // `fmt: true` / `lint: true` falls back to the shared defaults; another
    // tool disables the Vite+ formatter/linter instead of running Oxc.
    const { fmt, lint } = viteToolingConfig(toolchain);
    const derived = viteConfigObject({
        fmt,
        lint,
    } as ToolchainViteConfig) as { fmt?: unknown; lint?: unknown };
    const out: { fmt?: unknown; lint?: unknown } = {};
    for (const key of ['fmt', 'lint'] as const) {
        const value = derived[key];
        const existing = userConfig[key];
        if (value === undefined || dbxToolingSection(existing) !== undefined) continue;
        out[key] =
            isPlainObject(existing) && isPlainObject(value) ? deepMerge(existing, value) : value;
    }
    if (isPlainObject(out.fmt)) {
        const customGroups = await resolveFmtCustomGroups({ cwd: root });
        out.fmt = applyFmtCustomGroups(out.fmt as ToolchainOxfmtConfig, customGroups);
    }
    return applyReplacementsDeep(out, resolveTokens(toolchain)) as {
        fmt?: unknown;
        lint?: unknown;
    };
}

/**
 * The toolchain config a `dbx()` plugin works with: the project's
 * `dbx.config.*` (when one loads) with the plugin's inline options layered on
 * top, or just the inline options.
 */
async function pluginToolchain(inline: DbxPluginToolchain, root: string): Promise<ToolchainConfig> {
    const hasInline = Object.keys(inline).length > 0;
    try {
        const loaded = await loadToolchainConfig(root, {
            tolerant: true,
            skipHooks: true,
            skipPluginProbe: true,
        });
        return hasInline
            ? mergePluginLayer(loaded.config, inline as ToolchainConfig)
            : loaded.config;
    } catch {
        // Keep the inline config when no dbx.config can be loaded.
        return inline as ToolchainConfig;
    }
}

/** The installed `vite-plus` version for `root`, if it can be read. */
function installedVitePlusVersion(root: string): string | undefined {
    let dir = path.resolve(root);
    for (;;) {
        try {
            const pkg = JSON.parse(
                fs.readFileSync(
                    path.join(dir, 'node_modules', 'vite-plus', 'package.json'),
                    'utf-8'
                )
            ) as { version?: unknown };
            if (typeof pkg.version === 'string') return pkg.version;
        } catch {
            // Not installed here; keep walking up.
        }
        if (fs.existsSync(path.join(dir, '.git'))) return undefined;
        const parent = path.dirname(dir);
        if (parent === dir) return undefined;
        dir = parent;
    }
}

/**
 * Whether this `vite-plus` reads `fmt` / `lint` only from the config as
 * declared. From 1.11 on, `vp fmt` / `vp lint` / `vp check` read those fields
 * without running any plugin `config` hook, so the plugin cannot supply them.
 */
export function vitePlusIgnoresPluginTooling(version: string | undefined): boolean {
    const match = version ? /^(\d+)\.(\d+)/.exec(version) : null;
    if (!match) return false;
    const major = Number(match[1]);
    const minor = Number(match[2]);
    return major > 1 || (major === 1 && minor >= 11);
}

/**
 * A Vite / Vite+ plugin that runs `@deltabox/toolchain` in the Vite pipeline:
 * carries the config inline, derives the Vite options from the dbx sections,
 * runs `dbx sync` before dev/build (or `dbx sync --check` in CI) and re-syncs
 * when a dbx input changes. Add it to `plugins`; spread {@link DBX_TASKS} into
 * `run.tasks` for the `vp run dbx:*` tasks.
 */
export function dbx(options: DbxPluginOptions = {}): Plugin {
    const check = options.check ?? Boolean(process.env.CI);
    const sync = options.sync ?? true;
    const watch = options.watch ?? true;
    const debounce = options.debounce ?? 150;
    const inline = options.toolchain ?? {};
    assertWorkspaceEnabledScope(inline as ToolchainConfig, 'vite plugin');

    const descriptor: DbxPluginDescriptor = {
        toolchain: inline,
        ...(options.cwd ? { cwd: options.cwd } : {}),
        sync,
        check,
        watch,
        debounce,
    };

    let root = options.cwd ?? process.cwd();
    let timer: ReturnType<typeof setTimeout> | undefined;

    const syncNow = createSerializedRunner(() => runDbx(['sync'], root));

    const schedule = (): void => {
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => {
            void syncNow().then(code => {
                if (code !== 0) logger.warn('dbx sync failed; continuing with stale files.');
            });
        }, debounce);
    };

    const plugin: Plugin = {
        name: DBX_PLUGIN_NAME,
        enforce: 'pre',
        async config(userConfig) {
            const toolchain = await pluginToolchain(inline, root);
            const result = await pluginViteConfig(
                toolchain,
                userConfig as Record<string, unknown>,
                root
            );
            if (
                (result?.fmt !== undefined || result?.lint !== undefined) &&
                vitePlusIgnoresPluginTooling(installedVitePlusVersion(root))
            ) {
                const keys = (['fmt', 'lint'] as const).filter(key => result?.[key] !== undefined);
                throw new Error(
                    `deltabox-toolchain: vite-plus 1.11+ does not read ${keys.join('/')} from plugins, so \`vp fmt\` / \`vp lint\` / \`vp check\` would ignore the dbx() settings. Move them to the top level of the config: ${keys
                        .map(key =>
                            key === 'fmt' ? '`fmt: viteFmt({ oxc })`' : '`lint: viteLint({ oxc })`'
                        )
                        .join(', ')}.`
                );
            }
            return result;
        },
        configResolved(config) {
            root = options.cwd ?? config.root;
        },
        async buildStart() {
            if (check) {
                const code = await runDbx(['sync', '--check'], root);
                if (code !== 0) {
                    this.error(
                        'deltabox-toolchain: generated files are out of date — run `dbx sync`.'
                    );
                }
                return;
            }
            if (sync) {
                const code = await syncNow();
                if (code !== 0) {
                    this.error('deltabox-toolchain: `dbx sync` failed; generated files are stale.');
                }
            }
        },
        watchChange(id) {
            if (!watch || !sync) return;
            if (isDbxWatchInput(id)) schedule();
        },
    };

    // Mark the plugin so the config loader can recover the inline options.
    Object.defineProperty(plugin, DBX_PLUGIN_SYMBOL, {
        value: descriptor,
        enumerable: false,
    });
    return plugin;
}
