import type { Merge } from 'type-fest';

import type { getExtensionBaseConstants } from '../../constants/index.js';

export type ExtensionManifest = (typeof import('../../manifest/index.js'))['extensionManifest'];
export type ExtensionManifestOptions = ExtensionManifest['options'];
export type ExtensionConstants = ExtensionManifest['ctx']['constants'];
export type ExtensionPublisher = ExtensionConstants['EXTENSION_PUBLISHER'];
export type ExtensionScope = ExtensionConstants['EXTENSION_SCOPE'];
export type ExtensionId = ExtensionConstants['EXTENSION_ID'];
export type ExtensionIdShort = ExtensionConstants['EXTENSION_ID_SHORT'];
export type ExtensionName = ExtensionConstants['EXTENSION_NAME'];
export type ExtensionDisplayName = ExtensionConstants['EXTENSION_DISPLAY_NAME'];
export type ExtensionManifestContributesOptions = ExtensionManifestOptions['contributes'];

export type ExtensionBaseConstantsOptions = {
    publisher: string;
    name: string;
    displayName: string;
    /** Identifier scope for commands/settings/colors (defaults to the publisher). */
    scope?: string;
    /** View container id for the contributed views (defaults to the publisher). */
    viewContainerId?: string;
};

export type ExtensionConstantBaseMapping<
    T extends Partial<ExtensionBaseConstantsOptions> = ExtensionBaseConstantsOptions,
> = {
    [
        K in keyof ExtensionBaseConstantsOptions as K extends 'scope' | 'viewContainerId'
            ? never
            : `EXTENSION_${Uppercase<Extract<K extends 'displayName' ? 'display_name' : K, string>>}`
    ]: T[K];
};

export type ExtensionConstantBaseMap<
    Mapping extends ExtensionConstantBaseMapping<any> = ExtensionConstantBaseMapping,
> = Merge<
    Mapping,
    {
        EXTENSION_ID_SHORT: Mapping['EXTENSION_PUBLISHER'];
        EXTENSION_ID: `${Mapping['EXTENSION_PUBLISHER']}.${Mapping['EXTENSION_NAME']}`;
    }
>;

export type ExtensionBaseBaseConstants<
    T extends Partial<ExtensionBaseConstantsOptions> = ExtensionBaseConstantsOptions,
> = ReturnType<typeof getExtensionBaseConstants<T>>;
