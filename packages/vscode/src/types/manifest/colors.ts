import type { MappedShorthandPath } from '../utility.js';
import type { ExtensionManifestContributesOptions, ExtensionScope } from './base.js';

export type ExtensionColorId = ExtensionColor['id'];
export type ExtensionColorIdShort = keyof ExtensionColorIdMap;
export type ExtensionColorIdMap<Scope extends string = ExtensionScope> = MappedShorthandPath<
    ExtensionColorId,
    Scope
>;
export type ExtensionColor = ExtensionColors[number];
export type ExtensionColors = ExtensionManifestContributesOptions['colors'];
