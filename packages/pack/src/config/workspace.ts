import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Alias the private `@deltabox/toolchain/<name>` workspace specifiers to their
 * `src` for repo-local tsdown builds.
 *
 * The published package exposes these as real subpaths (`./shared`, `./core`,
 * ...), but the per-workspace builds run before the root `dist` exists, so the
 * repo aliases them back to source (mirroring each workspace's pack config). This helper is
 * repo-internal: it is not re-exported from `src/index.ts`.
 */
export function workspacePackageAliases(): Record<string, string> {
    return {
        '@deltabox/toolchain/shared/changelog': '@deltabox/toolchain-shared/changelog',
        '@deltabox/toolchain/shared/cli': '@deltabox/toolchain-shared/cli',
        '@deltabox/toolchain/shared/cli/bin': '@deltabox/toolchain-shared/cli/bin',
        '@deltabox/toolchain/shared/cli/global-paths':
            '@deltabox/toolchain-shared/cli/global-paths',
        '@deltabox/toolchain/shared/cli/logger': '@deltabox/toolchain-shared/cli/logger',
        '@deltabox/toolchain/shared/cli/run': '@deltabox/toolchain-shared/cli/run',
        '@deltabox/toolchain/shared/cli/spinner': '@deltabox/toolchain-shared/cli/spinner',
        '@deltabox/toolchain/shared/config': '@deltabox/toolchain-shared/config',
        '@deltabox/toolchain/shared/defaults': '@deltabox/toolchain-shared/defaults',
        '@deltabox/toolchain/shared/fs': '@deltabox/toolchain-shared/fs',
        '@deltabox/toolchain/shared/fs/ignore': '@deltabox/toolchain-shared/fs/ignore',
        '@deltabox/toolchain/shared/fs/utils': '@deltabox/toolchain-shared/fs/utils',
        '@deltabox/toolchain/shared/node': '@deltabox/toolchain-shared/node',
        '@deltabox/toolchain/shared/tooling': '@deltabox/toolchain-shared/tooling',
        '@deltabox/toolchain/shared/tooling/vite-project':
            '@deltabox/toolchain-shared/tooling/vite-project',
        '@deltabox/toolchain/shared/types': '@deltabox/toolchain-shared/types',
        '@deltabox/toolchain/shared/utils': '@deltabox/toolchain-shared/utils',
        '@deltabox/toolchain/config/cli': '@deltabox/toolchain-config/cli',
        '@deltabox/toolchain/config': '@deltabox/toolchain-config',
        '@deltabox/toolchain/core/fmt': '@deltabox/toolchain-core/fmt',
        '@deltabox/toolchain/core/lint': '@deltabox/toolchain-core/lint',
        '@deltabox/toolchain/core/types': '@deltabox/toolchain-core/types',
        '@deltabox/toolchain/core': '@deltabox/toolchain-core',
        '@deltabox/toolchain/changelog/cli': '@deltabox/toolchain-changelog/cli',
        '@deltabox/toolchain/changelog': '@deltabox/toolchain-changelog',
        '@deltabox/toolchain/tsconfig/cli': '@deltabox/toolchain-tsconfig/cli',
        '@deltabox/toolchain/tsconfig': '@deltabox/toolchain-tsconfig',
        '@deltabox/toolchain/pack/cli': '@deltabox/toolchain-pack/cli',
        '@deltabox/toolchain/pack/config/node': '@deltabox/toolchain-pack/config/node',
        '@deltabox/toolchain/pack': '@deltabox/toolchain-pack',
        '@deltabox/toolchain/docker': '@deltabox/toolchain-docker',
        '@deltabox/toolchain/project/cli': '@deltabox/toolchain-project/cli',
        '@deltabox/toolchain/project': '@deltabox/toolchain-project',
        '@deltabox/toolchain/migrate/cli': '@deltabox/toolchain-migrate/cli',
        '@deltabox/toolchain/migrate': '@deltabox/toolchain-migrate',
        '@deltabox/toolchain/mcp/cli': '@deltabox/toolchain-mcp/cli',
        '@deltabox/toolchain/mcp': '@deltabox/toolchain-mcp',
        '@deltabox/toolchain/template/cli': '@deltabox/toolchain-template/cli',
        '@deltabox/toolchain/template': '@deltabox/toolchain-template',
        '@deltabox/toolchain/vite/cli': 'vite-plugin-dbx/cli',
        '@deltabox/toolchain/vite': 'vite-plugin-dbx',
        'vite-plugin-dbx/cli': 'vite-plugin-dbx/cli',
        'vite-plugin-dbx': 'vite-plugin-dbx',
    };
}

export function workspaceSourceAliases(root?: string): Record<string, string> {
    const repo = root ?? fileURLToPath(new URL('../../../../', import.meta.url));
    const pkg = (name: string): string => path.join(repo, 'packages', name, 'src', 'index.ts');
    const sub = (name: string, entry: string): string =>
        path.join(repo, 'packages', name, 'src', entry);

    return {
        '@deltabox/toolchain/shared/changelog': sub('shared', 'changelog/index.ts'),
        '@deltabox/toolchain/shared/cli': sub('shared', 'cli/index.ts'),
        '@deltabox/toolchain/shared/cli/bin': sub('shared', 'cli/bin.ts'),
        '@deltabox/toolchain/shared/cli/global-paths': sub('shared', 'cli/global-paths.ts'),
        '@deltabox/toolchain/shared/cli/logger': sub('shared', 'cli/logger.ts'),
        '@deltabox/toolchain/shared/cli/run': sub('shared', 'cli/run.ts'),
        '@deltabox/toolchain/shared/cli/spinner': sub('shared', 'cli/spinner.ts'),
        '@deltabox/toolchain/shared/config': sub('shared', 'config/index.ts'),
        '@deltabox/toolchain/shared/defaults': sub('shared', 'defaults/index.ts'),
        '@deltabox/toolchain/shared/fs': sub('shared', 'fs/index.ts'),
        '@deltabox/toolchain/shared/fs/ignore': sub('shared', 'fs/ignore.ts'),
        '@deltabox/toolchain/shared/fs/utils': sub('shared', 'fs/utils.ts'),
        '@deltabox/toolchain/shared/node': sub('shared', 'node.ts'),
        '@deltabox/toolchain/shared/tooling': sub('shared', 'tooling/index.ts'),
        '@deltabox/toolchain/shared/tooling/vite-project': sub('shared', 'tooling/vite-project.ts'),
        '@deltabox/toolchain/shared/types': sub('shared', 'types/index.ts'),
        '@deltabox/toolchain/shared/utils': sub('shared', 'utils/index.ts'),
        '@deltabox/toolchain/config/cli': sub('config', 'cli/index.ts'),
        '@deltabox/toolchain/config': pkg('config'),
        '@deltabox/toolchain/core/fmt': sub('core', 'fmt/index.ts'),
        '@deltabox/toolchain/core/lint': sub('core', 'lint/index.ts'),
        '@deltabox/toolchain/core/types': sub('core', 'types/index.ts'),
        '@deltabox/toolchain/core': pkg('core'),
        '@deltabox/toolchain/changelog/cli': sub('changelog', 'cli/index.ts'),
        '@deltabox/toolchain/changelog': pkg('changelog'),
        '@deltabox/toolchain/tsconfig/cli': sub('tsconfig', 'cli/index.ts'),
        '@deltabox/toolchain/tsconfig': pkg('tsconfig'),
        '@deltabox/toolchain/pack/cli': sub('pack', 'cli/index.ts'),
        '@deltabox/toolchain/pack/config/node': sub('pack', 'config/node.ts'),
        '@deltabox/toolchain/pack': pkg('pack'),
        '@deltabox/toolchain/docker': pkg('docker'),
        '@deltabox/toolchain/project/cli': sub('project', 'cli/index.ts'),
        '@deltabox/toolchain/project': pkg('project'),
        '@deltabox/toolchain/migrate/cli': sub('migrate', 'cli/index.ts'),
        '@deltabox/toolchain/migrate': pkg('migrate'),
        '@deltabox/toolchain/mcp/cli': sub('mcp', 'cli/index.ts'),
        '@deltabox/toolchain/mcp': pkg('mcp'),
        '@deltabox/toolchain/template/cli': sub('template', 'cli/index.ts'),
        '@deltabox/toolchain/template': pkg('template'),
        '@deltabox/toolchain/vite/cli': sub('vite', 'cli/index.ts'),
        '@deltabox/toolchain/vite': pkg('vite'),
        'vite-plugin-dbx/cli': sub('vite', 'cli/index.ts'),
        'vite-plugin-dbx': pkg('vite'),
    };
}
