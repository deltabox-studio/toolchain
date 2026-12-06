import type { ExtensionManifestContributesOptions } from './base.js';

export type ExtensionViewId = ExtensionView['id'];
export type ExtensionView = {
    [K in keyof ExtensionViews]: ExtensionViews[K];
}[keyof ExtensionViews][number];
export type ExtensionViews = ExtensionManifestContributesOptions['views'];
