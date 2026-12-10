import pkg from '../../package.json' with { type: 'json' };
import type {
    CreateExtensionManifestOverridesHandler,
    IExtensionManifestBase,
} from '../types/manifest/builder.js';
import { defineExtensionManifest } from './builder/index.js';

/**
 * The manifest overrides read from the environment.
 *
 * Keep these as direct `process.env.NAME` reads: the extension bundle inlines
 * them at build time (see `define` in `vite.config.ts`), so a dev build carries
 * the same constants as the generated dev shell while a regular build falls
 * back to the defaults.
 */
const MANIFEST_ENV = {
    MANIFEST_EXT_NAME: process.env.MANIFEST_EXT_NAME,
    MANIFEST_EXT_DISPLAY_NAME: process.env.MANIFEST_EXT_DISPLAY_NAME,
    MANIFEST_EXT_PUBLISHER: process.env.MANIFEST_EXT_PUBLISHER,
    MANIFEST_EXT_DESCRIPTION: process.env.MANIFEST_EXT_DESCRIPTION,
    MANIFEST_EXT_VERSION: process.env.MANIFEST_EXT_VERSION,
    MANIFEST_EXT_MAIN: process.env.MANIFEST_EXT_MAIN,
    MANIFEST_EXT_ICON: process.env.MANIFEST_EXT_ICON,
    MANIFEST_EXT_SCOPE: process.env.MANIFEST_EXT_SCOPE,
    MANIFEST_EXT_VIEW_CONTAINER_ID: process.env.MANIFEST_EXT_VIEW_CONTAINER_ID,
} as const;

let instance: IExtensionManifestBase<any, any, any, any> | undefined;

export const extensionManifest = _createExtensionManifest();

export const createExtensionManifest = <
    TOverrides extends CreateExtensionManifestOverridesHandler<typeof extensionManifest>,
>(
    overrides?: TOverrides
) => _createExtensionManifest<TOverrides>(overrides);

type ManifestEnvKey = keyof typeof MANIFEST_ENV;

function resolveEnvOverride<T>(value: T, envKey: ManifestEnvKey): T {
    const override = MANIFEST_ENV[envKey];
    return typeof override !== 'undefined' ? (override as T) : value;
}

