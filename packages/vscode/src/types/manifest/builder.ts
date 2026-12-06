import type { Merge, OmitDeep, ReadonlyDeep } from 'type-fest';

import type { IExtensionPackageJson } from '../common.js';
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
    Options extends ExtensionManifestBuilderOptions,
    ContextMeta extends ExtensionManifestContextMeta,
> = {
    constants: ExtensionManifestContextConstants<Options>;
    meta: ContextMeta;
} & ExtensionManifestContextBase;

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
> = {
    viewContainerIds: ViewContainerIds;
    viewIds: ViewIds;
    commandIds: CommandIds;
};

export type PopulateContextMetaArray<
    Meta extends ExtensionManifestContextMeta,
    K extends keyof Meta,
    T extends readonly string[],
> = {
    [Key in keyof Meta]: Meta[Key] extends infer Arr extends readonly string[]
        ? Key extends K
            ? [...Arr, ...T]
            : [...Arr]
        : Meta[Key];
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

export type ExtensionManifestBuilderBaseOptions = OmitDeep<
    IExtensionPackageJson,
    ExtensionManifestBuilderOmittedBaseOptions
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
