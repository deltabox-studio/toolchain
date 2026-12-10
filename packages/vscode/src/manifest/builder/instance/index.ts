import type { Merge, ReadonlyDeep } from 'type-fest';

import type {
    IColor,
    ICommand,
    IConfiguration,
    IExtensionContributions,
    IMenu,
    IView,
    IViewContainer,
    IViewWelcome,
    MenuLocation,
    Menus,
    ViewContainers,
    Views,
} from '../../../types/common.js';
import {
    type CommandIdTuple,
    type ExtensionManifestBuilderBaseOptions,
    type ExtensionManifestBuilderOptions,
    type ExtensionManifestBuilderSetOptions,
    type ExtensionManifestContext,
    type ExtensionManifestContextMeta,
    type WithCommandIds,
    type WithViewContainerIds,
    type WithViewIds,
} from '../../../types/manifest/builder.js';
import type { MappedShorthandPath } from '../../../types/utility.js';
import { createMappedShorthandPath, invertObject } from '../../../utils/objects.js';
import { ExtensionManifestBuilderBase } from './base.js';

export abstract class ExtensionManifestBuilderInstance<
    Options extends ExtensionManifestBuilderOptions,
    ContextMeta extends ExtensionManifestContextMeta,
    Context extends ExtensionManifestContext<Options, ContextMeta>,
    ExtraOptions = {},
