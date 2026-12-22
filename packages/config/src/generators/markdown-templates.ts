/** Built-in API-style config markdown templates (`fetch-docs`, `code-docs`). */

import { sanitizeText, titleCase } from '@deltabox/toolchain/shared/utils';

import type {
    ConfigDocsCodeExample,
    ConfigDocsMeta,
    ConfigDocsParam,
    ConfigDocsSdkMethod,
    ConfigDocsSdkMeta,
    MarkdownTemplateContext,
    MarkdownTemplateScope,
} from '../types/index.js';
import { codeBlock, codeExamplesSection } from './markdown-code.js';
import {
    anchorTag,
    codeLink,
    copyLinks,
    escapeTableCell,
    formatTypeListWithLinks,
    formatTypeWithLinks,
    linkifyCodeTokens,
    linkTargetOf,
    slugAnchor,
} from './markdown-links.js';
import { filterValidLinks, inferredTypeDocs, resolveDocsMeta } from './markdown-meta.js';
import {
    authLine,
    autoCodeExamples,
    configFieldsTable,
    endpointOf,
    normalizeAuth,
    normalizeCodeExamples,
    normalizeCodeExamplesInput,
    normalizedParams,
    normalizedParamsInput,
    optionsTable,
    paramsTable,
    renderGraphQLSection,
    renderRequestBody,
    renderResponseBodies,
    scopeTitle,
    statusRows,
    stringifyExample,
    openApiStatusText,
    versionsOf,
} from './markdown-template-data.js';

function summaryLines(
    scope: MarkdownTemplateScope,
    docs: ConfigDocsMeta,
    links: Record<string, string>
): string[] {
    const summary =
        (typeof docs.summary === 'string' && docs.summary) ||
        (typeof docs.description === 'string' && docs.description) ||
        (typeof scope.meta?.description === 'string' && scope.meta.description) ||
        (typeof scope.jsonSchema.description === 'string' ? scope.jsonSchema.description : '');
    return summary ? [linkifyCodeTokens(sanitizeText(summary), links), ''] : [];
}

function examplesSection(docs: ConfigDocsMeta): string[] {
    if (!docs.examples || typeof docs.examples !== 'object' || Array.isArray(docs.examples))
        return [];
    const entries = Object.entries(docs.examples).filter(
        ([key]) => !['request', 'response'].includes(key)
    );
    if (entries.length === 0) return [];
    const lines = ['## Examples', ''];
    for (const [name, value] of entries) {
        lines.push(
            `### ${titleCase(name)}`,
            '',
            codeBlock(
                typeof value === 'string' ? 'text' : 'json',
                typeof value === 'string' ? value : stringifyExample(value)
            ),
            ''
        );
    }
    return lines;
}

function codeExamplesLines(
    docs: ConfigDocsMeta,
    scope: MarkdownTemplateScope,
    heading: string
): string[] {
    const explicit = normalizeCodeExamples(docs);
    const resolved = explicit.length > 0 ? explicit : autoCodeExamples(docs, scope);
    if (resolved.length === 0) return [];
    return [heading, '', codeExamplesSection(resolved), ''];
}

function metaBulletLines(docs: ConfigDocsMeta): string[] {
    const lines: string[] = [];
    const versions = versionsOf(docs);
    if (versions.length > 0) {
        lines.push(
            `- **API Version${versions.length > 1 ? 's' : ''}:** ${versions.map(version => `\`${version}\``).join(', ')}`
        );
    }
    if (Array.isArray(docs.tags) && docs.tags.length > 0) {
        lines.push(`- **Tags:** ${docs.tags.map(tag => `\`${String(tag)}\``).join(', ')}`);
    }
    if (docs.operationId) lines.push(`- **Operation ID:** \`${docs.operationId}\``);
    if (docs.baseUrl) lines.push(`- **Base URL:** \`${docs.baseUrl}\``);
    return lines;
}

