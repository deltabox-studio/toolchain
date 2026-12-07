import type { Merge, OmitDeep, ReadonlyDeep } from 'type-fest';

import type { IExtensionPackageJson } from '../common.js';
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
        infer ViewContainerIds,
        infer ViewIds,
        infer CommandIds,
        any
    >
        ? ExtensionManifestContextMeta<
              ViewContainerIds,
              ViewIds,
              CommandIds,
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
    ViewContainerIds extends readonly string[] = readonly string[],
    ViewIds extends readonly string[] = readonly string[],
    CommandIds extends readonly string[] = readonly string[],
    Scope extends string = string,
> = {
    viewContainerIds: ViewContainerIds;
    viewIds: ViewIds;
    commandIds: CommandIds;
    /** Shorthand -> full id maps, kept in sync by the builder. */
    // View container ids have no prefix, so the map is the identity
    // (`deltabox` -> `deltabox`); passing the id as both source and head makes
    // `PathLeaf` return the id itself instead of stripping a namespace.
    viewContainerMappedIds: MappedShorthandPath<ViewContainerIds[number], ViewContainerIds[number]>;
    viewMappedIds: MappedShorthandPath<ViewIds[number], PathHead<ViewIds[number]>>;
    commandMappedIds: MappedShorthandPath<CommandIds[number], Scope>;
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

export type ExtensionManifestBuilderSetOptions<
    Context extends ExtensionManifestContext<any, any>,
    T,
> = ExtensionManifestBuilderSetHandler<Context, T> | T;

export type ExtensionManifestBuilderSetHandler<
    Context extends ExtensionManifestContext<any, any>,
    T,
> = (ctx: Context) => T;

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
