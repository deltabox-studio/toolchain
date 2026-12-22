/** Shared data extraction helpers for the API-style markdown templates. */

import { sanitizeText, titleCase } from '@deltabox/toolchain/shared/utils';

import type {
    ConfigDef,
    ConfigDocsAuth,
    ConfigDocsCodeExample,
    ConfigDocsMeta,
    ConfigDocsParam,
    ConfigDocsResponse,
    MarkdownTemplateScope,
} from '../types/index.js';
import { envNameOf } from './env-file.js';
import {
    anchorTag,
    codeLink,
    escapeTableCell,
    formatTypeWithLinks,
    linkifyCodeTokens,
    slugAnchor,
} from './markdown-links.js';
import { cliFlagOfDef, cliShortOfDef, exampleOfDef } from './markdown-meta.js';

export const OPENAPI_STATUS_TEXT: Record<string, string> = {
    '200': 'OK',
    '201': 'Created',
    '202': 'Accepted',
    '204': 'No Content',
    '301': 'Moved Permanently',
    '302': 'Found',
    '304': 'Not Modified',
    '400': 'Bad Request',
    '401': 'Unauthorized',
    '403': 'Forbidden',
    '404': 'Not Found',
    '409': 'Conflict',
    '422': 'Unprocessable Entity',
    '429': 'Too Many Requests',
    '500': 'Internal Server Error',
    '502': 'Bad Gateway',
    '503': 'Service Unavailable',
};