/** Build the link targets available on a template page. */
function buildLinkMap(docs: ConfigDocsMeta, linkReferences = true): Record<string, string> {
    if (!linkReferences) return {};
    const links = copyLinks(
        docs.links && typeof docs.links === 'object' && !Array.isArray(docs.links)
            ? docs.links
            : undefined
    );
    const sdk: ConfigDocsSdkMeta =
        docs.sdk && typeof docs.sdk === 'object' && !Array.isArray(docs.sdk) ? docs.sdk : {};
    const types =
        sdk.types && typeof sdk.types === 'object' && !Array.isArray(sdk.types) ? sdk.types : {};
    for (const name of Object.keys(types)) {
        if (!linkTargetOf(links, name)) links[name] = `#type-${slugAnchor(name)}`;
    }
    const methods = [
        ...(Array.isArray(sdk.methods) ? sdk.methods : []),
        ...(Array.isArray(sdk.functions) ? sdk.functions : []),
    ].filter(
        (method): method is ConfigDocsSdkMethod =>
            Boolean(method) && typeof method === 'object' && typeof method.name === 'string'
    );
    for (const method of methods) {
        if (!linkTargetOf(links, method.name)) {
            links[method.name] = `#method-${slugAnchor(method.name)}`;
        }
        for (const param of methodOptionParams(method)) {
            if (!param.name) continue;
            const id = `sdk-option-${slugAnchor(method.name)}-${slugAnchor(param.name)}`;
            const dotted = `${method.name}.${param.name}`;
            if (!linkTargetOf(links, dotted)) links[dotted] = `#${id}`;
            if (!linkTargetOf(links, param.name)) links[param.name] = `#${id}`;
        }
    }
    for (const param of normalizedParams(docs)) {
        if (param.name && !linkTargetOf(links, param.name)) {
            links[param.name] = `#param-${slugAnchor(param.name)}`;
        }
    }
    return links;
}

function methodOptionParams(method: ConfigDocsSdkMethod): ConfigDocsParam[] {
    return normalizedParamsInput(method.params ?? method.options);
}

function methodLinkMap(
    method: ConfigDocsSdkMethod,
    base: Record<string, string>
): Record<string, string> {
    const map = copyLinks(base);
    const prefix = `sdk-option-${slugAnchor(method.name)}`;
    for (const param of methodOptionParams(method)) {
        if (!param.name) continue;
        const id = `${prefix}-${slugAnchor(param.name)}`;
        map[param.name] = `#${id}`;
        map[`${method.name}.${param.name}`] = `#${id}`;
    }
    return map;
}

