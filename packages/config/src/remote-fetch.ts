/** Remote fetch security guards and response reading helpers. */

import { isIP } from 'node:net';

import {
    DEFAULT_REMOTE_SCHEMA_MAX_BYTES,
    DEFAULT_REMOTE_SCHEMA_MAX_REDIRECTS,
    DEFAULT_REMOTE_SCHEMA_TIMEOUT_MS,
    RemoteSchemaInputError,
    SchemaParseError,
} from './remote-types.js';
import type {
    LoadedRemoteSchemaInput,
    RemoteSchemaInput,
    RemoteSchemaInputOptions,
    SchemaFetch,
} from './remote-types.js';
function isPrivateIPv4(octets: number[]): boolean {
    if (octets.length !== 4 || octets.some(n => !Number.isInteger(n) || n < 0 || n > 255)) {
        return true;
    }
    const [a, b, c] = octets as [number, number, number, number];
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 192 && b === 0 && c === 0) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a === 198 && (b === 18 || b === 19)) return true;
    if (a === 198 && b === 51 && c === 100) return true;
    if (a === 203 && b === 0 && c === 113) return true;
    if (a >= 224) return true;
    return false;
}

function parseIPv6Groups(host: string): number[] | undefined {
    if (!host.includes(':')) return undefined;
    const halves = host.split('::');
    if (halves.length > 2) return undefined;
    const parsePart = (part: string): number[] | undefined => {
        if (!part) return [];
        const values = part.split(':');
        const out: number[] = [];
        for (const value of values) {
            if (value.includes('.')) {
                const octets = value.split('.').map(Number);
                if (
                    octets.length !== 4 ||
                    octets.some(n => !Number.isInteger(n) || n < 0 || n > 255)
                ) {
                    return undefined;
                }
                const [a = 0, b = 0, c = 0, d = 0] = octets;
                out.push((a << 8) | b, (c << 8) | d);
            } else {
                if (!/^[0-9a-fA-F]{0,4}$/.test(value)) return undefined;
                out.push(Number.parseInt(value || '0', 16));
            }
        }
        return out;
    };
    const head = parsePart(halves[0] ?? '');
    const tail = parsePart(halves[1] ?? '');
    if (!head || !tail) return undefined;
    if (halves.length === 1) return head.length === 8 ? head : undefined;
    if (head.length + tail.length > 7) return undefined;
    return [...head, ...Array(8 - head.length - tail.length).fill(0), ...tail];
}

function isPrivateHostname(hostname: string): boolean {
    const host = hostname
        .toLowerCase()
        .replace(/^\[|\]$/g, '')
        .replace(/\.+$/, '');
    if (!host) return true;
    if (
        host === 'localhost' ||
        host.endsWith('.localhost') ||
        host.endsWith('.local') ||
        host.endsWith('.internal')
    ) {
        return true;
    }
    const family = isIP(host);
    if (family === 4) return isPrivateIPv4(host.split('.').map(Number));
    if (family === 6) {
        const groups = parseIPv6Groups(host);
        if (!groups) return true;
        if (groups.every(group => group === 0)) return true;
        if (groups.slice(0, 7).every(group => group === 0) && groups[7] === 1) return true;
        const first = groups[0]!;
        if (first >= 0xfc00 && first <= 0xfdff) return true;
        if (first >= 0xfe80 && first <= 0xfebf) return true;
        if ((first & 0xff00) === 0xff00) return true;
        // IPv4-mapped (`::ffff:a.b.c.d`) and IPv4-compatible (`::a.b.c.d`).
        if (groups.slice(0, 5).every(group => group === 0) && groups[5] === 0xffff) {
            const a = groups[6]! >> 8;
            const b = groups[6]! & 0xff;
            const c = groups[7]! >> 8;
            const d = groups[7]! & 0xff;
            return isPrivateIPv4([a, b, c, d]);
        }
        if (groups.slice(0, 6).every(group => group === 0)) {
            const a = groups[6]! >> 8;
            const b = groups[6]! & 0xff;
            const c = groups[7]! >> 8;
            const d = groups[7]! & 0xff;
            return isPrivateIPv4([a, b, c, d]);
        }
        return false;
    }
    return false;
}

