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
import { envAliasesOf, envNameOf, isEnvVariable } from './env-file.js';
import { codeBlock } from './markdown-code.js';
import {
    anchorTag,
    codeLink,
    escapeTableCell,
    formatTypeWithLinks,
    linkTargetOf,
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

export function openApiStatusText(status: unknown): string {
    const key = String(status ?? '');
    return Object.prototype.hasOwnProperty.call(OPENAPI_STATUS_TEXT, key)
        ? OPENAPI_STATUS_TEXT[key]!
        : '';
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

function safeJsonStringify(value: unknown): string {
    try {
        return (
            JSON.stringify(
                value,
                (_key, item: unknown) => (typeof item === 'bigint' ? item.toString() : item),
                2
            ) ?? 'null'
        );
    } catch {
        try {
            return (
                JSON.stringify(
                    value,
                    (_key, item: unknown) => {
                        if (typeof item === 'bigint') return item.toString();
                        if (typeof item === 'object' && item !== null) return String(item);
                        return item;
                    },
                    2
                ) ?? 'null'
            );
        } catch {
            return String(value);
        }
    }
}

export function stringifyExample(value: unknown): string {
    return safeJsonStringify(value);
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
    if (!asRecord(raw)) return [];
    return Object.entries(raw).map(([language, code]) => ({
        language,
        label: language,
        code: String(code ?? ''),
    }));
}

export function normalizeCodeExamples(docs: ConfigDocsMeta | undefined): ConfigDocsCodeExample[] {
    return normalizeCodeExamplesInput(docs?.codeExamples ?? docs?.codeSamples);
}

export function normalizedParamsInput(
    raw: ConfigDocsParam[] | Record<string, unknown> | undefined
): ConfigDocsParam[] {
    if (Array.isArray(raw)) {
        return raw
            .filter(item => item && typeof item === 'object')
            .map(item => ({
                ...item,
                name: String(item.name ?? ''),
                in:
                    typeof item.in === 'string'
                        ? item.in
                        : item.in === undefined || item.in === null
                          ? 'query'
                          : String(item.in),
                type:
                    typeof item.type === 'string'
                        ? item.type
                        : item.type === undefined || item.type === null
                          ? 'string'
                          : String(item.type),
                ...(item.description !== undefined
                    ? { description: String(item.description) }
                    : {}),
                required: item.required === true,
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
    return list
        .filter(item => item && (typeof item === 'string' || typeof item === 'object'))
        .map(item =>
            typeof item === 'string'
                ? { type: 'bearer', scheme: 'bearer', description: item }
                : (item as ConfigDocsAuth)
        );
}

export function authLine(auth: ConfigDocsAuth): string {
    if (!auth || typeof auth !== 'object') return '';
    const type = auth.type ?? auth.scheme ?? 'bearer';
    const header =
        auth.header ??
        auth.name ??
        (String(type).toLowerCase() === 'bearer' ? 'Authorization' : undefined);
    const location = auth.in
        ? ` in ${String(auth.in)}`
        : header
          ? ` in header \`${String(header)}\``
          : '';
    const env = auth.env ? ` (env \`${String(auth.env)}\`)` : '';
    const desc = auth.description ? ` - ${sanitizeText(String(auth.description))}` : '';
    return `- **${String(auth.scheme ?? type)}**${location}${env}${desc}`;
}

function defineSafe(target: Record<string, unknown>, key: string, value: unknown): void {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') return;
    Object.defineProperty(target, key, {
        value,
        enumerable: true,
        configurable: true,
        writable: true,
    });
}

function exampleFromSchemaInternal(
    schema: Record<string, unknown> | undefined,
    defs: Record<string, unknown>,
    seen: Set<string>
): unknown {
    if (!schema) return undefined;
    const ref = schema.$ref;
    if (typeof ref === 'string') {
        const match = /^#\/(?:\$defs|definitions)\/(.+)$/.exec(ref);
        const rawName = match?.[1];
        const name = rawName?.replace(/~1/g, '/').replace(/~0/g, '~');
        if (name && !seen.has(name)) {
            const target = Object.prototype.hasOwnProperty.call(defs, name)
                ? asRecord(defs[name])
                : undefined;
            if (target) {
                return exampleFromSchemaInternal(target, defs, new Set([...seen, name]));
            }
        }
        return undefined;
    }
    if (Object.prototype.hasOwnProperty.call(schema, 'example') && schema.example !== undefined) {
        return schema.example;
    }
    if (Array.isArray(schema.examples) && schema.examples.length > 0) {
        return schema.examples[0];
    }
    if ('default' in schema) return schema.default;
    if ('const' in schema) return schema.const;
    if (Array.isArray(schema.enum) && schema.enum.length > 0) return schema.enum[0];
    if (Array.isArray(schema.anyOf) || Array.isArray(schema.oneOf)) {
        const variants = (schema.anyOf ?? schema.oneOf) as unknown[];
        let fallback: unknown;
        for (const variant of variants) {
            const record = asRecord(variant);
            if (record && record.type === 'null') {
                fallback ??= null;
                continue;
            }
            const value = exampleFromSchemaInternal(record, defs, seen);
            if (value !== undefined) return value;
        }
        return fallback;
    }
    if (Array.isArray(schema.allOf)) {
        const results = schema.allOf.map(variant =>
            exampleFromSchemaInternal(asRecord(variant), defs, seen)
        );
        const objects = results.filter(asRecord);
        if (objects.length > 0) {
            const merged: Record<string, unknown> = {};
            for (const part of objects) {
                for (const [key, value] of Object.entries(part!)) {
                    defineSafe(merged, key, value);
                }
            }
            return merged;
        }
        return results.find(value => value !== undefined);
    }
    const typeList = Array.isArray(schema.type)
        ? schema.type.filter((item): item is string => typeof item === 'string')
        : typeof schema.type === 'string'
          ? [schema.type]
          : [];
    const nonNullType = typeList.find(item => item !== 'null');
    if (!nonNullType && typeList.includes('null')) return null;
    const type = nonNullType;
    if (type === 'object' || schema.properties) {
        const properties = asRecord(schema.properties) ?? {};
        const out: Record<string, unknown> = {};
        for (const [key, child] of Object.entries(properties)) {
            const childRecord = asRecord(child);
            if (childRecord && (childRecord.secret === true || childRecord.writeOnly === true)) {
                continue;
            }
            const value = exampleFromSchemaInternal(childRecord, defs, seen);
            if (value !== undefined) defineSafe(out, key, value);
        }
        return out;
    }
    if (type === 'array') {
        if (Array.isArray(schema.prefixItems)) {
            const values = schema.prefixItems
                .map(item => exampleFromSchemaInternal(asRecord(item), defs, seen))
                .filter(value => value !== undefined);
            const rest = exampleFromSchemaInternal(asRecord(schema.items), defs, seen);
            return rest === undefined ? values : [...values, rest];
        }
        const item = exampleFromSchemaInternal(asRecord(schema.items), defs, seen);
        return item === undefined ? [] : [item];
    }
    if (type === 'integer' || type === 'number') return 0;
    if (type === 'boolean') return true;
    if (type === 'null') return null;
    if (type === 'string') return 'string';
    return undefined;
}

export function exampleFromSchema(schema: Record<string, unknown> | undefined): unknown {
    if (!schema) return undefined;
    const defs =
        asRecord(schema.$defs) ?? asRecord(schema.definitions) ?? ({} as Record<string, unknown>);
    return exampleFromSchemaInternal(schema, defs, new Set());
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
    if (Array.isArray(docs.responses)) {
        for (const response of docs.responses) {
            if (response && typeof response === 'object') rows.push(response);
        }
    } else if (docs.response && typeof docs.response === 'object') {
        rows.push(docs.response);
    }
    const statuses = docs.statusCodes;
    if (Array.isArray(statuses)) {
        for (const item of statuses) {
            if (typeof item === 'object' && item !== null) rows.push(item);
            else if (item !== null && item !== undefined) {
                rows.push({
                    status: item,
                    description: openApiStatusText(item),
                });
            }
        }
    } else if (statuses && typeof statuses === 'object') {
        for (const [status, description] of Object.entries(statuses)) {
            rows.push({ status, description });
        }
    }
    if (
        rows.length === 0 &&
        (docs.body !== undefined || docs.data !== undefined || docs.response)
    ) {
        rows.push({ status: 200, description: openApiStatusText('200') });
    }
    const seen = new Set<string>();
    return rows
        .filter(row => row && typeof row === 'object')
        .map(row => {
            const status = row.status ?? row.code ?? 200;
            return {
                ...row,
                status,
                description:
                    row.description !== undefined
                        ? String(row.description)
                        : openApiStatusText(status),
            };
        })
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
    const rawMethod = docs.request?.method ?? docs.method ?? (graphql ? 'POST' : undefined);
    const method = typeof rawMethod === 'string' && rawMethod.trim() ? rawMethod : undefined;
    const rawPath = docs.request?.path ?? docs.path;
    const path = typeof rawPath === 'string' && rawPath.trim() ? rawPath : undefined;
    const base =
        typeof docs.baseUrl === 'string' && docs.baseUrl.trim()
            ? docs.baseUrl.replace(/\/+$/, '')
            : undefined;
    const explicitCandidates = [
        docs.request?.url,
        docs.url,
        docs.endpoint,
        graphql?.endpoint,
        graphql?.url,
    ];
    const explicit = explicitCandidates.find(
        value => typeof value === 'string' && value.trim().length > 0
    ) as string | undefined;
    let url: string | undefined;
    if (explicit) url = explicit;
    else if (path) {
        if (/^[a-z][a-z0-9+.-]*:/i.test(path) || path.startsWith('//')) url = path;
        else url = `${base ?? 'https://api.example.com'}${path.startsWith('/') ? '' : '/'}${path}`;
    } else url = base;
    return {
        ...(method ? { method: method.toUpperCase() } : {}),
        ...(url ? { url } : {}),
        ...(path ? { path } : {}),
    };
}

interface ExampleHeader {
    name: string;
    curl: string;
    js: string;
}

function exampleHeadersOf(docs: ConfigDocsMeta): ExampleHeader[] {
    const headers: ExampleHeader[] = [];
    const hasHeader = (name: string): boolean =>
        headers.some(item => item.name.toLowerCase() === name.toLowerCase());
    const explicit = { ...asRecord(docs.headers), ...asRecord(docs.request?.headers) };
    for (const [name, rawValue] of Object.entries(explicit)) {
        if (!name || hasHeader(name)) continue;
        const value = String(rawValue);
        headers.push({
            name,
            curl: value
                .replace(/\\/g, '\\\\')
                .replace(/"/g, '\\"')
                .replace(/[\r\n]+/g, ' '),
            js: JSON.stringify(value),
        });
    }
    for (const auth of normalizeAuth(docs.auth)) {
        const type = String(auth.type ?? auth.scheme ?? 'bearer').toLowerCase();
        const header =
            auth.header ?? auth.name ?? (type === 'bearer' ? 'Authorization' : undefined);
        if (typeof header !== 'string' || !header || hasHeader(header)) continue;
        const env = auth.env ? String(auth.env) : type === 'bearer' ? 'API_TOKEN' : 'API_KEY';
        if (typeof auth.value === 'string' && auth.value) {
            const value = auth.value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
            headers.push({ name: header, curl: value, js: JSON.stringify(auth.value) });
            continue;
        }
        const prefix =
            type === 'bearer' || auth.scheme?.toLowerCase() === 'bearer' ? 'Bearer ' : '';
        const curl = `${prefix}$${env}`;
        const js = '`' + `${prefix}\${process.env.${env}}`.replace(/`/g, '\\`') + '`';
        headers.push({ name: header, curl, js });
    }
    return headers;
}

export function autoCodeExamples(
    docs: ConfigDocsMeta,
    scope: MarkdownTemplateScope
): ConfigDocsCodeExample[] {
    const graphql = docs.graphql;
    const authHeaders = exampleHeadersOf(docs);
    if (graphql?.query) {
        const endpoint = graphql.endpoint ?? graphql.url ?? 'https://api.example.com/graphql';
        const variables = graphql.variables ?? {};
        const payload = stringifyExample({
            query: graphql.query,
            ...(graphql.operationName ? { operationName: graphql.operationName } : {}),
            variables,
        });
        const escapedPayload = payload.replace(/'/g, `'\\''`);
        const gqlHeaders = [
            ...(authHeaders.some(item => item.name.toLowerCase() === 'content-type')
                ? []
                : [{ name: 'Content-Type', curl: 'application/json', js: '"application/json"' }]),
            ...authHeaders,
        ];
        const curlParts = [
            'curl --request POST',
            `  --url "${endpoint}"`,
            ...gqlHeaders.map(header => `  --header "${header.name}: ${header.curl}"`),
            `  --data '${escapedPayload}'`,
        ];
        const curlCode = curlParts
            .map((line, index) => (index < curlParts.length - 1 ? `${line} \\` : line))
            .join('\n');
        const jsHeaderEntries = gqlHeaders.map(header => `    "${header.name}": ${header.js},`);
        return [
            {
                language: 'bash',
                label: 'curl',
                code: curlCode,
            },
            {
                language: 'js',
                label: 'fetch',
                code: `const response = await fetch(${JSON.stringify(endpoint)}, {\n  method: "POST",\n  headers: {\n${jsHeaderEntries.join('\n')}\n  },\n  body: JSON.stringify(${payload.replace(/\n/g, '\n  ')}),\n});\nconst result = await response.json();`,
            },
        ];
    }
    const { method, url } = endpointOf(docs);
    if (!method || !url) return [];
    const headers = exampleHeadersOf(docs);
    const body = requestBodyOf(docs, scope);
    const curlParts = [
        `curl --request ${method}`,
        `  --url "${url}"`,
        ...headers.map(header => `  --header "${header.name}: ${header.curl}"`),
    ];
    if (body !== undefined) {
        const escaped = stringifyExample(body).replace(/'/g, `'\\''`);
        curlParts.push(`  --data '${escaped}'`);
    }
    const curlCode = curlParts
        .map((line, index) => (index < curlParts.length - 1 ? `${line} \\` : line))
        .join('\n');
    const jsHeaders = headers.map(header => `    "${header.name}": ${header.js},`).join('\n');
    const js = [
        `const response = await fetch(${JSON.stringify(url)}, {`,
        `  method: ${JSON.stringify(method)},`,
        ...(jsHeaders ? [`  headers: {\n${jsHeaders}\n  },`] : []),
        ...(body !== undefined ? [`  body: JSON.stringify(${stringifyExample(body)}),`] : []),
        '});',
        'const result = await response.json();',
    ].join('\n');
    return [
        { language: 'bash', label: 'curl', code: curlCode },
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
    const escaped = escapeTableCell(String(value));
    if (escaped.includes('`')) return '`` ' + escaped.replace(/``/g, '` `') + ' ``';
    return '`' + escaped + '`';
}

function exampleCell(value: unknown): string {
    if (value === undefined) return '';
    const text = typeof value === 'string' ? value : safeJsonStringify(value).replace(/\s+/g, ' ');
    return codeCell(String(text));
}

function rowNameCell(name: string, options: TableLinkOptions): { cell: string; anchorId?: string } {
    const anchorId =
        options.anchorPrefix !== undefined
            ? `${options.anchorPrefix}-${slugAnchor(name)}`
            : undefined;
    const explicitTarget =
        options.linkReferences === false || !options.links
            ? undefined
            : linkTargetOf(options.links, name);
    const rowTarget =
        options.linkReferences === false
            ? undefined
            : (explicitTarget ?? (anchorId ? `#${anchorId}` : undefined));
    const target = rowTarget;
    const label = target ? codeLink(name, target) : codeCell(name);
    return {
        cell: anchorId ? `${anchorTag(anchorId)}${label}` : label,
        ...(anchorId ? { anchorId } : {}),
    };
}

function paramDescriptionCell(description: string | undefined, options: TableLinkOptions): string {
    const sanitized = sanitizeText(String(description ?? ''));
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
            const name = rowNameCell(String(param.name ?? ''), options).cell;
            const type = formatTypeWithLinks(String(param.type ?? 'string'), links);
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
            const name = rowNameCell(String(param.name ?? ''), options).cell;
            const type = formatTypeWithLinks(String(param.type ?? 'string'), links);
            const location = escapeTableCell(String(param.in ?? 'query'));
            return `| ${name} | ${location} | ${type} | ${param.required ? 'Yes' : 'No'} | ${exampleCell(param.default)} | ${paramDescriptionCell(param.description, options)} | ${exampleCell(param.example)} |`;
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
            const aliases = isEnvVariable(def) ? envAliasesOf(def) : [];
            const env = isEnvVariable(def)
                ? `${envNameOf(def, envPrefix)}${aliases.length > 0 ? ` (aliases: ${aliases.join(', ')})` : ''}`
                : '';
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
                String(def.meta?.tsType ?? def.type ?? def.kind ?? 'unknown'),
                links
            );
            const description = paramDescriptionCell(def.description, options);
            const example = exampleCell(exampleOfDef(def));
            const defaultValue = def.secret ? undefined : def.default;
            return `| ${name} | ${type} | ${def.required ? 'Yes' : 'No'} | ${exampleCell(defaultValue)} | ${flags ? codeCell(flags) : ''} | ${description} | ${example} |`;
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
    if (!graphql || typeof graphql.query !== 'string' || !graphql.query.trim()) return [];
    const lines = [heading, '', codeBlock('graphql', graphql.query), ''];
    if (graphql.variables && Object.keys(graphql.variables).length > 0) {
        const level = heading.match(/^#+/)?.[0] ?? '##';
        lines.push(
            `${level}# Variables`,
            '',
            codeBlock('json', stringifyExample(graphql.variables)),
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
    const contentType =
        typeof docs.request?.contentType === 'string' && docs.request.contentType
            ? docs.request.contentType
            : 'application/json';
    const language = contentType.includes('json') || typeof body === 'object' ? 'json' : 'text';
    return [
        heading,
        '',
        `**Content-Type:** \`${contentType}\``,
        '',
        codeBlock(language, typeof body === 'string' ? body : stringifyExample(body)),
        '',
    ];
}

export function renderResponseBodies(docs: ConfigDocsMeta = {}, headingPrefix: string): string[] {
    const lines: string[] = [];
    const rows = statusRows(docs);
    for (const [index, row] of rows.entries()) {
        const status = String(row.status ?? 200);
        const body = responseBodyOf(row, docs, index === 0);
        const headerSource = row.headers ?? (index === 0 ? docs.response?.headers : undefined);
        const headers = asRecord(headerSource);
        const hasHeaders = headers !== undefined && Object.keys(headers).length > 0;
        const description = String(row.description ?? '').trim() || openApiStatusText(status);
        if (body === undefined && !hasHeaders) continue;
        lines.push(`${headingPrefix} ${status} ${description}`.trim(), '');
        if (headers && hasHeaders) {
            lines.push(
                '| Header | Value |',
                '| ------ | ----- |',
                ...Object.entries(headers).map(
                    ([key, value]) =>
                        `| ${codeCell(key)} | ${codeCell(typeof value === 'string' ? value : safeJsonStringify(value).replace(/\s+/g, ' '))} |`
                ),
                ''
            );
        }
        if (body !== undefined) {
            const rawContentType = row.contentType ?? docs.response?.contentType;
            const contentType =
                typeof rawContentType === 'string' && rawContentType
                    ? rawContentType
                    : 'application/json';
            const language =
                contentType.includes('json') || typeof body === 'object' ? 'json' : 'text';
            lines.push(
                codeBlock(language, typeof body === 'string' ? body : stringifyExample(body)),
                ''
            );
        }
    }
    return lines;
}
