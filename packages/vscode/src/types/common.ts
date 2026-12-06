/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 * 	Source: https://github.com/microsoft/vscode/blob/main/src/vs/platform/extensions/common/extensions.ts
 *--------------------------------------------------------------------------------------------*/

import type { PackageJson, Simplify } from 'type-fest';

import type { JsonSchema } from './json-schema.js';

export enum Severity {
    Ignore = 0,
    Info = 1,
    Warning = 2,
    Error = 3,
}

export type ExtensionKind = 'ui' | 'workspace' | 'web';

export type URI = UriComponents & { [key: string & {}]: any };

export interface UriComponents {
    scheme: string;
    authority?: string;
    path?: string;
    query?: string;
    fragment?: string;
}

export interface ILocalizedString {
    original: string;
    value: string;
}

export interface ICommand {
    command: string;
    title: string | ILocalizedString;
    category?: string | ILocalizedString;
}

export type IConfiguration = JsonSchema;

export interface IDebugger {
    label?: string;
    type: string;
    runtime?: string;
}

export interface IGrammar {
    language?: string;
}

export interface IJSONValidation {
    fileMatch: string | string[];
    url: string;
}

export interface IJSONValidationRegistry {
    url: string;
}

export interface IKeyBinding {
    command: string;
    key: string;
    when?: string;
    mac?: string;
    linux?: string;
    win?: string;
}

export interface ILanguage {
    id: string;
    extensions: string[];
    aliases: string[];
}

export type MenuLocation =
    | 'view'
    | 'view/title'
    | 'view/item'
    | 'view/item/title'
    | 'commandPalette';

export interface IMenu<Command extends string = string> {
    command: Command;
    alt?: string;
    when?: string;
    group?: string;
}

export type Menus<
    MenuContext extends MenuLocation | (string & {}) = string,
    TMenu extends IMenu = IMenu,
> = {
    [K in MenuContext | (string & {})]: TMenu[];
};

export interface ISnippet {
    language: string;
}

export interface ITheme {
    label: string;
}

export interface IViewContainer {
    id: string;
    title: string;
}

export type ViewContainers = { [location: string]: IViewContainer[] };

export interface IViewWelcome<View extends string = string> {
    view: View;
    contents: string;
}

export interface IView {
    id: string;
    name: string;
}

export type Views<ViewContainer extends string = string, TView extends IView = IView> = {
    [K in ViewContainer | (string & {})]: TView[];
};

export interface IColor {
    id: string;
    description: string;
    defaults: { light: string; dark: string; highContrast: string };
}

interface IWebviewEditor {
    readonly viewType: string;
    readonly priority: string;
    readonly selector: readonly {
        readonly filenamePattern?: string;
    }[];
}

export interface ICodeActionContributionAction {
    readonly kind: string;
    readonly title: string;
    readonly description?: string;
}

export interface ICodeActionContribution {
    readonly languages: readonly string[];
    readonly actions: readonly ICodeActionContributionAction[];
}

export interface IAuthenticationContribution {
    readonly id: string;
    readonly label: string;
    readonly authorizationServerGlobs?: string[];
}

export interface IWalkthroughStep {
    readonly id: string;
    readonly title: string;
    readonly description: string | undefined;
    readonly media:
        | {
              image: string | { dark: string; light: string; hc: string };
              altText: string;
              markdown?: never;
              svg?: never;
              video?: never;
          }
        | { markdown: string; image?: never; svg?: never; video?: never }
        | { svg: string; altText: string; markdown?: never; image?: never; video?: never }
        | {
              video: string | { dark: string; light: string; hc: string };
              poster: string | { dark: string; light: string; hc: string };
              altText: string;
              markdown?: never;
              image?: never;
              svg?: never;
          };
    readonly completionEvents?: string[];
    /** @deprecated use `completionEvents: 'onCommand:...'` */
    readonly doneOn?: { command: string };
    readonly when?: string;
}

export interface IWalkthrough {
    readonly id: string;
    readonly title: string;
    readonly icon?: string;
    readonly description: string;
    readonly steps: IWalkthroughStep[];
    readonly featuredFor: string[] | undefined;
    readonly when?: string;
}

export interface IStartEntry {
    readonly title: string;
    readonly description: string;
    readonly command: string;
    readonly when?: string;
    readonly category: 'file' | 'folder' | 'notebook';
}

export interface INotebookEntry {
    readonly type: string;
    readonly displayName: string;
}