function hostMatchesRule(url: URL, rule: string): boolean {
    const normalized = rule.trim().toLowerCase();
    if (!normalized) return false;
    if (normalized.includes('://')) {
        try {
            const parsed = new URL(normalized);
            return parsed.hostname === url.hostname && parsed.port === url.port;
        } catch {
            return false;
        }
    }
    if (normalized.startsWith('*.')) {
        const suffix = normalized.slice(1); // ".example.com"
        return url.hostname.toLowerCase().endsWith(suffix);
    }
    const hostname = url.hostname.toLowerCase();
    return normalized === hostname || normalized === url.host.toLowerCase();
}

async function assertAllowedUrl(
    url: URL,
    options: RemoteSchemaInputOptions,
    context: { redirect: boolean; redirectCount: number }
): Promise<void> {
    const protocols = new Set<string>(options.allowedProtocols ?? ['https:']);
    if (options.allowHttp) protocols.add('http:');
    if (!protocols.has(url.protocol)) {
        throw new RemoteSchemaInputError(
            `Remote schema protocol "${url.protocol}" is not allowed; allowed protocols: ${[...protocols].join(', ')}. Pass \`allowHttp: true\` to allow HTTP.`,
            { code: 'DISALLOWED_PROTOCOL', url: url.href }
        );
    }
    if (url.username || url.password) {
        throw new RemoteSchemaInputError(
            'Remote schema URLs must not contain embedded credentials; use request headers instead.',
            { code: 'CREDENTIALS_NOT_ALLOWED', url: url.href }
        );
    }
    if (!url.hostname) {
        throw new RemoteSchemaInputError('Remote schema URL must have a hostname.', {
            code: 'INVALID_URL',
            url: url.href,
        });
    }
    const allowedHosts = options.allowedHosts;
    if (allowedHosts !== undefined) {
        const allowed =
            typeof allowedHosts === 'function'
                ? await allowedHosts(url.hostname, url)
                : allowedHosts.some(rule => hostMatchesRule(url, rule));
        if (!allowed) {
            throw new RemoteSchemaInputError(
                `Remote schema host "${url.hostname}" is not in the allowed hosts list.`,
                { code: 'HOST_NOT_ALLOWED', url: url.href }
            );
        }
    }
    if (!options.allowPrivateHosts && isPrivateHostname(url.hostname)) {
        throw new RemoteSchemaInputError(
            `Remote schema host "${url.hostname}" is private/loopback and blocked by default.`,
            { code: 'PRIVATE_HOST_BLOCKED', url: url.href }
        );
    }
    if (options.validateUrl) {
        const result = await options.validateUrl(url, context);
        if (result === false) {
            throw new RemoteSchemaInputError(`Remote schema URL was rejected by validateUrl.`, {
                code: 'URL_REJECTED',
                url: url.href,
            });
        }
    }
}

const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

function buildHeaders(custom: Record<string, string> | undefined): Record<string, string> {
    const headers: Record<string, string> = {
        accept: 'application/json, application/yaml, application/x-yaml, text/yaml, application/toml, text/plain, */*',
    };
    for (const [name, rawValue] of Object.entries(custom ?? {})) {
        const value = String(rawValue);
        if (!HEADER_NAME.test(name)) {
            throw new RemoteSchemaInputError(
                `Invalid remote schema request header name "${name}".`,
                {
                    code: 'INVALID_HEADER',
                }
            );
        }
        if (/[\r\n]/.test(value)) {
            throw new RemoteSchemaInputError(
                `Invalid remote schema request header value for "${name}" (CR/LF not allowed).`,
                { code: 'INVALID_HEADER' }
            );
        }
        headers[name.toLowerCase()] = value;
    }
    return headers;
}

function isRedirectStatus(status: number): boolean {
    return status === 301 || status === 302 || status === 303 || status === 307 || status === 308;
}

async function cancelResponseBody(response: Response): Promise<void> {
    try {
        await response.body?.cancel();
    } catch {
        // Ignore body cancellation errors.
    }
}

