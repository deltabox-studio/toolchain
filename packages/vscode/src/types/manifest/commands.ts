import type { MappedShorthandPath } from '../utility.js';
import type {
    ExtensionConstants,
    ExtensionManifestContributesOptions,
    ExtensionPublisher,
} from './base.js';

export type ExtensionCommandId = ExtensionCommand['command'];
export type ExtensionCommandIdShort<Prefix extends string = ExtensionCommandPrefix> =
    keyof ExtensionCommandIdMap<Prefix>;
export type ExtensionCommandIdMap<Prefix extends string = ExtensionCommandPrefix> =
    MappedShorthandPath<ExtensionCommandId, Prefix>;
export type ExtensionCommandTitle<T extends ExtensionCommandId = ExtensionCommandId> =
    ExtensionCommand extends { readonly command: T } ? ExtensionCommand['title'] : string;
export type ExtensionCommand = ExtensionCommands[number];
export type ExtensionCommands = ExtensionManifestContributesOptions['commands'];

export type ExtensionCommandPrefix = ExtensionConstants['EXTENSION_COMMAND_PREFIX'];
export type ExtensionCommandEnablement = ExtensionConstants['EXTENSION_COMMAND_ENABLEMENT'];
export type ExtensionCommandEnablementId = ExtensionConstants['EXTENSION_COMMAND_ENABLEMENT_ID'];

export type ExtensionCommandEnablementIdShort = keyof ExtensionCommandEnablementMap<
    ExtensionCommandId,
    ExtensionPublisher
>;

export type ExtensionCommandEnablementMap<
    Id extends string,
    Publisher extends string,
> = MappedShorthandPath<Id, Publisher>;