export interface INotebookRendererContribution {
    readonly id: string;
    readonly displayName: string;
    readonly mimeTypes: string[];
}

export interface IDebugVisualizationContribution {
    readonly id: string;
    readonly when: string;
}

export interface ITranslation {
    id: string;
    path: string;
}

export interface ILocalizationContribution {
    languageId: string;
    languageName?: string;
    localizedLanguageName?: string;
    translations: ITranslation[];
    minimalTranslations?: { [key: string]: string };
}

export interface IChatParticipantContribution {
    id: string;
    name: string;
    fullName: string;
    description?: string;
    isDefault?: boolean;
    commands?: { name: string }[];
}

export interface IToolContribution {
    name: string;
    displayName: string;
    modelDescription: string;
    userDescription?: string;
}

export interface IToolSetContribution {
    name: string;
    referenceName: string;
    description: string;
    icon?: string;
    tools: string[];
}

export interface IMcpCollectionContribution {
    readonly id: string;
    readonly label: string;
    readonly when?: string;
}

export interface IChatFileContribution {
    readonly path: string;
    readonly name?: string;
    readonly description?: string;
    readonly when?: string;
    readonly sessionTypes?: readonly string[];
}

export interface IExtensionContributions {
    commands?: ICommand[];
    configuration?: IConfiguration;
    configurationDefaults?: any;
    debuggers?: IDebugger[];
    grammars?: IGrammar[];
    jsonValidation?: IJSONValidation[];
    jsonValidationRegistry?: IJSONValidationRegistry[];
    keybindings?: IKeyBinding[];
    languages?: ILanguage[];
    menus?: Menus;
    snippets?: ISnippet[];
    themes?: ITheme[];
    iconThemes?: ITheme[];
    productIconThemes?: ITheme[];
    viewsContainers?: ViewContainers;
    views?: Views;
    viewsWelcome?: IViewWelcome[];
    colors?: IColor[];
    localizations?: ILocalizationContribution[];
    readonly customEditors?: readonly IWebviewEditor[];
    readonly codeActions?: readonly ICodeActionContribution[];
    authentication?: IAuthenticationContribution[];
    walkthroughs?: IWalkthrough[];
    startEntries?: IStartEntry[];
    readonly notebooks?: INotebookEntry[];
    readonly notebookRenderer?: INotebookRendererContribution[];
    readonly debugVisualizers?: IDebugVisualizationContribution[];
    readonly chatParticipants?: ReadonlyArray<IChatParticipantContribution>;
    readonly chatPromptFiles?: ReadonlyArray<IChatFileContribution>;
    readonly chatInstructions?: ReadonlyArray<IChatFileContribution>;
    readonly chatAgents?: ReadonlyArray<IChatFileContribution>;
    readonly chatSkills?: ReadonlyArray<IChatFileContribution>;
    readonly chatPlugins?: ReadonlyArray<IChatFileContribution>;
    readonly languageModelTools?: ReadonlyArray<IToolContribution>;
    readonly languageModelToolSets?: ReadonlyArray<IToolSetContribution>;
    readonly mcpServerDefinitionProviders?: ReadonlyArray<IMcpCollectionContribution>;
}

export interface IExtensionCapabilities {
    readonly virtualWorkspaces?: ExtensionVirtualWorkspaceSupport;
    readonly untrustedWorkspaces?: ExtensionUntrustedWorkspaceSupport;
    readonly agentsWindow?: { readonly supported: boolean };
}

/**
 * Lets users choose which extensions run in the Agents window. When disabled, extensions that do not
 * support the Agents window stay disabled there and saved choices are ignored.
 */
export const EXTENSIONS_AGENTS_WINDOW_MANAGEMENT = 'extensions.experimental.agentsWindowManagement';

/**
 * Enables extensions in the Agents window automatically. When `true`, enables extensions that contribute something
 * useful there and nothing that relies on features the Agents window lacks. When an array of extension identifiers,
 * enables only the listed extensions. Users can still disable them. Requires {@link EXTENSIONS_AGENTS_WINDOW_MANAGEMENT}.
 */
export const EXTENSIONS_AGENTS_WINDOW_AUTO_ENABLE =
    'extensions.experimental.agentsWindowAutoEnable';

/**
 * The command that shows an extension's page, which the Manage Extension action of notifications and status bar items
 * runs. Editor windows open the Extensions editor; the Agents window opens the Extensions section of Agent
 * Customizations, or says it can't when it doesn't manage extensions.
 */
export const MANAGE_EXTENSION_COMMAND_ID = '_extensions.manage';

