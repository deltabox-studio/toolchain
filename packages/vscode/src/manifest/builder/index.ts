import {
    type ExtensionManifestContext,
    type ExtensionManifestContextMeta,
    type CreateExtensionManifestOptions,
} from '../../types/manifest/builder.js';
import { ExtensionManifestBuilderInstance } from './instance/index.js';

export class ExtensionManifestBuilder<
    const Options extends CreateExtensionManifestOptions,
    ContextMeta extends ExtensionManifestContextMeta,
> extends ExtensionManifestBuilderInstance<
    Options,
    ContextMeta,
    ExtensionManifestContext<Options, ContextMeta>
> {
    constructor(options: Options) {
        super(options);
    }
}

export function defineExtensionManifest<const Options extends CreateExtensionManifestOptions>(
    options: Options
) {
    return new ExtensionManifestBuilder<Options, ExtensionManifestContextMeta<[], [], []>>(options);
}
