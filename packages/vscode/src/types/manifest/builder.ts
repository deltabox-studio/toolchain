import type { InvertRecord, Merge, OmitDeep, ReadonlyDeep } from 'type-fest';

import type { CleanArray, CleanTuple } from '@deltabox/toolchain-shared/types';

import type { ICommand, IExtensionPackageJson } from '../common.js';
import type { MappedShorthandPath, PathHead } from '../utility.js';
import type { ExtensionBaseConstantsOptions, ExtensionBaseBaseConstants } from './base.js';

export interface IExtensionManifestBase<
    Options extends ExtensionManifestBuilderOptions,
    ContextMeta extends ExtensionManifestContextMeta,
    Context extends ExtensionManifestContext<Options, ContextMeta>,
    ExtraOptions = {},
> {
    readonly ctx: Context;
    readonly name: Context['constants']['EXTENSION_NAME'];
    readonly displayName: Context['constants']['EXTENSION_DISPLAY_NAME'];
    readonly publisher: Context['constants']['EXTENSION_PUBLISHER'];
    readonly version: Options['version'];
    readonly engines: Options['engines'];
    options: ExtensionManifestBuilderConfig<
        Omit<Options, keyof ExtensionManifestContextBase>,
        ContextMeta,
        Context,
        ExtraOptions
    > &
        Record<string & {}, unknown>;
}

export type ExtensionManifestContext<
    TOptions extends ExtensionManifestBuilderOptions,
    TContextMeta extends ExtensionManifestContextMeta,
    ContextConstants extends ExtensionManifestContextConstants<TOptions> =
        ExtensionManifestContextConstants<TOptions>,
    ContextMeta extends ResolveContextMeta<TOptions, ContextConstants, TContextMeta> =
        ResolveContextMeta<TOptions, ContextConstants, TContextMeta>,
> = {
    constants: ContextConstants;
    meta: ContextMeta;
} & ExtensionManifestContextBase;

type ResolveContextMeta<
    Options extends ExtensionManifestBuilderOptions,
    Constants extends ExtensionManifestContextConstants<Options>,
    Meta extends ExtensionManifestContextMeta,
> =
    Meta extends ExtensionManifestContextMeta<
        any,
        any,
        any,
        any,
        infer ViewContainerIds,
        infer ViewIds,
        infer CommandIds,
        any,
        any,
        any,
        any,
        any,
        any
    >
        ? ExtensionManifestContextMeta<
              Extract<ViewContainerIds, readonly string[]>,
              Extract<ViewIds, readonly string[]>,
              Extract<CommandIds, readonly string[]>,
              Constants['EXTENSION_COMMAND_PREFIX']
          >
        : Meta;

export type ExtensionManifestContextBase = {
    cwd: string;
    pkgJsonFilename: string;
};

export type ExtensionManifestContextGetPackageJsonOptions = {
    cwd?: string;
    filename?: string;
};

export type ExtensionManifestContextConstants<Options extends ExtensionManifestBuilderOptions> =
    ExtensionBaseBaseConstants<Options>;

export type ExtensionManifestContextMeta<
    TViewContainerIds extends readonly string[] = readonly string[],
    TViewIds extends readonly string[] = readonly string[],
    TCommandIds extends readonly string[] = readonly string[],
    Scope extends string = string,
    ViewContainerIds extends readonly string[] = CleanTuple<TViewContainerIds>,
    ViewIds extends readonly string[] = CleanTuple<TViewIds>,
    CommandIds extends readonly string[] = CleanTuple<TCommandIds>,
    MappedViewContainerIds extends Record<string, string> = MappedShorthandPath<
        ViewContainerIds[number],
        ViewContainerIds[number]
    >,
    MappedViewIds extends Record<string, string> = MappedShorthandPath<
        ViewIds[number],
        PathHead<ViewIds[number]>
    >,
    MappedCommandIds extends Record<string, string> = MappedShorthandPath<
        CommandIds[number],
        Scope
    >,
    ViewContainerIdsShort = ((string & {}) | CleanArray<(keyof MappedCommandIds)[]>[number])[],
    ViewIdsShort = ((string & {}) | CleanArray<(keyof MappedCommandIds)[]>[number])[],
    CommandIdsShort = ((string & {}) | CleanArray<(keyof MappedCommandIds)[]>[number])[],
> = {
    viewContainerIds: ViewContainerIds;
    viewIds: ViewIds;
    commandIds: CommandIds;

    viewContainerIdsShort: ViewContainerIdsShort;
    viewIdsShort: ViewIdsShort;
    commandIdsShort: CommandIdsShort;

    viewContainerMappedIds: MappedViewContainerIds;
    viewMappedIds: MappedViewIds;
    commandMappedIds: MappedCommandIds;

    viewContainerMappedIdsInverted: InvertRecord<
        Extract<MappedViewContainerIds, Record<string, string>>
    >;
    viewMappedIdsInverted: InvertRecord<Extract<MappedViewIds, Record<string, string>>>;
    commandMappedIdsInverted: InvertRecord<Extract<MappedCommandIds, Record<string, string>>>;
};

