/**
 * Config markdown generator. Renders one reference file per scope (base +
 * grouped configs) plus an index that lists the required + core configs.
 */

import fs from 'node:fs';

import type { Schema } from 'untyped';

import { titleCase } from '@deltabox/toolchain/shared/utils';

import { collectDefinitions, DEFAULT_ENV_PREFIX } from '../collect.js';
import {
    metaOf,
    normalizeConfigSchema,
    normalizeConfigZodSchema,
    splitBaseSchema,
    toJsonSchemaSafe,
} from '../schema.js';
import type {
    ConfigDef,
    ConfigMarkdownTemplate,
    ConfigSchema,
    GenerateEnvMarkdownOptions,
    GenerateMarkdownFileOptions,
    GenerateMarkdownOptions,
    MarkdownTemplateContext,
    MarkdownTemplateRenderer,
    MarkdownTemplateScope,
    RenderMarkdownOptions,
} from '../types/index.js';
import { envAliasesOf, envAliasesSuffix, envNameOf, isEnvVariable } from './env-file.js';
import { renderCliDocs } from './markdown-cli-docs.js';
import { renderConfigSectionsMarkdown } from './markdown-config-file.js';
import { escapeMarkdownText } from './markdown-escape.js';
import type { RenderOptions, SchemaNode } from './markdown-helpers.js';
import { formatDefault, frontmatterLines, renderFields } from './markdown-helpers.js';
import { slugAnchor } from './markdown-links.js';
import { filterValidLinks, resolveDocsMeta } from './markdown-meta.js';
import { renderCodeDocs, renderFetchDocs } from './markdown-templates.js';
import { resolveGeneratedFile } from './output.js';
interface EnvVarRow {
    name: string;
    aliases?: string[];
    scope: string;
    description?: string;
    default?: unknown;
    required?: boolean;
    secret?: boolean;
    public?: boolean;
}

/** Collect the option anchors emitted for a rendered config property tree. */
function collectOptionAnchors(node: SchemaNode, anchors: Set<string>, prefix: string[] = []): void {
    for (const [key, child] of Object.entries(node.properties ?? {})) {
        const next = [...prefix, key];
        anchors.add(`option-${slugAnchor(next.join('.'))}`);
        if (child && typeof child === 'object' && child.type === 'object' && child.properties) {
            collectOptionAnchors(child, anchors, next);
        }
    }
}

/** Render the markdown reference for a single scope (base + grouped configs). */
function renderScopeMarkdown(
    scope: string,
    schema: Schema,
    options: RenderMarkdownOptions = {}
): string {
    const outline = options.outline ?? [2, 3, 4];
    const linkReferences = options.linkReferences !== false;
    const { base, groups } = splitBaseSchema(schema, options.baseGroup, options.flatten);
    const groupsObj = (groups.properties ?? {}) as Record<string, Schema>;
    const anchors = new Set<string>();
    collectOptionAnchors(base as unknown as SchemaNode, anchors);
    for (const [group, groupSchema] of Object.entries(groupsObj)) {
        collectOptionAnchors(groupSchema as unknown as SchemaNode, anchors, [group]);
    }
    const meta = metaOf(schema);
    const rawLinks =
        meta && meta.docs && typeof meta.docs.links === 'object' ? meta.docs.links : undefined;
    const links = linkReferences ? filterValidLinks(rawLinks, anchors) : undefined;
    const opts: RenderOptions = {
        useFlags: scope === (options.cliScope ?? 'cli'),
        baseGroup: options.baseGroup,
        links,
        ...(options.envPrefix ? { envPrefix: options.envPrefix } : {}),
        ...(options.shortFlags ? { shortFlags: options.shortFlags } : {}),
        ...(options.includeRequired !== undefined
            ? { includeRequired: options.includeRequired }
            : {}),
        ...(options.includeDeprecated !== undefined
            ? { includeDeprecated: options.includeDeprecated }
            : {}),
        ...(options.includeExamples !== undefined
            ? { includeExamples: options.includeExamples }
            : {}),
        ...(options.includeSince !== undefined ? { includeSince: options.includeSince } : {}),
        ...(options.includeSee !== undefined ? { includeSee: options.includeSee } : {}),
        ...(options.includeRemarks !== undefined ? { includeRemarks: options.includeRemarks } : {}),
        ...(options.includeExperimental !== undefined
            ? { includeExperimental: options.includeExperimental }
            : {}),
        ...(options.includeAlpha !== undefined ? { includeAlpha: options.includeAlpha } : {}),
        ...(options.includeBeta !== undefined ? { includeBeta: options.includeBeta } : {}),
    };
    const title = `${titleCase(scope)} Configuration`;
    const scopeDescription =
        typeof meta?.description === 'string' && meta.description.trim()
            ? meta.description
            : undefined;
    const parts: string[] = [
        ...frontmatterLines(options, title, outline),
        `# ${title}`,
        '',
        ...(scopeDescription ? [scopeDescription, ''] : []),
        'Every setting below is configured through a config value.',
        '',
        '## Base',
        '',
        ...renderFields(base as unknown as SchemaNode, '###', opts),
    ];
    for (const [group, groupSchema] of Object.entries(groupsObj)) {
        parts.push(
            '',
            `## ${titleCase(group)}`,
            '',
            ...renderFields(groupSchema as unknown as SchemaNode, '###', opts, [group])
        );
    }
    const content = `${parts.join('\n').trim()}\n`;
    return options.onContent?.(content) ?? content;
}

