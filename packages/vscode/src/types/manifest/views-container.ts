import type { ExtensionManifestContributesOptions } from './base.js';

export type ExtensionViewContainerId = ExtensionViewContainer['id'];
export type ExtensionViewContainerLocation = keyof ExtensionViewsContainer;
export type ExtensionViewContainer = {
    [K in keyof ExtensionViewsContainer]: ExtensionViewsContainer[K];
}[keyof ExtensionViewsContainer][number];
export type ExtensionViewsContainer = ExtensionManifestContributesOptions['viewsContainers'];