export type PopulateContextMetaArray<
    Meta extends ExtensionManifestContextMeta,
    K extends keyof Meta,
    T extends readonly string[],
> = {
    [Key in keyof Meta]: Key extends K
        ? Meta[Key] extends readonly string[]
            ? [...Meta[Key], ...T]
            : Meta[Key]
        : Meta[Key];
};

/** Map a command tuple to the tuple of its literal command ids. */
export type CommandIdTuple<T extends readonly ICommand[]> = {
    [K in keyof T]: T[K]['command'];
};

/** Add command ids and rebuild their shorthand map. */
export type WithCommandIds<
    Meta extends ExtensionManifestContextMeta,
    T extends readonly string[],
    Scope extends string = string,
> = Omit<Meta, 'commandIds' | 'commandMappedIds'> & {
    commandIds: [...Meta['commandIds'], ...T];
    commandMappedIds: MappedShorthandPath<[...Meta['commandIds'], ...T][number], Scope>;
};

/** Add view ids and rebuild their shorthand map. */
export type WithViewIds<
    Meta extends ExtensionManifestContextMeta,
    T extends readonly string[],
> = Omit<Meta, 'viewIds' | 'viewMappedIds'> & {
    viewIds: [...Meta['viewIds'], ...T];
    viewMappedIds: MappedShorthandPath<
        [...Meta['viewIds'], ...T][number],
        PathHead<[...Meta['viewIds'], ...T][number]>
    >;
};

/** Add view container ids and rebuild their shorthand map. */
export type WithViewContainerIds<
    Meta extends ExtensionManifestContextMeta,
    T extends readonly string[],
> = Omit<Meta, 'viewContainerIds' | 'viewContainerMappedIds'> & {
    viewContainerIds: [...Meta['viewContainerIds'], ...T];
    viewContainerMappedIds: MappedShorthandPath<
        [...Meta['viewContainerIds'], ...T][number],
        [...Meta['viewContainerIds'], ...T][number]
    >;
};

export type CreateExtensionManifestOptions = ExtensionManifestBuilderOptions<
    Partial<ExtensionBaseConstantsOptions>
>;

export type CreateExtensionManifestOverrides = Partial<CreateExtensionManifestOptions>;

export type CreateExtensionManifestOverridesHandler<
    Instance extends IExtensionManifestBase<any, any, any, any>,
> = CreateExtensionManifestOverrides | ((instance: Instance) => CreateExtensionManifestOverrides);

export type ExtensionManifestBuilderSetOptions<Instance, T> =
    | ExtensionManifestBuilderSetHandler<Instance, T>
    | T;

export type ExtensionManifestBuilderSetHandler<Instance, T> = (instance: Instance) => T;

export type ExtensionManifestBuilderOptions<
    BaseConstantsOptions extends Partial<ExtensionBaseConstantsOptions> =
        Partial<ExtensionBaseConstantsOptions>,
> = Merge<BaseConstantsOptions, ReadonlyDeep<ExtensionManifestBuilderBaseOptions>> &
    Partial<ExtensionManifestContextBase>;

export type ExtensionManifestBuilderBaseOptions = Readonly<
    OmitDeep<IExtensionPackageJson, ExtensionManifestBuilderOmittedBaseOptions>
>;

export type ExtensionManifestBuilderConfig<
    Options extends ExtensionManifestBuilderOptions,
    ContextMeta extends ExtensionManifestContextMeta,
    Context extends ExtensionManifestContext<Options, ContextMeta>,
    ExtraOptions = {},
> = Merge<
    {
        readonly [
            K in Exclude<
                keyof IExtensionManifestBase<Options, ContextMeta, Context, any>,
                'ctx' | 'options'
            >
        ]: IExtensionManifestBase<Options, ContextMeta, Context, any>[K];
    },
    {
        readonly [K in Exclude<keyof Options, ExtensionManifestBuilderReadonlyMembers>]: Options[K];
    } & {
        [K in keyof ExtraOptions]: ExtraOptions[K];
    }
>;

export type ExtensionManifestBuilderReadonlyMembers =
    | keyof ExtensionBaseConstantsOptions
    | 'version'
    | 'engines';

export type ExtensionManifestBuilderOmittedBaseOptions =
    | 'contributes.colors'
    | 'contributes.commands'
    | 'contributes.configuration'
    | 'contributes.menus'
    | 'contributes.viewsContainers'
    | 'contributes.viewsWelcome'
    | 'contributes.views'
    | keyof ExtensionBaseConstantsOptions;