/** A table row for a collected definition (env name included for path-derived vars). */
function envRowOf(def: ConfigDef, scope: string, envPrefix: string): EnvVarRow {
    return {
        name: envNameOf(def, envPrefix),
        ...(envAliasesOf(def).length > 0 ? { aliases: envAliasesOf(def) } : {}),
        scope,
        ...(def.description ? { description: def.description } : {}),
        ...(def.default !== undefined && !def.secret ? { default: def.default } : {}),
        ...(def.required ? { required: true } : {}),
        ...(def.secret ? { secret: true } : {}),
        ...(def.public ? { public: true } : {}),
    };
}

/** Render the index file: explains the env convention + lists required/core. */
function renderConfigIndex(schema: ConfigSchema, options: RenderMarkdownOptions = {}): string {
    const outline = options.outline ?? [2, 3, 4];
    const envPrefix = options.envPrefix ?? DEFAULT_ENV_PREFIX;
    const labels = options.labels ?? {};
    const required: EnvVarRow[] = [];
    const core: EnvVarRow[] = [];
    const scopes = normalizeConfigSchema(schema);

    for (const [scopeName, scopeSchema] of Object.entries(scopes)) {
        const { base } = splitBaseSchema(scopeSchema, options.baseGroup, options.flatten);
        for (const def of collectDefinitions(base as unknown as ConfigSchema, {
            envPrefix,
            envPathOf: options.envPathOf,
        })) {
            if (isEnvVariable(def)) core.push(envRowOf(def, scopeName, envPrefix));
        }
    }
    for (const def of collectDefinitions(schema, {
        envPrefix,
        envPathOf: options.envPathOf,
    })) {
        if (def.required && isEnvVariable(def)) {
            required.push(envRowOf(def, def.scope, envPrefix));
        }
    }

    const table = (rows: EnvVarRow[]) =>
        [
            '| Variable | Default | Description |',
            '| -------- | ------- | ----------- |',
            ...rows.map(
                row =>
                    `| \`${escapeCodeText(row.name)}\`${envAliasesSuffix(row.aliases ?? [], alias => `\`${escapeCodeText(alias)}\``)} | ${
                        row.default === undefined ? '-' : escapeCodeCell(formatDefault(row.default))
                    } | ${escapeTableCell(row.description ?? '')} |`
            ),
        ].join('\n');

    const title = labels.title ?? 'Environment variables';
    const intro =
        options.intro ??
        `Environment variables are prefixed with \`${options.envPrefix ?? DEFAULT_ENV_PREFIX}\`.
The underscore is a path separator, so every config value has an environment
variable equivalent.`;
    const requiredNote =
        options.requiredNote ?? 'These variables have no safe default and **must** be set:';
    const coreNote = options.coreNote ?? 'The core (base) config values:';
    const references =
        options.references && options.references.length
            ? `\n## References\n\n${options.references
                  .map(ref => `- [${ref.label}](${ref.href})`)
                  .join('\n')}\n`
            : '';

    const content = `${frontmatterLines(options, title, outline).join('\n')}
# ${title}

${intro}

## ${labels.required ?? 'Required'}

${requiredNote}

${table(required)}

## ${labels.core ?? 'Core'}

${coreNote}

${table(core)}
${references}`;
    return options.onContent?.(content) ?? content;
}

/** Render a single markdown page with frontmatter and a title. */
export function generateMarkdownFile(options: GenerateMarkdownFileOptions): string {
    const outline = options.outline ?? [2, 3];
    const parts = [
        ...frontmatterLines({}, options.title, outline),
        `# ${options.title}`,
        '',
        options.body.trim(),
    ];
    const content = `${parts.join('\n').trimEnd()}\n`;
    return options.onContent?.(content) ?? content;
}

