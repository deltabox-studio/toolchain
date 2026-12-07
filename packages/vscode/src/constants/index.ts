import type {
    ExtensionBaseConstantsOptions,
    ExtensionCommandEnablementMap,
    ExtensionConstantBaseMap,
    ExtensionConstantBaseMapping,
} from '../types/index.js';

export * from './base.js';
export * from './keywords.js';
export * from './quick-actions.js';

export function getExtensionBaseConstants<
    T extends Partial<ExtensionBaseConstantsOptions>,
    Mapped extends ExtensionConstantBaseMap<ExtensionConstantBaseMapping<T>> =
        ExtensionConstantBaseMap<ExtensionConstantBaseMapping<T>>,
>(base: T) {
    const baseConstants = {
        EXTENSION_PUBLISHER: base.publisher as Mapped['EXTENSION_PUBLISHER'],
        EXTENSION_NAME: base.name as Mapped['EXTENSION_NAME'],
        EXTENSION_DISPLAY_NAME:
            typeof base.displayName === 'undefined'
                ? (base.name as Mapped['EXTENSION_NAME'])
                : (base.displayName as Mapped['EXTENSION_DISPLAY_NAME']),
    } as const;

    const EXTENSION_PUBLISHER = baseConstants.EXTENSION_PUBLISHER;
    const EXTENSION_SCOPE = (base.scope ?? EXTENSION_PUBLISHER) as
        | NonNullable<T['scope']>
        | T['publisher'];
    const EXTENSION_VIEW_CONTAINER_ID = (base.viewContainerId ?? EXTENSION_PUBLISHER) as
        | NonNullable<T['viewContainerId']>
        | T['publisher'];

    const EXTENSION_COMMAND_ENABLEMENT_ID = [
        `${EXTENSION_SCOPE}.canSync`,
        `${EXTENSION_SCOPE}.hasVite`,
    ] as const;

    const EXTENSION_COMMAND_ENABLEMENT = EXTENSION_COMMAND_ENABLEMENT_ID.reduce(
        (prev, id) => {
            const idShort = id.slice(id.lastIndexOf('.') + 1) as keyof typeof prev;
            (prev as any)[idShort] = id;
            return prev;
        },
        {} as ExtensionCommandEnablementMap<
            (typeof EXTENSION_COMMAND_ENABLEMENT_ID)[number],
            Extract<typeof EXTENSION_SCOPE, string>
        >
    );

    const EXTENSION_VIEW_ID = {
        home: `${EXTENSION_VIEW_CONTAINER_ID}.home`,
        projects: `${EXTENSION_VIEW_CONTAINER_ID}.projects`,
        actions: `${EXTENSION_VIEW_CONTAINER_ID}.actions`,
        providers: `${EXTENSION_VIEW_CONTAINER_ID}.providers`,
        templates: `${EXTENSION_VIEW_CONTAINER_ID}.templates`,
        registries: `${EXTENSION_VIEW_CONTAINER_ID}.registries`,
        files: `${EXTENSION_VIEW_CONTAINER_ID}.files`,
    } as const;

    const EXTENSION_CONTEXT_VALUE = {
        project: `${EXTENSION_VIEW_CONTAINER_ID}.project`,
        projectConfigured: `${EXTENSION_VIEW_CONTAINER_ID}.project.configured`,
        projectGroup: `${EXTENSION_VIEW_CONTAINER_ID}.projectGroup`,
        file: `${EXTENSION_VIEW_CONTAINER_ID}.file`,
        fileGroup: `${EXTENSION_VIEW_CONTAINER_ID}.fileGroup`,
        fileConflict: `${EXTENSION_VIEW_CONTAINER_ID}.fileConflict`,
        fileConflictGroup: `${EXTENSION_VIEW_CONTAINER_ID}.fileConflictGroup`,
        template: `${EXTENSION_VIEW_CONTAINER_ID}.template`,
        action: `${EXTENSION_VIEW_CONTAINER_ID}.action`,
        actionGroup: `${EXTENSION_VIEW_CONTAINER_ID}.actionGroup`,
        registry: `${EXTENSION_VIEW_CONTAINER_ID}.registry`,
        registryRoot: `${EXTENSION_VIEW_CONTAINER_ID}.registryRoot`,
        provider: `${EXTENSION_VIEW_CONTAINER_ID}.provider`,
        providerCustom: `${EXTENSION_VIEW_CONTAINER_ID}.provider.custom`,
        providerCommand: `${EXTENSION_VIEW_CONTAINER_ID}.providerCommand`,
        providerCommandUnavailable: `${EXTENSION_VIEW_CONTAINER_ID}.providerCommand.unavailable`,
    } as const;

    const constants = {
        ...baseConstants,
        EXTENSION_ID_SHORT: EXTENSION_PUBLISHER,
        EXTENSION_ID: `${EXTENSION_PUBLISHER}.${baseConstants.EXTENSION_NAME}`,
        EXTENSION_SCOPE,
        EXTENSION_CONFIGURATION_SECTION: `${EXTENSION_SCOPE}.toolchain`,
        EXTENSION_COMMAND_PREFIX: `${EXTENSION_SCOPE}.toolchain`,
        EXTENSION_COMMAND_ENABLEMENT_ID,
        EXTENSION_COMMAND_ENABLEMENT,
        EXTENSION_VIEW_CONTAINER_ID,
        EXTENSION_VIEW_ID,
        EXTENSION_CONTEXT_VALUE,
    } as const;

    return constants;
}
