import type { Merge } from 'type-fest';

import type { PathLeaf } from '../utility.js';
import type {
    ExtensionConstants,
    ExtensionManifestContributesOptions,
    ExtensionScope,
} from './base.js';
import type { ExtensionCommandPrefix } from './commands.js';

export type ExtensionSettingId = keyof ExtensionSettings['properties'];
export type ExtensionSettingIdShort = keyof ExtensionSettingsIdMap;
export type ExtensionSettingsIdMap<
    Scope extends string = ExtensionScope,
    Prefix extends string = ExtensionCommandPrefix,
> = Merge<_ExtensionSettingsIdMap<Prefix>, _ExtensionScopeSettingsIdMap<Scope, Prefix>>;

type _ExtensionSettingsIdMap<Prefix extends string = ExtensionCommandPrefix> = {
    [K in ExtensionSettingId as PathLeaf<K, Prefix>]: K;
};

type _ExtensionScopeSettingsIdMap<Scope extends string, Prefix extends string> = {
    [
        K in Exclude<
            ExtensionSettingId,
            _ExtensionSettingsIdMap<Prefix>[keyof _ExtensionSettingsIdMap<Prefix>]
        > as PathLeaf<K, Scope>
    ]: K;
};

export type ExtensionSettingsSection = ExtensionConstants['EXTENSION_CONFIGURATION_SECTION'];
export type ExtensionSettings = ExtensionManifestContributesOptions['configuration'];