/** Escape a table cell, leaving its code spans raw (see {@link escapeMarkdownText}). */
function escapeTableCell(value: string): string {
    return escapeMarkdownText(value, { table: true });
}

/** Escape content placed inside inline code in a markdown table cell. */
function escapeCodeCell(value: string): string {
    return value.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

/** Escape raw text before wrapping it in an inline code span. */
function escapeCodeText(value: string): string {
    return escapeCodeCell(value).replace(/`/g, "'");
}

/** Render the environment-variable reference page from collected config defs. */
export function generateEnvMarkdown(
    vars: readonly ConfigDef[],
    options: GenerateEnvMarkdownOptions = {}
): string {
    const title = options.title ?? 'Environment variables';
    const outline = options.outline ?? [2, 3];
    const intro =
        options.intro ??
        [
            'Env vars are opt-in: a schema field is read from one only when its meta sets',
            '`envName`, `envAliases` or `envPath`. `secret: { env: true }` keeps one out of',
            'this list (see the',
            '[Config Generator](/guide/config-generator/describe-a-scope#env-vars-and-cli-flags-are-opt-in)).',
        ].join('\n');
    const envPrefix = options.envPrefix ?? DEFAULT_ENV_PREFIX;
    const rows = vars
        .filter(isEnvVariable)
        .map(variable => ({ ...variable, name: envNameOf(variable, envPrefix) }));
    const parts = [...frontmatterLines({}, title, outline), `# ${title}`, '', intro, ''];
    if (rows.length === 0) {
        parts.push('No environment-backed toolchain settings are declared.');
    } else {
        parts.push(
            '| Variable | Scope | Default | Description |',
            '| -------- | ----- | ------- | ----------- |',
            ...rows.map(
                variable =>
                    `| \`${escapeCodeText(variable.name)}\`${envAliasesSuffix(envAliasesOf(variable), alias => `\`${escapeCodeText(alias)}\``)} | ${escapeCodeText(variable.scope)} | ${
                        variable.secret || variable.default === undefined
                            ? '-'
                            : escapeCodeCell(formatDefault(variable.default))
                    } | ${escapeTableCell(variable.description ?? '')} |`
            )
        );
    }
    const content = `${parts.join('\n').trimEnd()}\n`;
    return options.onContent?.(content) ?? content;
}

/**
 * The scopes as JSON Schema for the combined reference. Zod scopes go through
 * `toJSONSchema` (which keeps unions, enums, literals and `$defs`) instead of the
 * untyped lowering, which collapses unions to `any` with a `{}` default.
 */
function jsonScopesOf(
    schema: ConfigSchema,
    _scopes: Record<string, Schema>
): Record<string, Schema> {
    const normalized = normalizeConfigZodSchema(schema);
    const out: Record<string, Schema> = {};
    for (const [key, value] of Object.entries(normalized)) {
        out[key] = toJsonSchemaSafe(value, { target: 'draft-2020-12' }) as Schema;
    }
    return out;
}

function resolveTemplate(
    choice: ConfigMarkdownTemplate | undefined,
    custom: GenerateMarkdownOptions['templates']
): { name: string; renderer: MarkdownTemplateRenderer | undefined } {
    const selected: ConfigMarkdownTemplate = choice ?? 'config-docs';
    if (typeof selected === 'function') {
        return { name: selected.name || 'custom', renderer: selected };
    }
    if (selected === 'config-docs') return { name: selected, renderer: undefined };
    if (selected === 'fetch-docs') return { name: selected, renderer: renderFetchDocs };
    if (selected === 'code-docs') return { name: selected, renderer: renderCodeDocs };
    if (selected === 'cli-docs') return { name: selected, renderer: renderCliDocs };
    const registered =
        custom && Object.prototype.hasOwnProperty.call(custom, selected)
            ? custom[selected]
            : undefined;
    if (registered) return { name: selected, renderer: registered };
    throw new Error(
        `Unknown config markdown template "${selected}". Available templates: config-docs, fetch-docs, code-docs, cli-docs${
            custom && Object.keys(custom).length > 0 ? `, ${Object.keys(custom).join(', ')}` : ''
        }.`
    );
}

function buildTemplateContext(
    schema: ConfigSchema,
    scopes: Record<string, Schema>,
    jsonSchemas: Record<string, Schema>,
    options: GenerateMarkdownOptions,
    templateName: string,
    scopeName?: string
): MarkdownTemplateContext {
    const outline = options.outline ?? [2, 3, 4];
    // Fields hidden from generated outputs (`secret: { file: true }`) are
    // left out of the template data; env.md and the CLI docs list their env
    // vars and flags on their own terms.
    const allDefinitions = collectDefinitions(schema, {
        envPrefix: options.envPrefix,
        envPathOf: options.envPathOf,
    }).filter(def => def.hidden?.file !== true);
    const templateScopes: MarkdownTemplateScope[] = Object.entries(scopes).map(
        ([name, scopeSchema]) => {
            const meta = metaOf(scopeSchema);
            const definitions = collectDefinitions(
                { [name]: scopeSchema } as unknown as ConfigSchema,
                { envPrefix: options.envPrefix, envPathOf: options.envPathOf }
            ).filter(def => def.hidden?.file !== true);
            const scope: MarkdownTemplateScope = {
                name,
                schema: scopeSchema,
                jsonSchema: (jsonSchemas[name] ?? {}) as Record<string, unknown>,
                ...(meta ? { meta } : {}),
                definitions,
            };
            return { ...scope, docs: resolveDocsMeta(scope, templateName) };
        }
    );
    const plainOptions = { ...options, outline };
    delete plainOptions.onContent;
    return {
        template: templateName,
        ...(scopeName ? { scope: scopeName } : {}),
        scopes: templateScopes,
        definitions: scopeName
            ? (templateScopes.find(item => item.name === scopeName)?.definitions ?? [])
            : allDefinitions,
        options: plainOptions,
        renderFrontmatter: title => frontmatterLines(options, title, outline).join('\n'),
        renderConfigDocs: () => {
            if (scopeName && scopes[scopeName]) {
                return renderScopeMarkdown(scopeName, scopes[scopeName]!, plainOptions);
            }
            return renderConfigSectionsMarkdown(jsonSchemas, plainOptions);
        },
    };
}

/** Generate markdown file contents (and optionally write them). */
export function generateConfigMarkdown(
    schema: ConfigSchema,
    options: GenerateMarkdownOptions = {}
): Record<string, string> {
    const outline = options.outline ?? [2, 3, 4];
    const scopes = normalizeConfigSchema(schema);
    const jsonSchemas = jsonScopesOf(schema, scopes);
    const contents: Record<string, string> = {};
    const metaByScope = new Map(
        Object.entries(scopes).map(([name, scopeSchema]) => [name, metaOf(scopeSchema)])
    );
    const put = (file: string, content: string): void => {
        if (Object.prototype.hasOwnProperty.call(contents, file)) {
            throw new Error(`Markdown output file collision for "${file}".`);
        }
        contents[file] = content;
    };
    if (options.combined) {
        const file = options.indexFilename ?? 'index.md';
        const firstTemplate = [...metaByScope.values()]
            .map(meta => meta?.docs?.template)
            .find(template => typeof template === 'string');
        const choice = options.template ?? firstTemplate;
        const resolved = resolveTemplate(choice, options.templates);
        if (!resolved.renderer) {
            put(
                file,
                renderConfigSectionsMarkdown(jsonSchemas, {
                    ...options,
                    outline,
                })
            );
        } else {
            const context = buildTemplateContext(
                schema,
                scopes,
                jsonSchemas,
                options,
                resolved.name
            );
            const rendered = resolved.renderer(context);
            put(file, options.onContent?.(rendered) ?? rendered);
        }
    } else {
        for (const [scopeName, scopeSchema] of Object.entries(scopes)) {
            const docs = metaByScope.get(scopeName)?.docs;
            const choice = options.template ?? docs?.template;
            const resolved = resolveTemplate(choice, options.templates);
            if (!resolved.renderer) {
                put(
                    `${scopeName}.md`,
                    renderScopeMarkdown(scopeName, scopeSchema, {
                        ...options,
                        outline,
                    })
                );
            } else {
                const context = buildTemplateContext(
                    schema,
                    scopes,
                    jsonSchemas,
                    options,
                    resolved.name,
                    scopeName
                );
                const rendered = resolved.renderer(context);
                put(`${scopeName}.md`, options.onContent?.(rendered) ?? rendered);
            }
        }
        put(
            options.indexFilename ?? 'index.md',
            renderConfigIndex(schema, {
                ...options,
                outline,
            })
        );
    }
    if (typeof options.outputDir === 'string') {
        fs.mkdirSync(options.outputDir, { recursive: true });
        for (const [file, content] of Object.entries(contents)) {
            fs.writeFileSync(resolveGeneratedFile(options.outputDir, file), content, 'utf-8');
        }
    }
    return contents;
}