> extends ExtensionManifestBuilderBase<Options, ContextMeta, Context, ExtraOptions> {
    constructor(options: Options) {
        super(options);
    }

    setOptions<const T extends ExtensionManifestBuilderBaseOptions>(
        this: this,
        options: ExtensionManifestBuilderSetOptions<this, T>
    ) {
        const opts = this.resolveOptions(options);
        const instance = this.extendWithExtraOptions(this.resolveOptions(options));
        const instanceWithOptions = this.extendWithFunction(instance, 'getOptions', (): T => opts);
        return instanceWithOptions;
    }

    setContributes<const T extends ReadonlyDeep<IExtensionContributions>>(
        this: this,
        options: ExtensionManifestBuilderSetOptions<this, T>
    ) {
        const contributes = this.resolveOptions(options);
        const instance = this.extendWithExtraNestedOptions(contributes, 'contributes');

        const instanceWithOptions = this.extendWithFunction(
            instance,
            'getContributesOptions',
            (): T => contributes
        );

        return instanceWithOptions;
    }

    setColor<const T extends ReadonlyDeep<IColor>>(
        this: this,
        color: ExtensionManifestBuilderSetOptions<this, T>
    ) {
        const options = this.resolveOptions(color);
        return this.setColors([options]);
    }

    setColors<const T extends readonly IColor[]>(
        this: this,
        colors: ExtensionManifestBuilderSetOptions<this, T>
    ) {
        const options = this.resolveOptions(colors);
        const instance = this.extendWithExtraNestedOptions({ colors: options }, 'contributes');

        const instanceWithOptions = this.extendWithFunction(
            instance,
            'getColorsOptions',
            (): T => options
        );

        return this.extendWithFunction(
            instanceWithOptions,
            'getColor',
            <
                TScope extends Extract<Context['constants']['EXTENSION_SCOPE'], string>,
                MappedColorId extends MappedShorthandPath<T[number]['id'], TScope>,
                IdShorthand extends Extract<keyof MappedColorId, string>,
            >(
                id: IdShorthand
            ): Extract<T[number], { readonly id: MappedColorId[IdShorthand] }> => {
                return options.find(
                    x => x.id === `${this.ctx.constants.EXTENSION_SCOPE}.${id}`
                ) as any;
            }
        );
    }

    setCommand<const T extends ReadonlyDeep<ICommand>>(
        this: this,
        command: ExtensionManifestBuilderSetOptions<this, T>
    ) {
        const options = this.resolveOptions(command);
        return this.setCommands([options]);
    }

    setCommands<const T extends readonly ICommand[], CommandId extends T[number]['command']>(
        this: this,
        commands: ExtensionManifestBuilderSetOptions<this, T>
    ) {
        const options = this.resolveOptions(commands);
        const value = { commands: options };

        this.ctx.meta.commandIds = [...this.ctx.meta.commandIds, ...options.map(x => x.command)];

        this.ctx.meta.commandMappedIds = createMappedShorthandPath(
            this.ctx.meta.commandIds,
            this.ctx.constants.EXTENSION_COMMAND_PREFIX
        );

        this.ctx.meta.commandIdsShort = [
            ...this.ctx.meta.commandIdsShort,
            ...Object.keys(this.ctx.meta.commandMappedIds),
        ] as any;

        this.ctx.meta.commandMappedIdsInverted = invertObject<any>(this.ctx.meta.commandMappedIds);

        const k = 'contributes' as const;
        const instance = this.extendWithExtraNestedOptions<
            typeof value,
            typeof k,
            WithCommandIds<
                ContextMeta,
                CommandIdTuple<T>,
                Context['constants']['EXTENSION_COMMAND_PREFIX']
            >
        >(value, k);

        const instanceWithOptions = this.extendWithFunction(
            instance,
            'getCommandsOptions',
            (): T => options
        );

        return this.extendWithFunction(
            instanceWithOptions,
            'getCommand',
            <
                MappedCommandId extends MappedShorthandPath<
                    CommandId,
                    Extract<Context['constants']['EXTENSION_COMMAND_PREFIX'], string>
                >,
                IdShorthand extends Extract<keyof MappedCommandId, string>,
            >(
                id: IdShorthand
            ): Extract<T[number], { readonly command: MappedCommandId[IdShorthand] }> => {
                return options.find(
                    x => x.command === `${this.ctx.constants.EXTENSION_COMMAND_PREFIX}.${id}`
                ) as any;
            }
        );
    }

    setViewContainer<
        const ContainerLocation extends string,
        const T extends ReadonlyDeep<IViewContainer>,
    >(
        this: this,
        location: ContainerLocation,
        viewContainer: ExtensionManifestBuilderSetOptions<this, T>
    ) {
        const options = this.resolveOptions(viewContainer);
        return this.setViewsContainer({ [location]: [options] });
    }

    setViewsContainer<
        const T extends ReadonlyDeep<ViewContainers>,
        ContainerId extends T[keyof T][number]['id'],
    >(this: this, viewsContainer: ExtensionManifestBuilderSetOptions<this, T>) {
        const options = this.resolveOptions(viewsContainer);
        const value = { viewsContainers: options };

        const containerKeys = Object.keys(options) as (keyof T)[];

        this.ctx.meta.viewContainerIds = [
            ...this.ctx.meta.viewContainerIds,
            ...containerKeys.flatMap(x => {
                const container = options[x]!;
                return container.map(c => c.id);
            }),
        ];

        this.ctx.meta.viewContainerMappedIds = createMappedShorthandPath(
            this.ctx.meta.viewContainerIds,
            this.ctx.constants.EXTENSION_VIEW_CONTAINER_ID as string
        );

        this.ctx.meta.viewContainerIdsShort = [
            ...this.ctx.meta.viewContainerIdsShort,
            ...Object.keys(this.ctx.meta.commandMappedIds),
        ] as any;

        this.ctx.meta.viewContainerMappedIdsInverted = invertObject<any>(
            this.ctx.meta.viewContainerMappedIds
        );

        const k = 'contributes' as const;
        const instance = this.extendWithExtraNestedOptions<
            typeof value,
            typeof k,
            WithViewContainerIds<ContextMeta, readonly ContainerId[]>
        >(value, k);

        const instanceWithOptions = this.extendWithFunction(
            instance,
            'getViewsContainerOptions',
            (): T => options
        );

        return this.extendWithFunction(
            instanceWithOptions,
            'getViewContainer',
            <ContainerLocation extends keyof T, Id extends ContainerId>(
                location: ContainerLocation,
                id: Id
            ): Extract<T[ContainerLocation][number], { readonly id: Id }> => {
                return options[location]?.find(x => x.id === id) as any;
            }
        );
    }

    setView<
        const ContainerId extends ContextMeta['viewContainerIds'][number] | (string & {}),
        const T extends ReadonlyDeep<IView>,
    >(this: this, viewContainer: ContainerId, view: ExtensionManifestBuilderSetOptions<this, T>) {
        const options = this.resolveOptions(view);
        const views = { [viewContainer]: [options] } as Views<ContainerId, T>;
        return this.setViews<ContainerId, T, Views<ContainerId, T>>(views);
    }

    setViews<
        const TContainerId extends ContextMeta['viewContainerIds'][number] | (string & {}),
        const TView extends ReadonlyDeep<IView>,
        const T extends Views<TContainerId, TView>,
        ViewId extends T[keyof T][number]['id'] = T[keyof T][number]['id'],
    >(this: this, views: ExtensionManifestBuilderSetOptions<this, T>) {
        const options = this.resolveOptions(views);
        const value = { views: options };

        const viewsKeys = Object.keys(options) as (keyof typeof options)[];

        this.ctx.meta.viewIds = [
            ...this.ctx.meta.viewIds,
            ...viewsKeys.flatMap(x => {
                const viewContainer = options[x]!;
                return viewContainer.map(c => c.id);
            }),
        ];

        this.ctx.meta.viewMappedIds = createMappedShorthandPath(
            this.ctx.meta.viewIds,
            this.ctx.constants.EXTENSION_VIEW_CONTAINER_ID as string
        );

        this.ctx.meta.viewIdsShort = [
            ...this.ctx.meta.viewIdsShort,
            ...Object.keys(this.ctx.meta.commandMappedIds),
        ] as any;

        this.ctx.meta.viewMappedIdsInverted = invertObject<any>(this.ctx.meta.viewMappedIds);

        const k = 'contributes' as const;
        const instance = this.extendWithExtraNestedOptions<
            typeof value,
            typeof k,
            WithViewIds<ContextMeta, readonly ViewId[]>
        >(value, k);

        const instanceWithOptions = this.extendWithFunction(
            instance,
            'getViewsOptions',
            (): T => options
        );

        return this.extendWithFunction(
            instanceWithOptions,
            'getView',
            <
                ContainerId extends keyof T,
                Id extends T[ContainerId][number]['id'],
                MappedViewId extends MappedShorthandPath<
                    Id,
                    Extract<Context['constants']['EXTENSION_VIEW_CONTAINER_ID'], string>
                >,
                IdShorthand extends Extract<keyof MappedViewId, string>,
            >(
                containerId: ContainerId,
                viewId: IdShorthand
            ): Extract<T[ContainerId][number], { readonly id: MappedViewId[IdShorthand] }> => {
                const view = options[containerId].find(
                    x => x.id === `${this.ctx.constants.EXTENSION_VIEW_CONTAINER_ID}.${viewId}`
                ) as any;
                if (!view) {
                    throw new Error(
                        `View with id '${viewId}' not found in container with id '${containerId as Extract<ContainerId, string>}'`
                    );
                }
                return view;
            }
        );
    }

    setViewWelcome<
        const ViewId extends ContextMeta['viewIds'][number] | (string & {}),
        const T extends ReadonlyDeep<IViewWelcome<ViewId>>,
    >(this: this, viewWelcome: ExtensionManifestBuilderSetOptions<this, T>) {
        const options = this.resolveOptions(viewWelcome);
        return this.setViewsWelcome([options]);
    }

    setViewsWelcome<
        const ViewId extends ContextMeta['viewIds'][number] | (string & {}),
        const T extends readonly IViewWelcome<ViewId>[],
    >(this: this, viewsWelcome: ExtensionManifestBuilderSetOptions<this, T>) {
        const options = this.resolveOptions(viewsWelcome);
        const instance = this.extendWithExtraNestedOptions(
            { viewsWelcome: options },
            'contributes'
        );

        const instanceWithOptions = this.extendWithFunction(
            instance,
            'getViewsWelcomeOptions',
            (): T => options
        );

        return this.extendWithFunction(
            instanceWithOptions,
            'getViewWelcome',
            <
                MappedViewId extends MappedShorthandPath<
                    T[number]['view'],
                    Extract<Context['constants']['EXTENSION_VIEW_CONTAINER_ID'], string>
                >,
                ViewIdShorthand extends Extract<keyof MappedViewId, string>,
            >(
                viewId: ViewIdShorthand
            ): Extract<T[number], { readonly view: MappedViewId[ViewIdShorthand] }> => {
                return options.find(
                    x => x.view === `${this.ctx.constants.EXTENSION_VIEW_CONTAINER_ID}.${viewId}`
                ) as any;
            }
        );
    }

    setMenu<
        const MenuContext extends MenuLocation | (string & {}),
        const CommandId extends ContextMeta['commandIds'][number] | (string & {}),
        const T extends ReadonlyDeep<IMenu<CommandId>>,
    >(this: this, context: MenuContext, menu: ExtensionManifestBuilderSetOptions<this, T>) {
        const options = this.resolveOptions(menu);
        const menus = { [context]: [options] } as Menus<MenuContext, T>;
        return this.setMenus<MenuContext, CommandId, T, Menus<MenuContext, T>>(menus);
    }

    setMenus<
        const TMenuContext extends MenuLocation | (string & {}),
        const CommandId extends ContextMeta['commandIds'][number] | (string & {}),
        const TMenu extends ReadonlyDeep<IMenu<CommandId>>,
        const T extends Partial<Menus<TMenuContext, TMenu>>,
    >(this: this, menus: ExtensionManifestBuilderSetOptions<this, T>) {
        const options = this.resolveOptions(menus);
        const instance = this.extendWithExtraNestedOptions({ menus: options }, 'contributes');

        const instanceWithOptions = this.extendWithFunction(
            instance,
            'getMenusOptions',
            (): T => options
        );

        return this.extendWithFunction(
            instanceWithOptions,
            'getMenus',
            <
                MenuContext extends keyof T,
                MappedCommandId extends MappedShorthandPath<
                    CommandId,
                    Extract<Context['constants']['EXTENSION_COMMAND_PREFIX'], string>
                >,
                CommandIdShorthand extends Extract<keyof MappedCommandId, string>,
            >(
                context: MenuContext,
                commandId: CommandIdShorthand
            ): Extract<
                T[MenuContext] extends any[] ? T[MenuContext][number] : never,
                { readonly command: MappedCommandId[CommandIdShorthand] }
            > => {
                return options[context]?.find(
                    x => x.command === `${this.ctx.constants.EXTENSION_COMMAND_PREFIX}.${commandId}`
                ) as any;
            }
        );
    }

    setConfiguration<const T extends ReadonlyDeep<IConfiguration>>(
        this: this,
        configuration: ExtensionManifestBuilderSetOptions<this, T>
    ) {
        const options = this.resolveOptions(configuration);
        const instance = this.extendWithExtraNestedOptions(
            { configuration: options },
            'contributes'
        );

        const instanceWithOptions = this.extendWithFunction(
            instance,
            'getConfigurationSchema',
            (): T => options
        );

        return this.extendWithFunction(
            instanceWithOptions,
            'getConfiguration',
            <
                TSettingsId extends Extract<keyof T['properties'], string>,
                TMappedSettingsId extends MappedShorthandPath<
                    TSettingsId,
                    Extract<Context['constants']['EXTENSION_COMMAND_PREFIX'], string>
                >,
                MappedSettingsId extends Merge<
                    TMappedSettingsId,
                    MappedShorthandPath<
                        Exclude<TSettingsId, TMappedSettingsId[keyof TMappedSettingsId]>,
                        Extract<Context['constants']['EXTENSION_SCOPE'], string>
                    > &
                        MappedShorthandPath<
                            Exclude<TSettingsId, TMappedSettingsId[keyof TMappedSettingsId]>,
                            Extract<Context['constants']['EXTENSION_COMMAND_PREFIX'], string>
                        >
                >,
                IdShorthand extends Extract<keyof MappedSettingsId, string>,
            >(
                id: IdShorthand
            ): T['properties'][Extract<MappedSettingsId[IdShorthand], keyof T['properties']>] => {
                if (typeof options.properties === 'undefined') {
                    throw new Error(
                        `Manifest option contributes.configuration.properties is undefined.`
                    );
                }
                return (options.properties[
                    `${this.ctx.constants.EXTENSION_SCOPE}.${id}` as keyof typeof options.properties
                ] ??
                    options.properties[
                        `${this.ctx.constants.EXTENSION_COMMAND_PREFIX}.${id}` as keyof typeof options.properties
                    ]) as any;
            }
        );
    }
}
