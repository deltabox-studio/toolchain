// dbx() plugin mode: the shared pack config uses `vp pack`.
import { defineConfig } from 'vite-plus';

import { workspaceViteConfig } from '../../scripts/workspace-vite.js';

export default defineConfig(
    workspaceViteConfig({
        entry: {
            changelog: 'src/changelog/index.ts',
            cli: 'src/cli/index.ts',
            config: 'src/config/index.ts',
            defaults: 'src/defaults/index.ts',
            fs: 'src/fs/index.ts',
            node: 'src/node.ts',
            tooling: 'src/tooling/index.ts',
            types: 'src/types/index.ts',
            utils: 'src/utils/index.ts',
            'cli/bin': 'src/cli/bin.ts',
            'cli/global-paths': 'src/cli/global-paths.ts',
            'cli/logger': 'src/cli/logger.ts',
            'cli/run': 'src/cli/run.ts',
            'cli/spinner': 'src/cli/spinner.ts',
            'fs/utils': 'src/fs/utils.ts',
            'fs/ignore': 'src/fs/ignore.ts',
            'tooling/vite-project': 'src/tooling/vite-project.ts',
        },
    })
);
