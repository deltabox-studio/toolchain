// dbx() plugin mode: the shared pack config uses `vp pack`.
import { defineConfig } from 'vite-plus';

import { workspaceViteConfig } from '../../scripts/workspace-vite.js';

export default defineConfig(
    workspaceViteConfig({
        entry: {
            index: 'src/index.ts',
            fmt: 'src/fmt/index.ts',
            lint: 'src/lint/index.ts',
            migrate: 'src/migrate/index.ts',
            types: 'src/types/index.ts',
        },
    })
);
