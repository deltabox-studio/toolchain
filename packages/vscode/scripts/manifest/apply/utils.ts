import { createExtensionManifest, extensionManifest } from '../../../src/manifest/index.js';
import type { WriteJsonOptions } from '../../../src/types/index.js';
import type { CreateExtensionManifestOverridesHandler } from '../../../src/types/manifest/builder.js';

export function applyManifest<
    TOverrides extends CreateExtensionManifestOverridesHandler<typeof extensionManifest>,
>(
    path: string,
    options?: {
        overrides?: TOverrides;
        writeOptions?: WriteJsonOptions & {
            cwd?: string;
            mergeDepth?: 'top-level' | 'deep';
        };
    }
) {
    const manifest = createExtensionManifest<TOverrides>(options?.overrides);
    const results = manifest.updateJSON(path, manifest.options, {
        writeFile: false,
        ...options?.writeOptions,
    });

    return results;
}