/**
 * Controls for each extension, by its identifier, whether it is enabled in the Agents window automatically, overriding
 * {@link EXTENSIONS_AGENTS_WINDOW_AUTO_ENABLE} for that extension. A keyed experiment-controlled setting, so that each
 * extension can be tested in its own experiment. Requires {@link EXTENSIONS_AGENTS_WINDOW_MANAGEMENT}.
 */
export const EXTENSIONS_AGENTS_WINDOW_AUTO_ENABLE_EXTENSIONS =
    'extensions.experimental.agentsWindowAutoEnableExtensions';

export const ALL_EXTENSION_KINDS: readonly ExtensionKind[] = ['ui', 'workspace', 'web'];

export type LimitedWorkspaceSupportType = 'limited';
export type ExtensionUntrustedWorkspaceSupportType = boolean | LimitedWorkspaceSupportType;
export type ExtensionUntrustedWorkspaceSupport =
    | { supported: true }
    | { supported: false; description: string }
    | {
          supported: LimitedWorkspaceSupportType;
          description: string;
          restrictedConfigurations?: string[];
      };

export type ExtensionVirtualWorkspaceSupport =
    | boolean
    | { supported: true }
    | { supported: false | LimitedWorkspaceSupportType; description: string };

export interface IExtensionIdentifier {
    id: string;
    uuid?: string;
}

export type ExtensionCategory = (typeof EXTENSION_CATEGORIES)[number];

export const EXTENSION_CATEGORIES = [
    'AI',
    'Azure',
    'Chat',
    'Data Science',
    'Debuggers',
    'Extension Packs',
    'Education',
    'Formatters',
    'Keymaps',
    'Language Packs',
    'Linters',
    'Machine Learning',
    'Notebooks',
    'Programming Languages',
    'SCM Providers',
    'Snippets',
    'Testing',
    'Themes',
    'Visualization',
    'Other',
] as const;

export interface IRelaxedExtensionManifest {
    name: string;
    displayName?: string;
    publisher: string;
    version: string;
    engines: { readonly vscode: string };
    description?: string;
    main?: string;
    type?: string;
    browser?: string;
    preview?: boolean;
    // For now this only supports pointing to l10n bundle files
    // but it will be used for package.l10n.json files in the future
    l10n?: string;
    icon?: string;
    categories?: ExtensionCategory[];
    keywords?: string[];
    activationEvents?: readonly string[];
    extensionDependencies?: string[];
    extensionAffinity?: string[];
    extensionPack?: string[];
    extensionKind?: ExtensionKind | ExtensionKind[];
    contributes?: IExtensionContributions;
    repository?: { url: string };
    bugs?: { url: string };
    originalEnabledApiProposals?: readonly string[];
    enabledApiProposals?: readonly string[];
    api?: string;
    scripts?: { [key: string]: string };
    capabilities?: IExtensionCapabilities;
}

export type IRelaxedExtensionPackageJson = Simplify<IRelaxedExtensionManifest> & {
    [K in keyof PackageJson as keyof PackageJson & {}]: PackageJson[K];
};

export type IExtensionManifest = Readonly<IRelaxedExtensionManifest>;
export type IExtensionPackageJson = Readonly<IRelaxedExtensionPackageJson>;

export const enum ExtensionType {
    System,
    User,
}

export const enum TargetPlatform {
    WIN32_X64 = 'win32-x64',
    WIN32_ARM64 = 'win32-arm64',

    LINUX_X64 = 'linux-x64',
    LINUX_ARM64 = 'linux-arm64',
    LINUX_ARMHF = 'linux-armhf',

    ALPINE_X64 = 'alpine-x64',
    ALPINE_ARM64 = 'alpine-arm64',

    DARWIN_X64 = 'darwin-x64',
    DARWIN_ARM64 = 'darwin-arm64',

    WEB = 'web',

    UNIVERSAL = 'universal',
    UNKNOWN = 'unknown',
    UNDEFINED = 'undefined',
}

export interface IExtension {
    readonly type: ExtensionType;
    readonly isBuiltin: boolean;
    readonly identifier: IExtensionIdentifier;
    readonly manifest: IExtensionManifest;
    readonly location: URI;
    readonly targetPlatform: TargetPlatform;
    readonly publisherDisplayName?: string;
    readonly readmeUrl?: URI;
    readonly changelogUrl?: URI;
    readonly isValid: boolean;
    readonly validations: readonly [Severity, string][];
    readonly preRelease: boolean;
}