async function readResponseText(
    response: Response,
    maxBytes: number,
    url: string
): Promise<{ text: string; bytes: number }> {
    const rawLength = response.headers.get('content-length');
    if (rawLength !== null && /^\d+$/.test(rawLength.trim())) {
        const expected = Number(rawLength);
        if (expected > maxBytes) {
            await cancelResponseBody(response);
            throw new RemoteSchemaInputError(
                `Remote schema response is too large (${expected} bytes); maximum is ${maxBytes} bytes.`,
                { code: 'MAX_BYTES_EXCEEDED', url }
            );
        }
    }
    const body = response.body;
    if (!body) {
        const text = await response.text();
        const bytes = byteLength(text);
        if (bytes > maxBytes) {
            throw new RemoteSchemaInputError(
                `Remote schema response is too large (${bytes} bytes); maximum is ${maxBytes} bytes.`,
                { code: 'MAX_BYTES_EXCEEDED', url }
            );
        }
        return { text, bytes };
    }
    const reader = body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value) continue;
        total += value.byteLength;
        if (total > maxBytes) {
            await reader.cancel().catch(() => undefined);
            throw new RemoteSchemaInputError(
                `Remote schema response is too large (>${maxBytes} bytes); maximum is ${maxBytes} bytes.`,
                { code: 'MAX_BYTES_EXCEEDED', url }
            );
        }
        chunks.push(value);
    }
    const all = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
        all.set(chunk, offset);
        offset += chunk.byteLength;
    }
    return { text: new TextDecoder('utf-8').decode(all), bytes: total };
}

function responseHeadersRecord(headers: Headers): Record<string, string> {
    const out: Record<string, string> = {};
    headers.forEach((value, key) => {
        out[key.toLowerCase()] = value;
    });
    return out;
}

/**
 * Fetch and parse a remote schema input with format detection/fallbacks and
 * security guards. Returns the parsed schema plus load metadata.
 */

/**
 * Fetch and parse a remote schema input with format detection/fallbacks and
 * security guards. Returns the parsed schema plus load metadata.
 */