function statusTable(rows: ReturnType<typeof statusRows>, links: Record<string, string>): string[] {
    return [
        '| Status | Meaning | Description |',
        '| ------ | ------- | ----------- |',
        ...rows.map(row => {
            const status = escapeTableCell(String(row.status ?? 200)).replace(/`/g, "'");
            const description = escapeTableCell(
                linkifyCodeTokens(sanitizeText(row.description ?? ''), links)
            );
            return `| \`${status}\` | ${openApiStatusText(status)} | ${description} |`;
        }),
    ];
}

/* -------------------------------------------------------------------------- */
/* fetch-docs — REST / GraphQL API pages                                      */
/* -------------------------------------------------------------------------- */

function renderFetchScope(
    scope: MarkdownTemplateScope,
    docs: ConfigDocsMeta,
    options: MarkdownTemplateContext['options']
): string {
    const lines: string[] = [];
    const endpoint = endpointOf(docs);
    const auth = normalizeAuth(docs.auth);
    const linkReferences = options.linkReferences !== false;
    const params = normalizedParams(docs);
    const defs = scope.definitions ?? [];
    const anchors = new Set<string>();
    for (const param of params) {
        if (param.name) anchors.add(`param-${slugAnchor(param.name)}`);
    }
    for (const def of defs) anchors.add(`option-${slugAnchor(def.path)}`);
    const links = filterValidLinks(buildLinkMap(docs, linkReferences), anchors);

    lines.push(...summaryLines(scope, docs, links));

    const meta = metaBulletLines(docs);
    if (meta.length > 0) lines.push(...meta, '');

    if (endpoint.method || endpoint.url) {
        lines.push(
            '## Endpoint',
            '',
            codeBlock('http', `${endpoint.method ?? 'GET'} ${endpoint.url ?? ''}`),
            ''
        );
    }

    if (auth.length > 0) {
        lines.push('## Authentication', '', ...auth.map(authLine), '');
    }

    if (params.length > 0) {
        lines.push(
            '## Request Parameters',
            '',
            ...paramsTable(params, {
                links,
                anchorPrefix: 'param',
                linkReferences,
            }),
            ''
        );
    }

    lines.push(...renderGraphQLSection(docs, '## GraphQL Request'));
    lines.push(...renderRequestBody(scope, docs, '## Request Body'));
    lines.push(...codeExamplesLines(docs, scope, '## Code Examples'));

    const rows = statusRows(docs);
    if (rows.length > 0) {
        lines.push('## Responses', '', ...statusTable(rows, links), '');
        lines.push(...renderResponseBodies(docs, '###'));
    }

    if (defs.length > 0) {
        lines.push(
            '## Configuration Options',
            '',
            ...configFieldsTable(defs, options.envPrefix ?? 'APP_', {
                links,
                linkReferences,
                configDocsUrl: docs.configDocsUrl,
            }),
            ''
        );
    }

    lines.push(...examplesSection(docs));
    return lines.join('\n').trim();
}

/* -------------------------------------------------------------------------- */
/* code-docs — SDK guides, API reference and code examples                    */
/* -------------------------------------------------------------------------- */

function sdkExampleSection(examples: ConfigDocsCodeExample[], heading: string): string[] {
    if (examples.length === 0) return [];
    return [heading, '', codeExamplesSection(examples), ''];
}

function renderSdkMethod(
    method: ConfigDocsSdkMethod,
    baseLinks: Record<string, string>,
    linkReferences: boolean
): string[] {
    const links = linkReferences ? methodLinkMap(method, baseLinks) : {};
    const methodSlug = slugAnchor(method.name);
    const methodAnchor = `method-${methodSlug}`;
    const lines: string[] = [anchorTag(methodAnchor), ''];
    lines.push(`### \`${method.name}\``, '');

    if (method.description) {
        lines.push(linkifyCodeTokens(sanitizeText(String(method.description)), links), '');
    }
    if (method.signature) {
        lines.push(codeBlock('ts', method.signature, 'signature'), '');
    }
    const params = methodOptionParams(method);
    if (params.length > 0) {
        lines.push(
            '#### Options',
            '',
            ...optionsTable(params, {
                links,
                anchorPrefix: `sdk-option-${methodSlug}`,
                linkReferences,
            }),
            ''
        );
    }
    const returns = method.returns ?? method.returnType;
    if (returns) {
        const linkedReturn = formatTypeWithLinks(returns, links, { tableCell: false });
        const description = method.returnDescription
            ? ` — ${linkifyCodeTokens(sanitizeText(String(method.returnDescription)), links)}`
            : '';
        lines.push(`**Returns:** ${linkedReturn}${description}`, '');
    }
    if (method.throws) {
        lines.push(`**Throws:** ${formatTypeListWithLinks(method.throws, links)}`, '');
    }
    if (method.since) lines.push(`**Since:** \`${String(method.since)}\``, '');
    if (method.deprecated) {
        const message =
            typeof method.deprecated === 'string' && method.deprecated
                ? ` - ${sanitizeText(method.deprecated)}`
                : '';
        lines.push(`**Deprecated:**${message}`, '');
    }
    const examples = normalizeCodeExamplesInput(method.codeExamples ?? method.examples);
    if (examples.length > 0) {
        lines.push('#### Example' + (examples.length > 1 ? 's' : ''), '');
        lines.push(codeExamplesSection(examples), '');
    }
    return lines;
}

function renderCodeDocsScope(
    scope: MarkdownTemplateScope,
    docs: ConfigDocsMeta,
    options: MarkdownTemplateContext['options']
): string {
    const sdk: ConfigDocsSdkMeta = docs.sdk && typeof docs.sdk === 'object' ? docs.sdk : {};
    const pkg = sdk.package ?? sdk.name;
    const linkReferences = options.linkReferences !== false;
    const methods = [
        ...(Array.isArray(sdk.methods) ? sdk.methods : []),
        ...(Array.isArray(sdk.functions) ? sdk.functions : []),
    ].filter(
        (method): method is ConfigDocsSdkMethod =>
            Boolean(method) && typeof method === 'object' && typeof method.name === 'string'
    );
    const explicitTypes =
        sdk.types && typeof sdk.types === 'object' && !Array.isArray(sdk.types)
            ? sdk.types
            : ({} as Record<string, string>);
    const inferredTypes = inferredTypeDocs(scope);
    const types = [
        ...Object.entries(explicitTypes),
        ...Object.entries(inferredTypes).filter(
            ([name]) => !Object.prototype.hasOwnProperty.call(explicitTypes, name)
        ),
    ];
    const defs = scope.definitions ?? [];
    const anchors = new Set<string>();
    for (const method of methods) {
        if (!method?.name) continue;
        const methodSlug = slugAnchor(method.name);
        anchors.add(`method-${methodSlug}`);
        for (const param of methodOptionParams(method)) {
            if (param.name) anchors.add(`sdk-option-${methodSlug}-${slugAnchor(param.name)}`);
        }
    }
    for (const [name] of types) anchors.add(`type-${slugAnchor(name)}`);
    for (const def of defs) anchors.add(`option-${slugAnchor(def.path)}`);
    const linkSource = buildLinkMap(docs, linkReferences);
    if (linkReferences) {
        for (const [name] of types) linkSource[name] ??= `#type-${slugAnchor(name)}`;
    }
    const links = filterValidLinks(linkSource, anchors);
    const lines: string[] = [];

    lines.push(...summaryLines(scope, docs, links));
    if (sdk.description) {
        lines.push(linkifyCodeTokens(sanitizeText(String(sdk.description)), links), '');
    }

    const metaRows: Array<[string, string]> = [];
    if (pkg) metaRows.push(['Package', `\`${pkg}\``]);
    if (sdk.import) {
        const importTarget = linkReferences
            ? (linkTargetOf(links, sdk.import) ?? linkTargetOf(links, pkg ?? ''))
            : undefined;
        metaRows.push([
            'Import',
            importTarget
                ? codeLink(sdk.import, importTarget)
                : `\`${escapeTableCell(sdk.import)}\``,
        ]);
    }
    const versions = versionsOf(docs);
    if (versions.length > 0) {
        metaRows.push([
            versions.length > 1 ? 'API Versions' : 'API Version',
            versions.map(version => `\`${version}\``).join(', '),
        ]);
    }
    if (Array.isArray(docs.tags) && docs.tags.length > 0) {
        metaRows.push(['Tags', docs.tags.map(tag => `\`${String(tag)}\``).join(', ')]);
    }
    if (metaRows.length > 0) {
        lines.push(
            '| SDK | Value |',
            '| --- | ----- |',
            ...metaRows.map(([key, value]) => `| **${key}** | ${value} |`),
            ''
        );
    }

    const quickStart = normalizeCodeExamples(docs);
    const sdkExamples = normalizeCodeExamplesInput(sdk.codeExamples ?? sdk.examples);
    if (quickStart.length > 0) {
        lines.push(...sdkExampleSection(quickStart, '## Quick Start'));
    } else if (sdkExamples.length > 0) {
        lines.push(...sdkExampleSection(sdkExamples, '## Quick Start'));
    } else if (sdk.import || (pkg && Array.isArray(sdk.exports) && sdk.exports.length > 0)) {
        const importPath = sdk.importPath ?? pkg ?? '';
        const exportsList = Array.isArray(sdk.exports) ? sdk.exports : [];
        const statement =
            sdk.import ??
            (exportsList.length > 0
                ? `import { ${exportsList.join(', ')} } from '${importPath}';`
                : '');
        if (statement) lines.push('## Quick Start', '', codeBlock('ts', statement), '');
    }

    if (methods.length > 0) {
        lines.push('## API Reference', '');
        for (const method of methods) {
            lines.push(...renderSdkMethod(method, links, linkReferences));
        }
    }

    if (types.length > 0) {
        lines.push('## Types', '');
        for (const [name, definition] of types) {
            lines.push(anchorTag(`type-${slugAnchor(name)}`), '');
            lines.push(`### \`${name}\``, '', '', codeBlock('ts', String(definition)), '');
        }
    }

    if (defs.length > 0) {
        lines.push(
            '## Configuration Options',
            '',
            ...configFieldsTable(defs, options.envPrefix ?? 'APP_', {
                links,
                linkReferences,
                configDocsUrl: docs.configDocsUrl,
            }),
            ''
        );
    }

    lines.push(...examplesSection(docs));
    return lines.join('\n').trim();
}

/* -------------------------------------------------------------------------- */
/* Template entry points                                                      */
/* -------------------------------------------------------------------------- */

/** Render a template's combined or per-scope markdown pages. */
export function renderMarkdownPages(
    context: MarkdownTemplateContext,
    renderScopeBody: (
        scope: MarkdownTemplateScope,
        docs: ConfigDocsMeta,
        options: MarkdownTemplateContext['options']
    ) => string
): string {
    const options = context.options;
    if (context.scope) {
        const scope = context.scopes.find(item => item.name === context.scope);
        if (!scope) return '';
        const docs = resolveDocsMeta(scope, context.template);
        const title = scopeTitle(scope, docs);
        const parts = [
            context.renderFrontmatter(title).trimEnd(),
            '',
            `# ${title}`,
            '',
            renderScopeBody(scope, docs, options),
            '',
        ];
        return `${parts.join('\n').trim()}\n`;
    }
    const title = options.title ?? 'Configuration';
    const parts: string[] = [context.renderFrontmatter(title).trimEnd(), '', `# ${title}`, ''];
    for (const scope of context.scopes) {
        const docs = resolveDocsMeta(scope, context.template);
        parts.push(`## ${scopeTitle(scope, docs)}`, '', renderScopeBody(scope, docs, options), '');
    }
    return `${parts.join('\n').trim()}\n`;
}

/** Built-in `fetch-docs` markdown template (REST/GraphQL API pages). */
export function renderFetchDocs(context: MarkdownTemplateContext): string {
    return renderMarkdownPages(context, renderFetchScope);
}

/** Built-in `code-docs` markdown template (SDK guides, API reference and code examples). */
export function renderCodeDocs(context: MarkdownTemplateContext): string {
    return renderMarkdownPages(context, renderCodeDocsScope);
}