function _createExtensionManifest<TOverrides extends CreateExtensionManifestOverridesHandler<any>>(
    overrides?: TOverrides
) {
    let _overrides = {};

    if (overrides) {
        if (typeof overrides === 'object') {
            _overrides = overrides;
        } else if (typeof overrides === 'function') {
            if (!instance) {
                throw new Error('Initial extension manifest instance is not initialized.');
            }
            _overrides = overrides(instance) as {};
        }
    }

    const publisher = resolveEnvOverride('deltabox', 'MANIFEST_EXT_PUBLISHER');
    const scope = resolveEnvOverride(publisher, 'MANIFEST_EXT_SCOPE');
    const viewContainerId = resolveEnvOverride(publisher, 'MANIFEST_EXT_VIEW_CONTAINER_ID');

    const manifest = defineExtensionManifest({
        name: resolveEnvOverride('toolchain-vscode', 'MANIFEST_EXT_NAME'),
        displayName: resolveEnvOverride('deltabox toolchain', 'MANIFEST_EXT_DISPLAY_NAME'),
        publisher,
        scope,
        viewContainerId,
        description: resolveEnvOverride(pkg.description, 'MANIFEST_EXT_DESCRIPTION'),
        version: resolveEnvOverride(pkg.version, 'MANIFEST_EXT_VERSION'),
        engines: pkg.engines,
        main: resolveEnvOverride('./dist/extension.cjs', 'MANIFEST_EXT_MAIN'),
        icon: resolveEnvOverride('resources/logo.png', 'MANIFEST_EXT_ICON'),
        activationEvents: ['onStartupFinished'],
        categories: ['Other'],
        keywords: [
            'tooling',
            'cli',
            'monorepo',
            'tsconfig',
            'codegen',
            'tsdown',
            'linter',
            'formatter',
            'oxc',
            'vite-plugin',
            'vscode-extension',
            'changelog',
            'scaffold',
            'docker',
            'container',
            'extension',
            'zod',
            'types',
            'markdown',
            'environment',
            'variables',
            'configuration',
            'settings',
            'deltabox',
            'dbx',
        ],
        ..._overrides,
    })
        .setColor(({ ctx }) => ({
            id: `${ctx.constants.EXTENSION_SCOPE}.managedFileForeground`,
            description: `Foreground color (and \`㏈x\` badge) for files managed by the ${ctx.constants.EXTENSION_DISPLAY_NAME}.`,
            defaults: {
                dark: '#1897D6CC',
                light: '#174D9FCC',
                highContrast: '#38BDFFFF',
                highContrastLight: '#174D9FCC',
            },
        }))
        .setCommands(({ ctx }) => [
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.sync`,
                title: 'Sync active project',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(sync)',
                enablement: ctx.constants.EXTENSION_COMMAND_ENABLEMENT.canSync,
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.syncSelected`,
                title: 'Sync selected projects',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(checklist)',
                enablement: ctx.constants.EXTENSION_COMMAND_ENABLEMENT.canSync,
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.syncAll`,
                title: 'Sync all projects',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(sync)',
                enablement: ctx.constants.EXTENSION_COMMAND_ENABLEMENT.canSync,
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.syncCheck`,
                title: 'Check sync',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(check-all)',
                enablement: ctx.constants.EXTENSION_COMMAND_ENABLEMENT.canSync,
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.chooseDbxSource`,
                title: 'Choose dbx source (project vs extension)',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(symbol-enum)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.selectVersion`,
                title: 'Select dbx version...',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(versions)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.syncProject`,
                title: 'Sync this project',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                enablement: ctx.constants.EXTENSION_COMMAND_ENABLEMENT.canSync,
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.checkProject`,
                title: 'Check sync',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(check-all)',
                enablement: ctx.constants.EXTENSION_COMMAND_ENABLEMENT.canSync,
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.tsconfig`,
                title: 'Manage tsconfig.',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(symbol-structure)',
                enablement: ctx.constants.EXTENSION_COMMAND_ENABLEMENT.canSync,
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.syncTsconfig`,
                title: 'Sync tsconfig',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(symbol-structure)',
                enablement: ctx.constants.EXTENSION_COMMAND_ENABLEMENT.canSync,
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.scaffold`,
                title: 'Scaffold project...',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(add)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.generateConfigs`,
                title: 'Generate configs...',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(new-file)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.installMcp`,
                title: 'Install MCP server + skill...',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(plug)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.installSkills`,
                title: 'Install official skill...',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(book)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.migrate`,
                title: 'Migrate tooling...',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(arrow-swap)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.generateConfig`,
                title: 'Generate config...',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(new-file)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.runWorkflow`,
                title: 'Run workflow...',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(play)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.resetToolchain`,
                title: 'Reset tooling...',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(trash)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.goToProject`,
                title: 'Go to project',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(go-to-file)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.refresh`,
                title: 'Refresh projects',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(refresh)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.toggle`,
                title: 'Toggle auto-sync',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.actions`,
                title: 'Show all actions',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(list-unordered)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.changelog`,
                title: 'Generate changelog',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.cleanup`,
                title: 'Clean build artifacts',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.mcpList`,
                title: 'List MCP installations',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.refreshFiles`,
                title: 'Refresh files',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(refresh)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.runVite`,
                title: 'Run Vite+ command...',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(play)',
                enablement: `${ctx.constants.EXTENSION_COMMAND_ENABLEMENT.hasVite}`,
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.runProjectVite`,
                title: 'Run Vite+ command...',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(play)',
                enablement: `${ctx.constants.EXTENSION_COMMAND_ENABLEMENT.hasVite}`,
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.createVite`,
                title: 'Create Vite+ project...',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(new-folder)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.templateAdd`,
                title: 'Add template...',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(add)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.templateRemove`,
                title: 'Remove template...',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(remove)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.providers.add`,
                title: 'Add provider...',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(add)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.providers.refresh`,
                title: 'Refresh providers',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(refresh)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.providers.remove`,
                title: 'Remove provider',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(trash)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.providers.runCommand`,
                title: 'Run command...',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(play)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.providers.openHomepage`,
                title: 'Open homepage',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(link-external)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.providers.copyId`,
                title: 'Copy provider id',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.templates.add`,
                title: 'Add template...',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(add)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.templates.refresh`,
                title: 'Refresh templates',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(refresh)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.templates.removeSource`,
                title: 'Remove template source...',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(remove)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.templates.create`,
                title: 'Create from template...',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(new-folder)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.templates.info`,
                title: 'Show template info',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.templates.copyId`,
                title: 'Copy template id',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.registry.new`,
                title: 'New registry...',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(add)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.registry.remove`,
                title: 'Remove registry...',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(trash)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.registry.refresh`,
                title: 'Refresh registries',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(refresh)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.registry.open`,
                title: 'Open registry',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(link-external)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.registry.addItem`,
                title: 'Add new registry',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(add)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.registry.removeOne`,
                title: 'Remove registry',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(trash)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.fmt`,
                title: 'Format project',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(symbol-color)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.lint`,
                title: 'Lint project',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(checklist)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.projectInit`,
                title: 'Initialize project',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(new-folder)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.projectInitWorkspace`,
                title: 'Initialize workspace',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(new-folder)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.projectInitMonorepo`,
                title: 'Initialize monorepo',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(repo)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.actions.run`,
                title: 'Run action',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.changelogDryRun`,
                title: 'Preview changelog (dry run)',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(eye)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.changelogFormat`,
                title: 'Format changelogs',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(list-ordered)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.changelogReleaseNotes`,
                title: 'Extract release notes',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(versions)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.mcpServe`,
                title: 'Serve MCP',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(server-process)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.migrateList`,
                title: 'List migrations',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(list-flat)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.projectConfig`,
                title: 'Project config',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(gear)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.projects`,
                title: 'Discover projects',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(list-tree)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.providersList`,
                title: 'List providers',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(list-flat)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.watch`,
                title: 'Watch and sync',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(eye-watch)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.enable`,
                title: 'Enable toolchain',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(check)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.disable`,
                title: 'Disable toolchain',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(circle-slash)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.state`,
                title: 'Show enabled state',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(info)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.cliHelp`,
                title: 'Show CLI help message',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(question)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.version`,
                title: 'Show version',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(versions)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.templates.list`,
                title: 'List templates',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(list-flat)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.templates.registry`,
                title: 'Template registry',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(database)',
            },
            {
                command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.templates.source`,
                title: 'Template source',
                category: `${ctx.constants.EXTENSION_SCOPE}`,
                icon: '$(folder-library)',
            },
        ])
        .setViewsContainer(({ ctx }) => ({
            activitybar: [
                {
                    id: ctx.constants.EXTENSION_VIEW_CONTAINER_ID,
                    title: ctx.constants.EXTENSION_DISPLAY_NAME,
                    icon: 'resources/icon.svg',
                },
            ],
        }))
        .setViews(({ ctx }) => ({
            [ctx.constants.EXTENSION_VIEW_CONTAINER_ID]: [
                {
                    id: ctx.constants.EXTENSION_VIEW_ID.home,
                    name: 'Home',
                    type: 'webview',
                    contextualTitle: ctx.constants.EXTENSION_DISPLAY_NAME,
                },
                {
                    id: ctx.constants.EXTENSION_VIEW_ID.projects,
                    name: 'Projects',
                    contextualTitle: `${ctx.constants.EXTENSION_DISPLAY_NAME} projects`,
                },
                {
                    id: ctx.constants.EXTENSION_VIEW_ID.actions,
                    name: 'Actions',
                    contextualTitle: `${ctx.constants.EXTENSION_DISPLAY_NAME} actions`,
                },
                {
                    id: ctx.constants.EXTENSION_VIEW_ID.providers,
                    name: 'Providers',
                    contextualTitle: `${ctx.constants.EXTENSION_DISPLAY_NAME} providers`,
                },
                {
                    id: ctx.constants.EXTENSION_VIEW_ID.templates,
                    name: 'Templates',
                    contextualTitle: `${ctx.constants.EXTENSION_DISPLAY_NAME} templates`,
                },
                {
                    id: ctx.constants.EXTENSION_VIEW_ID.registries,
                    name: 'Registries',
                    contextualTitle: `${ctx.constants.EXTENSION_DISPLAY_NAME} registries`,
                    visibility: 'collapsed',
                },
                {
                    id: ctx.constants.EXTENSION_VIEW_ID.files,
                    name: 'Managed Files',
                    contextualTitle: `${ctx.constants.EXTENSION_DISPLAY_NAME} managed files`,
                    visibility: 'collapsed',
                },
            ],
        }))
        .setViewsWelcome(({ ctx }) => [
            {
                view: ctx.constants.EXTENSION_VIEW_ID.providers,
                contents: `No providers available. [Add provider](command:${ctx.constants.EXTENSION_COMMAND_PREFIX}.providers.add)`,
            },
            {
                view: ctx.constants.EXTENSION_VIEW_ID.projects,
                contents: `No projects found. [Refresh projects](command:${ctx.constants.EXTENSION_COMMAND_PREFIX}.refresh) or [Scaffold project](command:${ctx.constants.EXTENSION_COMMAND_PREFIX}.scaffold).`,
            },
            {
                view: ctx.constants.EXTENSION_VIEW_ID.templates,
                contents: `No templates. [Add template](command:${ctx.constants.EXTENSION_COMMAND_PREFIX}.templates.add) or [Refresh](command:${ctx.constants.EXTENSION_COMMAND_PREFIX}.templates.refresh).`,
            },
            {
                view: ctx.constants.EXTENSION_VIEW_ID.registries,
                contents: `No registries. [New registry](command:${ctx.constants.EXTENSION_COMMAND_PREFIX}.registry.new) or [Refresh](command:${ctx.constants.EXTENSION_COMMAND_PREFIX}.registry.refresh).`,
            },
            {
                view: ctx.constants.EXTENSION_VIEW_ID.files,
                contents: `No managed files yet. Run [Sync active project](command:${ctx.constants.EXTENSION_COMMAND_PREFIX}.sync).`,
            },
        ])
        .setMenus(({ ctx }) => ({
            'view/title': [
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.syncSelected`,
                    when: `view == ${ctx.constants.EXTENSION_VIEW_ID.projects}`,
                    group: 'navigation@1',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.generateConfigs`,
                    when: `view == ${ctx.constants.EXTENSION_VIEW_ID.projects}`,
                    group: 'navigation@2',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.refresh`,
                    when: `view == ${ctx.constants.EXTENSION_VIEW_ID.projects}`,
                    group: 'navigation@3',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.refreshFiles`,
                    when: `view == ${ctx.constants.EXTENSION_VIEW_ID.files}`,
                    group: 'navigation@1',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.providers.add`,
                    when: `view == ${ctx.constants.EXTENSION_VIEW_ID.providers}`,
                    group: 'navigation@1',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.providers.refresh`,
                    when: `view == ${ctx.constants.EXTENSION_VIEW_ID.providers}`,
                    group: 'navigation@2',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.templates.add`,
                    when: `view == ${ctx.constants.EXTENSION_VIEW_ID.templates}`,
                    group: 'navigation@1',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.templates.removeSource`,
                    when: `view == ${ctx.constants.EXTENSION_VIEW_ID.templates}`,
                    group: 'navigation@2',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.templates.refresh`,
                    when: `view == ${ctx.constants.EXTENSION_VIEW_ID.templates}`,
                    group: 'navigation@3',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.registry.new`,
                    when: `view == ${ctx.constants.EXTENSION_VIEW_ID.registries}`,
                    group: 'navigation@1',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.registry.remove`,
                    when: `view == ${ctx.constants.EXTENSION_VIEW_ID.registries}`,
                    group: 'navigation@2',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.registry.refresh`,
                    when: `view == ${ctx.constants.EXTENSION_VIEW_ID.registries}`,
                    group: 'navigation@3',
                },
            ],
            'view/item/context': [
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.syncProject`,
                    when: `view == ${ctx.constants.EXTENSION_VIEW_ID.projects} && viewItem =~ /${ctx.constants.EXTENSION_VIEW_CONTAINER_ID}\\.project/`,
                    group: 'inline@1',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.syncAll`,
                    when: `view == ${ctx.constants.EXTENSION_VIEW_ID.projects} && viewItem == ${ctx.constants.EXTENSION_CONTEXT_VALUE.projectGroup}`,
                    group: 'inline@1',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.checkProject`,
                    when: `view == ${ctx.constants.EXTENSION_VIEW_ID.projects} && viewItem =~ /${ctx.constants.EXTENSION_VIEW_CONTAINER_ID}\\.project/`,
                    group: 'deltabox@1',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.generateConfig`,
                    when: `view == ${ctx.constants.EXTENSION_VIEW_ID.projects} && viewItem == ${ctx.constants.EXTENSION_CONTEXT_VALUE.project}`,
                    group: 'deltabox@2',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.runWorkflow`,
                    when: `view == ${ctx.constants.EXTENSION_VIEW_ID.projects} && viewItem =~ /${ctx.constants.EXTENSION_VIEW_CONTAINER_ID}\\.project/`,
                    group: 'deltabox@3',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.resetToolchain`,
                    when: `view == ${ctx.constants.EXTENSION_VIEW_ID.projects} && viewItem =~ /${ctx.constants.EXTENSION_VIEW_CONTAINER_ID}\\.project/`,
                    group: 'deltabox@4',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.goToProject`,
                    when: `view == ${ctx.constants.EXTENSION_VIEW_ID.projects} && viewItem =~ /${ctx.constants.EXTENSION_VIEW_CONTAINER_ID}\\.project/`,
                    group: 'deltabox@5',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.runProjectVite`,
                    when: `view == ${ctx.constants.EXTENSION_VIEW_ID.projects} && viewItem =~ /${ctx.constants.EXTENSION_VIEW_CONTAINER_ID}\\.project/`,
                    group: 'deltabox@6',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.providers.runCommand`,
                    when: `view == ${ctx.constants.EXTENSION_VIEW_ID.providers} && viewItem == ${ctx.constants.EXTENSION_CONTEXT_VALUE.providerCommand}`,
                    group: 'inline@1',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.providers.runCommand`,
                    when: `view == ${ctx.constants.EXTENSION_VIEW_ID.providers} && viewItem =~ /${ctx.constants.EXTENSION_VIEW_CONTAINER_ID}\\.provider/`,
                    group: 'deltabox@1',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.providers.openHomepage`,
                    when: `view == ${ctx.constants.EXTENSION_VIEW_ID.providers} && viewItem =~ /${ctx.constants.EXTENSION_VIEW_CONTAINER_ID}\\.provider/`,
                    group: 'deltabox@2',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.providers.copyId`,
                    when: `view == ${ctx.constants.EXTENSION_VIEW_ID.providers} && viewItem =~ /${ctx.constants.EXTENSION_VIEW_CONTAINER_ID}\\.provider/`,
                    group: 'deltabox@3',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.providers.remove`,
                    when: `view == ${ctx.constants.EXTENSION_VIEW_ID.providers} && viewItem == ${ctx.constants.EXTENSION_CONTEXT_VALUE.providerCustom}`,
                    group: 'deltabox@4',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.templates.create`,
                    when: `view == ${ctx.constants.EXTENSION_VIEW_ID.templates} && viewItem == ${ctx.constants.EXTENSION_CONTEXT_VALUE.template}`,
                    group: 'inline@1',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.templates.info`,
                    when: `view == ${ctx.constants.EXTENSION_VIEW_ID.templates} && viewItem == ${ctx.constants.EXTENSION_CONTEXT_VALUE.template}`,
                    group: 'deltabox@1',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.templates.copyId`,
                    when: `view == ${ctx.constants.EXTENSION_VIEW_ID.templates} && viewItem == ${ctx.constants.EXTENSION_CONTEXT_VALUE.template}`,
                    group: 'deltabox@2',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.registry.open`,
                    when: `view == ${ctx.constants.EXTENSION_VIEW_ID.registries} && viewItem == ${ctx.constants.EXTENSION_CONTEXT_VALUE.registry}`,
                    group: 'inline@1',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.registry.addItem`,
                    when: `view == ${ctx.constants.EXTENSION_VIEW_ID.registries} && viewItem == ${ctx.constants.EXTENSION_CONTEXT_VALUE.registry}`,
                    group: 'deltabox@1',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.registry.removeOne`,
                    when: `view == ${ctx.constants.EXTENSION_VIEW_ID.registries} && viewItem == ${ctx.constants.EXTENSION_CONTEXT_VALUE.registry}`,
                    group: 'deltabox@2',
                },
            ],
            commandPalette: [
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.syncProject`,
                    when: 'false',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.checkProject`,
                    when: 'false',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.goToProject`,
                    when: 'false',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.runProjectVite`,
                    when: 'false',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.providers.remove`,
                    when: 'false',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.providers.runCommand`,
                    when: 'false',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.providers.openHomepage`,
                    when: 'false',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.providers.copyId`,
                    when: 'false',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.templates.create`,
                    when: 'false',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.templates.info`,
                    when: 'false',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.templates.copyId`,
                    when: 'false',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.registry.open`,
                    when: 'false',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.registry.addItem`,
                    when: 'false',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.registry.removeOne`,
                    when: 'false',
                },
                {
                    command: `${ctx.constants.EXTENSION_COMMAND_PREFIX}.actions.run`,
                    when: 'false',
                },
            ],
        }))
        .setConfiguration(({ ctx, getCommandsOptions }) => {
            const nonTerminalActionIds = new Set<(typeof ctx.meta.commandIdsShort)[number]>([
                'actions',
                'actions.run',
                'chooseDbxSource',
                'disable',
                'enable',
                'goToProject',
                'installMcp',
                'installSkills',
                'providers.add',
                'providers.copyId',
                'providers.openHomepage',
                'providers.refresh',
                'providers.remove',
                'refresh',
                'refreshFiles',
                'registry.addItem',
                'registry.new',
                'registry.open',
                'registry.refresh',
                'registry.remove',
                'registry.removeOne',
                'selectVersion',
                'templateAdd',
                'templateRemove',
                'templates.add',
                'templates.copyId',
                'templates.refresh',
                'templates.removeSource',
                'templates.source',
                'toggle',
                'version',
            ]);

            const defaultQuickActions = getCommandsOptions()
                .filter(cmd => {
                    switch (cmd.command) {
                        case `${ctx.constants.EXTENSION_COMMAND_PREFIX}.providers.add`:
                        case `${ctx.constants.EXTENSION_COMMAND_PREFIX}.templateAdd`:
                        case `${ctx.constants.EXTENSION_COMMAND_PREFIX}.syncCheck`:
                        case `${ctx.constants.EXTENSION_COMMAND_PREFIX}.syncTsconfig`:
                        case `${ctx.constants.EXTENSION_COMMAND_PREFIX}.fmt`:
                        case `${ctx.constants.EXTENSION_COMMAND_PREFIX}.lint`:
                        case `${ctx.constants.EXTENSION_COMMAND_PREFIX}.refresh`:
                        case `${ctx.constants.EXTENSION_COMMAND_PREFIX}.migrate`:
                        case `${ctx.constants.EXTENSION_COMMAND_PREFIX}.installMcp`:
                        case `${ctx.constants.EXTENSION_COMMAND_PREFIX}.installSkills`:
                            return true;
                        default:
                            return false;
                    }
                })
                .map(cmd => ({
                    title: cmd.title,
                    command: ctx.meta.commandMappedIdsInverted[cmd.command],
                    variant: 'secondary',
                }));

            return {
                title: ctx.constants.EXTENSION_DISPLAY_NAME,
                properties: {
                    [`${ctx.constants.EXTENSION_COMMAND_PREFIX}.enabled` as const]: {
                        type: 'boolean',
                        default:
                            ctx.constants.EXTENSION_SCOPE === ctx.constants.EXTENSION_PUBLISHER,
                        description:
                            "Auto sync/generate on watched file changes. A project's `toolchain.enabled` config takes precedence over this setting. Only one of the stable and dev extensions can be enabled at once.",
                    },
                    [`${ctx.constants.EXTENSION_COMMAND_PREFIX}.quickActions` as const]: {
                        type: 'array',
                        description:
                            'Home quick actions, in display order. Commands use their shorthand ids so the stable and dev extensions resolve the correct full command ids.',
                        items: {
                            type: 'object',
                            required: ['title', 'command'],
                            properties: {
                                title: { type: 'string' },
                                command: {
                                    type: 'string',
                                    enum: ctx.meta.commandIdsShort,
                                },
                                variant: {
                                    type: 'string',
                                    enum: ['primary', 'secondary'],
                                    default: 'secondary',
                                },
                            },
                        },
                        default: defaultQuickActions,
                    },
                    [`${ctx.constants.EXTENSION_COMMAND_PREFIX}.debounce` as const]: {
                        type: 'number',
                        default: 300,
                        description: 'Debounce (ms) before running a sync.',
                    },
                    [`${ctx.constants.EXTENSION_COMMAND_PREFIX}.command` as const]: {
                        type: 'string',
                        default: 'sync',
                        description: 'The dbx command to run on change.',
                    },
                    [`${ctx.constants.EXTENSION_COMMAND_PREFIX}.manageConfigless` as const]: {
                        type: 'boolean',
                        default: false,
                        description:
                            'Manage projects without their own dbx.config.* by inheriting the nearest ancestor config. Disabled by default so configless projects are left untouched.',
                    },
                    [`${ctx.constants.EXTENSION_COMMAND_PREFIX}.showActionNotifications` as const]:
                        {
                            type: 'boolean',
                            default: true,
                            description:
                                'Show notifications when running actions: the action name, resolved options and a Cancel button while the CLI runs, and the result of short commands after success.',
                        },
                    [`${ctx.constants.EXTENSION_COMMAND_PREFIX}.openTerminalOnAction` as const]: {
                        type: 'boolean',
                        default: true,
                        description:
                            'Open the reusable dbx terminal when running an action. When disabled, action output stays in the output channel.',
                    },
                    [`${ctx.constants.EXTENSION_COMMAND_PREFIX}.openTerminalOnSelectedActions` as const]:
                        {
                            type: 'array',
                            description:
                                'Actions that open the dbx terminal. Commands use their shorthand ids so the stable and dev extensions resolve the correct full command ids. Actions not listed show their result as a notification instead.',
                            items: {
                                type: 'string',
                                enum: ctx.meta.commandIdsShort,
                            },
                            default: ctx.meta.commandIdsShort.filter(
                                id => !nonTerminalActionIds.has(id)
                            ),
                        },
                    [`${ctx.constants.EXTENSION_COMMAND_PREFIX}.containerizeTemplates` as const]: {
                        type: 'boolean',
                        default: false,
                        description:
                            'Generate Docker artifacts when scaffolding a new project (also prompted per create). Disabled by default.',
                    },
                    [`${ctx.constants.EXTENSION_COMMAND_PREFIX}.decorateManagedFiles` as const]: {
                        type: 'boolean',
                        default: true,
                        description: `Show a \`㏈x\` badge and the \`${ctx.constants.EXTENSION_SCOPE}.managedFileForeground\` color on files recorded in the project manifests.`,
                    },
                    [`${ctx.constants.EXTENSION_COMMAND_PREFIX}.formatManagedFiles` as const]: {
                        type: 'boolean',
                        default: true,
                        description:
                            'Format the managed files written by `dbx sync` (adds `--no-format` when disabled).',
                    },
                    [`${ctx.constants.EXTENSION_COMMAND_PREFIX}.formatManagedFilesFix` as const]: {
                        type: 'boolean',
                        default: true,
                        description:
                            'Rewrite managed files when formatting instead of running the formatter in check mode (adds `--no-format-fix` when disabled).',
                    },
                    [`${ctx.constants.EXTENSION_COMMAND_PREFIX}.formatManagedFilesCommand` as const]:
                        {
                            type: 'string',
                            default: '',
                            description:
                                'Override the managed-file formatter command (`{files}` expands to the files). Empty uses the formatter the CLI detects.',
                        },
                    [`${ctx.constants.EXTENSION_COMMAND_PREFIX}.formatManagedFilesExclude` as const]:
                        {
                            type: 'array',
                            items: {
                                type: 'string',
                            },
                            default: [],
                            description:
                                'Managed files to leave unformatted (globs; passed to `dbx sync --format-exclude`).',
                        },
                    [`${ctx.constants.EXTENSION_COMMAND_PREFIX}.enableFormatImportGroupDefaults` as const]:
                        {
                            type: 'boolean',
                            default: true,
                            description:
                                'Add the resolved workspace custom group to Oxfmt `sortImports` when syncing or generating configs. Set to false to manage import groups yourself.',
                        },
                    [`${ctx.constants.EXTENSION_COMMAND_PREFIX}.version` as const]: {
                        type: 'string',
                        default: '',
                        description:
                            "Pin the @deltabox/toolchain version this workspace runs (empty = auto: the project's install or the extension's bundled CLI).",
                    },
                    [`${ctx.constants.EXTENSION_COMMAND_PREFIX}.style.horizontal` as const]: {
                        type: ['boolean', 'string'],
                        enum: [true, false, 'auto'],
                        default: 'auto',
                        description:
                            "Lay out the Home dashboard columns horizontally (side by side). 'auto' follows the Home view's width/orientation and the breakpoints; true/false force the mode.",
                    },
                    [`${ctx.constants.EXTENSION_COMMAND_PREFIX}.style.breakpoints` as const]: {
                        type: 'array',
                        items: {
                            type: 'number',
                        },
                        minItems: 4,
                        maxItems: 4,
                        default: [300, 450, 854, 1000],
                        description:
                            'Home dashboard width breakpoints in pixels (exactly four values). They control when the cards/buttons switch between one, two, three and four columns.',
                    },
                    [`${ctx.constants.EXTENSION_COMMAND_PREFIX}.watch` as const]: {
                        type: 'array',
                        items: {
                            type: 'string',
                        },
                        default: [],
                        description:
                            "Input globs that trigger a sync. Leave empty (the default) to watch the inputs resolved from each project's dbx.config (the config file plus the tsconfig inputs, honouring custom `tsconfig.rootFile`/`defaultFile` names). Any explicitly set value, even an empty list, replaces them. Generated outputs are never watched (prevents sync loops).",
                    },
                    [`${ctx.constants.EXTENSION_SCOPE}.registrySearchPaths` as const]: {
                        type: 'array',
                        items: {
                            type: 'string',
                        },
                        default: [],
                        description:
                            'Global template search paths (directories or http(s) registry URLs). Synced with the ~/.dbx/toolchain/cli/config.json registry.',
                    },
                    [`${ctx.constants.EXTENSION_SCOPE}.providerRegistrySearchPaths` as const]: {
                        type: 'array',
                        items: {
                            type: 'string',
                        },
                        default: [],
                        description:
                            'Global provider search paths (JSON files/directories or http(s) registry URLs). Synced with the ~/.dbx/toolchain/cli/config.json registry.',
                    },
                },
            };
        });

    if (!instance) instance = manifest;
    return manifest;
}
