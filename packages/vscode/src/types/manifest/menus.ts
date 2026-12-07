import type { UnionToIntersection } from 'type-fest';

import type { MappedShorthandPath } from '../utility.js';
import type { ExtensionManifestContributesOptions } from './base.js';
import type { ExtensionCommandPrefix } from './commands.js';

export type ExtensionMenuCommandId<Context extends ExtensionMenuContext = ExtensionMenuContext> = {
    [K in Context]: ExtensionMenuCommandIdMap[K][keyof ExtensionMenuCommandIdMap[K]];
}[Context];
export type ExtensionMenuCommandIdShort<
    Context extends ExtensionMenuContext = ExtensionMenuContext,
> = {
    [K in Context]: Extract<keyof ExtensionMenuCommandIdMap[K], string>;
}[Context];
export type ExtensionMenuCommandIdMap = UnionToIntersection<{
    [K in ExtensionMenuContext]: MappedShorthandPath<
        ExtensionMenu[K]['command'],
        ExtensionCommandPrefix
    >;
}>;
export type ExtensionMenuContext = keyof ExtensionMenus;
export type ExtensionMenu = {
    [K in ExtensionMenuContext]: ExtensionMenus[K][number];
};
export type ExtensionMenus = ExtensionManifestContributesOptions['menus'];