export async function loadRemoteDocumentRaw(
    source: RemoteSchemaInput,
    options: RemoteSchemaInputOptions = {}
): Promise<LoadedRemoteSchemaInput> {
    const resolved = resolveRemoteSource(source, options);
    const url = resolved.url;
    const opts = resolved.options;
    const fetchImpl =
        opts.fetch ??
        (typeof globalThis.fetch === 'function'
            ? (globalThis.fetch.bind(globalThis) as SchemaFetch)
            : undefined);
    if (!fetchImpl) {
        throw new RemoteSchemaInputError(
            'No fetch implementation is available. Provide `options.fetch` or use Node with global fetch.',
            { code: 'FETCH_UNAVAILABLE', url: url.href }
        );
    }
    const headers = buildHeaders(opts.headers);
    const maxBytes = opts.maxBytes ?? DEFAULT_REMOTE_SCHEMA_MAX_BYTES;
    const maxRedirects = opts.maxRedirects ?? DEFAULT_REMOTE_SCHEMA_MAX_REDIRECTS;
    const timeoutMs = opts.timeoutMs ?? DEFAULT_REMOTE_SCHEMA_TIMEOUT_MS;
    const followRedirects = opts.followRedirects !== false;

    const controller = new AbortController();
    let timedOut = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (timeoutMs > 0) {
        timer = setTimeout(() => {
            timedOut = true;
            controller.abort();
        }, timeoutMs);
    }
    const externalSignal = opts.signal;
    const onExternalAbort = (): void => controller.abort(externalSignal?.reason);
    if (externalSignal) {
        if (externalSignal.aborted) controller.abort(externalSignal.reason);
        else externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }

    try {
        let current = url;
        let effectiveUrl = url;
        let redirects = 0;
        let response: Response;
        for (;;) {
            await assertAllowedUrl(current, opts, {
                redirect: redirects > 0,
                redirectCount: redirects,
            });
            response = await fetchImpl(current.href, {
                method: 'GET',
                headers,
                redirect: 'manual',
                signal: controller.signal,
            });
            if (controller.signal.aborted) {
                await cancelResponseBody(response);
                throw new RemoteSchemaInputError(
                    timedOut
                        ? `Remote schema request timed out after ${timeoutMs}ms.`
                        : 'Remote schema request was aborted.',
                    {
                        code: timedOut ? 'REMOTE_TIMEOUT' : 'REMOTE_ABORTED',
                        url: current.href,
                        ...(timedOut ? {} : { cause: externalSignal?.reason }),
                    }
                );
            }
            effectiveUrl = current;
            if (response.url) {
                try {
                    const finalUrl = new URL(response.url);
                    if (finalUrl.href !== current.href) {
                        await assertAllowedUrl(finalUrl, opts, {
                            redirect: true,
                            redirectCount: redirects,
                        });
                    }
                    effectiveUrl = finalUrl;
                } catch (error) {
                    if (error instanceof RemoteSchemaInputError) throw error;
                }
            }
            if (isRedirectStatus(response.status)) {
                const location = response.headers.get('location');
                if (!followRedirects) {
                    await cancelResponseBody(response);
                    throw new RemoteSchemaInputError(
                        `Remote schema URL redirected (HTTP ${response.status}) but followRedirects is disabled.`,
                        {
                            code: 'REDIRECT_NOT_FOLLOWED',
                            url: current.href,
                            status: response.status,
                        }
                    );
                }
                if (!location) {
                    await cancelResponseBody(response);
                    throw new RemoteSchemaInputError(
                        `Remote schema redirect (HTTP ${response.status}) is missing a Location header.`,
                        { code: 'INVALID_REDIRECT', url: current.href, status: response.status }
                    );
                }
                await cancelResponseBody(response);
                if (redirects >= maxRedirects) {
                    throw new RemoteSchemaInputError(
                        `Remote schema exceeded the maximum of ${maxRedirects} redirect(s).`,
                        { code: 'TOO_MANY_REDIRECTS', url: current.href, status: response.status }
                    );
                }
                let next: URL;
                try {
                    next = new URL(location, current);
                } catch (error) {
                    throw new RemoteSchemaInputError(
                        `Remote schema redirect Location "${location}" is invalid.`,
                        {
                            code: 'INVALID_REDIRECT',
                            url: current.href,
                            status: response.status,
                            cause: error,
                        }
                    );
                }
                redirects += 1;
                current = next;
                continue;
            }
            break;
        }

        if (!response.ok) {
            await cancelResponseBody(response);
            throw new RemoteSchemaInputError(
                `Remote schema request failed with HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ''}.`,
                { code: 'HTTP_ERROR', url: effectiveUrl.href, status: response.status }
            );
        }

        const contentType = response.headers.get('content-type') ?? undefined;
        const { text, bytes } = await readResponseText(response, maxBytes, effectiveUrl.href);
        const parsed = parseSchemaTextResult(text, {
            ...opts,
            url: effectiveUrl.href,
            contentType,
            maxBytes,
        });
        return {
            schema: parsed.schema,
            url: url.href,
            finalUrl: effectiveUrl.href,
            status: response.status,
            ...(contentType ? { contentType } : {}),
            format: parsed.format,
            bytes,
            redirects,
            headers: responseHeadersRecord(response.headers),
        };
    } catch (error) {
        if (error instanceof RemoteSchemaInputError || error instanceof SchemaParseError) {
            throw error;
        }
        if (controller.signal.aborted) {
            if (timedOut) {
                throw new RemoteSchemaInputError(
                    `Remote schema request timed out after ${timeoutMs}ms.`,
                    { code: 'REMOTE_TIMEOUT', url: url.href, cause: error }
                );
            }
            throw new RemoteSchemaInputError('Remote schema request was aborted.', {
                code: 'REMOTE_ABORTED',
                url: url.href,
                cause: error,
            });
        }
        throw new RemoteSchemaInputError(
            `Failed to fetch remote schema from ${url.href}: ${error instanceof Error ? error.message : String(error)}`,
            { code: 'FETCH_FAILED', url: url.href, cause: error }
        );
    } finally {
        if (timer !== undefined) clearTimeout(timer);
        externalSignal?.removeEventListener('abort', onExternalAbort);
    }
}

/** Fetch and parse a remote schema input, returning only the parsed schema value. */

import { byteLength, parseSchemaTextResult } from './remote-parse.js';
import { resolveRemoteSource } from './remote-types.js';