function asRecord(value: unknown): Record<string, unknown> | undefined {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

export function stringifyExample(value: unknown): string {
    return JSON.stringify(value, null, 2) ?? 'null';
}

export function normalizeCodeExamplesInput(
    raw: Record<string, string> | ConfigDocsCodeExample[] | undefined
): ConfigDocsCodeExample[] {
    if (!raw) return [];
    if (Array.isArray(raw)) {
        return raw
            .filter(item => item && typeof item === 'object')
            .map(item => {
                const record = item as unknown as Record<string, unknown>;
                return {
                    language: String(record.language ?? record.lang ?? 'text'),
                    label:
                        typeof record.label === 'string'
                            ? record.label
                            : typeof record.lang === 'string'
                              ? record.lang
                              : undefined,
                    code: String(record.code ?? ''),
                    ...(typeof record.title === 'string' ? { title: record.title } : {}),
                };
            });
    }
    return Object.entries(raw).map(([language, code]) => ({
        language,
        label: language,
        code: String(code),
    }));
}

export function normalizeCodeExamples(docs: ConfigDocsMeta | undefined): ConfigDocsCodeExample[] {
    return normalizeCodeExamplesInput(docs?.codeExamples ?? docs?.codeSamples);
}

export function normalizedParamsInput(
    raw: ConfigDocsParam[] | Record<string, unknown> | undefined
): ConfigDocsParam[] {
    if (Array.isArray(raw)) {
        return raw.map(item => ({
            ...item,
            in: item.in ?? 'query',
            type: item.type ?? 'string',
            required: item.required ?? false,
        }));
    }
    const record = asRecord(raw);
    if (!record) return [];
    return Object.entries(record).map(([name, spec]) => {
        const detail = asRecord(spec);
        if (detail) {
            return {
                name,
                in: typeof detail.in === 'string' ? detail.in : 'query',
                type: typeof detail.type === 'string' ? detail.type : 'string',
                required: detail.required === true,
                ...(detail.description !== undefined
                    ? { description: String(detail.description) }
                    : {}),
                ...(detail.default !== undefined ? { default: detail.default } : {}),
                ...(detail.example !== undefined ? { example: detail.example } : {}),
            };
        }
        return {
            name,
            in: 'query',
            type: typeof spec === 'string' ? 'string' : 'unknown',
            required: false,
            example: spec,
        };
    });
}

export function normalizedParams(docs: ConfigDocsMeta | undefined): ConfigDocsParam[] {
    return normalizedParamsInput(docs?.params ?? docs?.request?.params);
}

export function normalizeAuth(auth: ConfigDocsMeta['auth']): ConfigDocsAuth[] {
    if (!auth) return [];
    if (typeof auth === 'string') return [{ type: 'bearer', scheme: 'bearer', description: auth }];
    const list = Array.isArray(auth) ? auth : [auth];
    return list.map(item =>
        typeof item === 'string' ? { type: 'bearer', scheme: 'bearer', description: item } : item
    );
}

export function authLine(auth: ConfigDocsAuth): string {
    const type = auth.type ?? auth.scheme ?? 'bearer';
    const header =
        auth.header ??
        auth.name ??
        (String(type).toLowerCase() === 'bearer' ? 'Authorization' : undefined);
    const location = auth.in ? ` in ${auth.in}` : header ? ` in header \`${header}\`` : '';
    const env = auth.env ? ` (env \`${auth.env}\`)` : '';
    const desc = auth.description ? ` — ${sanitizeText(auth.description)}` : '';
    return `- **${auth.scheme ?? type}**${location}${env}${desc}`;
}

export function exampleFromSchema(schema: Record<string, unknown> | undefined): unknown {
    if (!schema) return undefined;
    const example = schema.example ?? schema.examples;
    if (Array.isArray(example)) {
        if (example.length > 0) return example[0];
    } else if (example !== undefined) {
        return example;
    }
    if ('default' in schema) return schema.default;
    if ('const' in schema) return schema.const;
    if (Array.isArray(schema.enum) && schema.enum.length > 0) return schema.enum[0];
    const type = Array.isArray(schema.type)
        ? schema.type.find(item => item !== 'null')
        : schema.type;
    if (type === 'object' || schema.properties) {
        const properties = asRecord(schema.properties) ?? {};
        const out: Record<string, unknown> = {};
        for (const [key, child] of Object.entries(properties)) {
            const childRecord = asRecord(child);
            if (childRecord && (childRecord.secret === true || childRecord.writeOnly === true)) {
                continue;
            }
            const value = exampleFromSchema(childRecord);
            if (value !== undefined) out[key] = value;
        }
        return out;
    }
    if (type === 'array') {
        const item = exampleFromSchema(asRecord(schema.items));
        return item === undefined ? [] : [item];
    }
    if (type === 'integer' || type === 'number') return 0;
    if (type === 'boolean') return true;
    if (type === 'null') return null;
    if (type === 'string') return 'string';
    return undefined;
}

export function requestBodyOf(docs: ConfigDocsMeta, scope: MarkdownTemplateScope): unknown {
    const explicit = docs.request?.body ?? docs.request?.example ?? docs.request?.data ?? docs.body;
    if (explicit !== undefined) return explicit;
    if (docs.examples?.request !== undefined) return docs.examples.request;
    const method = (docs.request?.method ?? docs.method ?? '').toUpperCase();
    if (method === 'GET' || method === 'HEAD') return undefined;
    return exampleFromSchema(scope.jsonSchema);
}

export function responseBodyOf(
    response: ConfigDocsResponse | undefined,
    docs: ConfigDocsMeta,
    allowDocFallback = true
): unknown {
    const own = response?.body ?? response?.data ?? response?.example;
    if (own !== undefined) return own;
    if (!allowDocFallback) return undefined;
    return docs.response?.body ?? docs.response?.data ?? docs.response?.example ?? docs.data;
}

export function statusRows(docs: ConfigDocsMeta = {}): ConfigDocsResponse[] {
    const rows: ConfigDocsResponse[] = [];
    if (Array.isArray(docs.responses)) rows.push(...docs.responses);
    else if (docs.response) rows.push(docs.response);
    const statuses = docs.statusCodes;
    if (Array.isArray(statuses)) {
        for (const item of statuses) {
            if (typeof item === 'object' && item !== null) rows.push(item);
            else rows.push({ status: item, description: OPENAPI_STATUS_TEXT[String(item)] });
        }
    } else if (statuses) {
        for (const [status, description] of Object.entries(statuses)) {
            rows.push({ status, description });
        }
    }
    if (
        rows.length === 0 &&
        (docs.body !== undefined || docs.data !== undefined || docs.response)
    ) {
        rows.push({ status: 200, description: OPENAPI_STATUS_TEXT['200'] });
    }
    const seen = new Set<string>();
    return rows
        .map(row => ({
            ...row,
            status: row.status ?? row.code ?? 200,
            description:
                row.description ?? OPENAPI_STATUS_TEXT[String(row.status ?? row.code ?? 200)] ?? '',
        }))
        .filter(row => {
            const key = String(row.status);
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
        });
}

export function endpointOf(docs: ConfigDocsMeta = {}): {
    method?: string;
    url?: string;
    path?: string;
} {
    const graphql = docs.graphql;
    const method = docs.request?.method ?? docs.method ?? (graphql ? 'POST' : undefined);
    const path = docs.request?.path ?? docs.path;
    const base = typeof docs.baseUrl === 'string' ? docs.baseUrl.replace(/\/+$/, '') : undefined;
    const explicit =
        docs.request?.url ?? docs.url ?? docs.endpoint ?? graphql?.endpoint ?? graphql?.url;
    const url =
        explicit ??
        (path
            ? `${base ?? 'https://api.example.com'}${path.startsWith('/') ? '' : '/'}${path}`
            : base);
    return {
        ...(method ? { method: method.toUpperCase() } : {}),
        ...(url ? { url } : {}),
        ...(path ? { path } : {}),
    };
}

export function autoCodeExamples(
    docs: ConfigDocsMeta,
    scope: MarkdownTemplateScope
): ConfigDocsCodeExample[] {
    const graphql = docs.graphql;
    if (graphql?.query) {
        const endpoint = graphql.endpoint ?? graphql.url ?? 'https://api.example.com/graphql';
        const variables = graphql.variables ?? {};
        const payload = stringifyExample({
            query: graphql.query,
            ...(graphql.operationName ? { operationName: graphql.operationName } : {}),
            variables,
        });
        const escapedPayload = payload.replace(/'/g, `'\\''`);
        return [
            {
                language: 'bash',
                label: 'curl',
                code: `curl --request POST \\\n  --url "${endpoint}" \\\n  --header "Content-Type: application/json" \\\n  --header "Authorization: Bearer $API_TOKEN" \\\n  --data '${escapedPayload}'`,
            },
            {
                language: 'js',
                label: 'fetch',
                code: `const response = await fetch("${endpoint}", {\n  method: "POST",\n  headers: {\n    "Content-Type": "application/json",\n    Authorization: \`Bearer \${process.env.API_TOKEN}\`,\n  },\n  body: JSON.stringify(${payload.replace(/\n/g, '\n  ')}),\n});\nconst result = await response.json();`,
            },
        ];
    }
    const { method, url } = endpointOf(docs);
    if (!method || !url) return [];
    const headers = { ...docs.headers, ...docs.request?.headers };
    const auth = normalizeAuth(docs.auth);
    if (
        auth.length > 0 &&
        !Object.keys(headers).some(key => key.toLowerCase() === 'authorization')
    ) {
        headers.Authorization = 'Bearer $API_TOKEN';
    }
    const body = requestBodyOf(docs, scope);
    const curlLines = [
        `curl --request ${method} \\`,
        `  --url "${url}"`,
        ...Object.entries(headers).map(([key, value]) => `  --header "${key}: ${value}"`),
    ];
    if (body !== undefined) {
        const escaped = stringifyExample(body).replace(/'/g, `'\\''`);
        curlLines[curlLines.length - 1] += ' \\';
        curlLines.push(`  --data '${escaped}'`);
    }
    const jsHeaders = Object.entries(headers)
        .map(([key, value]) => `    "${key}": "${value.replace(/"/g, '\\"')}",`)
        .join('\n');
    const js = [
        `const response = await fetch("${url}", {`,
        `  method: "${method}",`,
        ...(jsHeaders ? [`  headers: {\n${jsHeaders}\n  },`] : []),
        ...(body !== undefined ? [`  body: JSON.stringify(${stringifyExample(body)}),`] : []),
        '});',
        'const result = await response.json();',
    ].join('\n');
    return [
        { language: 'bash', label: 'curl', code: curlLines.join('\n') },
        { language: 'js', label: 'fetch', code: js },
    ];
}

export interface TableLinkOptions {
    /** Targets for types/options referenced by cells. */
    links?: Record<string, string>;
    /** Prefix for per-row anchors (eg. `param`, `option`). */
    anchorPrefix?: string;
    /** Emit reference links. @default true */
    linkReferences?: boolean;
}

function codeCell(value: string): string {
    return '`' + escapeTableCell(value) + '`';
}

function exampleCell(value: unknown): string {
    if (value === undefined) return '';
    const text = typeof value === 'string' ? value : JSON.stringify(value);
    return codeCell(String(text));
}

function rowNameCell(name: string, options: TableLinkOptions): { cell: string; anchorId?: string } {
    const anchorId =
        options.anchorPrefix !== undefined
            ? `${options.anchorPrefix}-${slugAnchor(name)}`
            : undefined;
    const target =
        options.linkReferences === false
            ? undefined
            : (options.links?.[name] ?? (anchorId ? `#${anchorId}` : undefined));
    const label = target ? codeLink(name, target) : codeCell(name);
    return {
        cell: anchorId ? `${anchorTag(anchorId)}${label}` : label,
        ...(anchorId ? { anchorId } : {}),
    };
}

function paramDescriptionCell(description: string | undefined, options: TableLinkOptions): string {
    const sanitized = sanitizeText(description ?? '');
    return escapeTableCell(
        options.linkReferences === false || !options.links
            ? sanitized
            : linkifyCodeTokens(sanitized, options.links)
    );
}

export function optionsTable(params: ConfigDocsParam[], options: TableLinkOptions = {}): string[] {
    if (params.length === 0) return [];
    const links = options.linkReferences === false ? {} : (options.links ?? {});
    return [
        '| Name | Type | Required | Default | Description | Example |',
        '| ---- | ---- | -------- | ------- | ----------- | ------- |',
        ...params.map(param => {
            const name = rowNameCell(param.name, options).cell;
            const type = formatTypeWithLinks(param.type ?? 'string', links);
            return `| ${name} | ${type} | ${param.required ? 'Yes' : 'No'} | ${exampleCell(param.default)} | ${paramDescriptionCell(param.description, options)} | ${exampleCell(param.example)} |`;
        }),
    ];
}

export function paramsTable(params: ConfigDocsParam[], options: TableLinkOptions = {}): string[] {
    if (params.length === 0) return [];
    const links = options.linkReferences === false ? {} : (options.links ?? {});
    return [
        '| Name | In | Type | Required | Default | Description | Example |',
        '| ---- | -- | ---- | -------- | ------- | ----------- | ------- |',
        ...params.map(param => {
            const name = rowNameCell(param.name, options).cell;
            const type = formatTypeWithLinks(param.type ?? 'string', links);
            return `| ${name} | ${escapeTableCell(param.in ?? 'query')} | ${type} | ${param.required ? 'Yes' : 'No'} | ${exampleCell(param.default)} | ${paramDescriptionCell(param.description, options)} | ${exampleCell(param.example)} |`;
        }),
    ];
}

export function configFieldsTable(
    defs: ConfigDef[],
    envPrefix = 'APP_',
    options: TableLinkOptions & { configDocsUrl?: string } = {}
): string[] {
    if (defs.length === 0) return [];
    const links = options.linkReferences === false ? {} : (options.links ?? {});
    const base = options.configDocsUrl?.replace(/#.*$/, '').replace(/\/+$/, '');
    return [
        '| Name | Type | Required | Default | Env / CLI | Description | Example |',
        '| ---- | ---- | -------- | ------- | --------- | ----------- | ------- |',
        ...defs.map(def => {
            const env = envNameOf(def, envPrefix);
            const cliFlag = cliFlagOfDef(def);
            const cliShort = cliShortOfDef(def);
            const cliLabel =
                cliFlag && cliShort && !cliFlag.startsWith(cliShort)
                    ? `${cliShort}, ${cliFlag}`
                    : cliFlag;
            const flags = [env, cliLabel].filter(Boolean).join(' / ');
            const anchorId = `option-${slugAnchor(def.path)}`;
            const target = base ? `${base}#${anchorId}` : `#${anchorId}`;
            const name =
                options.linkReferences === false
                    ? `${anchorTag(anchorId)}${codeCell(def.path)}`
                    : `${anchorTag(anchorId)}${codeLink(def.path, target)}`;
            const type = formatTypeWithLinks(
                def.meta?.tsType ?? def.type ?? def.kind ?? 'unknown',
                links
            );
            const description = paramDescriptionCell(def.description, options);
            const example = exampleCell(exampleOfDef(def));
            return `| ${name} | ${type} | ${def.required ? 'Yes' : 'No'} | ${exampleCell(def.default)} | ${flags ? codeCell(flags) : ''} | ${description} | ${example} |`;
        }),
    ];
}

export function scopeTitle(scope: MarkdownTemplateScope, docs: ConfigDocsMeta = {}): string {
    const meta = scope.meta;
    return docs.title ?? meta?.typeName ?? meta?.id ?? `${titleCase(scope.name)} Documentation`;
}

export function versionsOf(docs: ConfigDocsMeta = {}): string[] {
    return [
        ...(docs.apiVersion ? [docs.apiVersion] : []),
        ...(Array.isArray(docs.apiVersions)
            ? docs.apiVersions.filter(version => version !== docs.apiVersion)
            : []),
    ];
}

export function renderGraphQLSection(docs: ConfigDocsMeta = {}, heading: string): string[] {
    const graphql = docs.graphql ?? docs.request?.graphql;
    if (!graphql?.query) return [];
    const lines = [heading, '', '```graphql', graphql.query, '```', ''];
    if (graphql.variables && Object.keys(graphql.variables).length > 0) {
        const level = heading.match(/^#+/)?.[0] ?? '##';
        lines.push(
            `${level}# Variables`,
            '',
            '```json',
            stringifyExample(graphql.variables),
            '```',
            ''
        );
    }
    return lines;
}

export function renderRequestBody(
    scope: MarkdownTemplateScope,
    docs: ConfigDocsMeta,
    heading: string
): string[] {
    if ((docs.graphql ?? docs.request?.graphql)?.query) return [];
    const body = requestBodyOf(docs, scope);
    if (body === undefined) return [];
    const contentType = docs.request?.contentType ?? 'application/json';
    const language = contentType.includes('json') || typeof body === 'object' ? 'json' : 'text';
    return [
        heading,
        '',
        `**Content-Type:** \`${contentType}\``,
        '',
        '```' + language,
        typeof body === 'string' ? body : stringifyExample(body),
        '```',
        '',
    ];
}

export function renderResponseBodies(docs: ConfigDocsMeta = {}, headingPrefix: string): string[] {
    const lines: string[] = [];
    const rows = statusRows(docs);
    for (const [index, row] of rows.entries()) {
        const status = String(row.status ?? 200);
        const body = responseBodyOf(row, docs, index === 0);
        const headers = row.headers ?? (index === 0 ? docs.response?.headers : undefined);
        if (body === undefined && !headers) continue;
        lines.push(
            `${headingPrefix} ${status} ${row.description ?? OPENAPI_STATUS_TEXT[status] ?? ''}`.trim(),
            ''
        );
        if (headers && Object.keys(headers).length > 0) {
            lines.push(
                '| Header | Value |',
                '| ------ | ----- |',
                ...Object.entries(headers).map(([key, value]) => `| \`${key}\` | \`${value}\` |`),
                ''
            );
        }
        if (body !== undefined) {
            const contentType = row.contentType ?? docs.response?.contentType ?? 'application/json';
            const language =
                contentType.includes('json') || typeof body === 'object' ? 'json' : 'text';
            lines.push(
                '```' + language,
                typeof body === 'string' ? body : stringifyExample(body),
                '```',
                ''
            );
        }
    }
    return lines;
}
