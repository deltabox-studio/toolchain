// dbx() plugin mode: the shared pack config uses `vp pack`.
import { defineConfig } from 'vite-plus';

import { workspaceViteConfig } from '../../scripts/workspace-vite.js';

export default defineConfig(
    workspaceViteConfig({
        entry: {
            index: 'src/index.ts',
            node: 'src/node.ts',
            'cli/bin': 'src/cli/bin.ts',
            'cli/global-paths': 'src/cli/global-paths.ts',
            'cli/logger': 'src/cli/logger.ts',
            'cli/run': 'src/cli/run.ts',
            'cli/spinner': 'src/cli/spinner.ts',
            'fs/fs-utils': 'src/fs/fs-utils.ts',
            'fs/ignore': 'src/fs/ignore.ts',
            'tooling/vite-defaults': 'src/tooling/vite-defaults.ts',
            'tooling/vite-project': 'src/tooling/vite-project.ts',
        },
    })
);
