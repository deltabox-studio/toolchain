/**
 * Shared config-meta inference and link validation for the markdown templates.
 *
 * Templates read the general config metadata (`description`, `example`,
 * CLI/env flags, field definitions) by default; the template-specific `docs`
 * metadata is optional and only fine-tunes the generated output.
 */

import { titleCase } from '@deltabox/toolchain/shared/utils';

import { renderTsType } from '../schema.js';
import type {
    ConfigDef,
    ConfigDocsCliCommand,
    ConfigDocsCliOption,
    ConfigDocsMeta,
    ConfigCliOptionMeta,
    ConfigMeta,
    MarkdownTemplateScope,
} from '../types/index.js';
import { isCliDisabled } from '../visibility.js';
import { configFlagOf } from './cli.js';

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): string | undefined {
    return typeof value === 'string' && value.trim() ? value : undefined;
}

/** Read the `docs` metadata only when the config meta and docs object exist. */
export function docsMetaOfScope(scope: MarkdownTemplateScope): ConfigDocsMeta {
    const meta = isRecord(scope.meta) ? (scope.meta as ConfigMeta) : undefined;
    const docs = meta && isRecord(meta.docs) ? (meta.docs as ConfigDocsMeta) : undefined;
    return docs ? { ...docs } : {};
}

function scopeDescription(scope: MarkdownTemplateScope): string | undefined {
    const meta = isRecord(scope.meta) ? (scope.meta as ConfigMeta) : undefined;
    return (
        nonEmptyString(meta?.description) ??
        (isRecord(scope.jsonSchema) ? nonEmptyString(scope.jsonSchema.description) : undefined)
    );
}

function exampleValueOfDef(def: ConfigDef): unknown {
    if (!isRecord(def.meta)) return undefined;
    if (def.meta.secret === true) return undefined;
    const example = def.meta.example;
    if (example === undefined) return undefined;
    if (Array.isArray(example) && def.type !== 'array') return example[0];
    return example;
}

const BLOCKED_PATH_SEGMENTS = new Set(['__proto__', 'constructor', 'prototype']);

function setNested(target: Record<string, unknown>, path: string, value: unknown): void {
    const parts = path.split('.').filter(Boolean);
    if (parts.length === 0 || parts.some(part => BLOCKED_PATH_SEGMENTS.has(part))) return;
    let node = target;
    for (const part of parts.slice(0, -1)) {
        const current = Object.prototype.hasOwnProperty.call(node, part) ? node[part] : undefined;
        if (!isRecord(current)) {
            Object.defineProperty(node, part, {
                value: {},
                enumerable: true,
                configurable: true,
                writable: true,
            });
        }
        node = node[part] as Record<string, unknown>;
    }
    Object.defineProperty(node, parts[parts.length - 1]!, {
        value,
        enumerable: true,
        configurable: true,
        writable: true,
    });
}

/** Build an example config value from general config meta `example` fields. */
export function inferredExamples(
    scope: MarkdownTemplateScope
): Record<string, unknown> | undefined {
    const meta = isRecord(scope.meta) ? (scope.meta as ConfigMeta) : undefined;
    if (meta && meta.example !== undefined) {
        const value = meta.example;
        if (isRecord(value)) return { configuration: value };
        return { example: value };
    }
    const example: Record<string, unknown> = {};
    for (const def of scope.definitions ?? []) {
        const value = exampleValueOfDef(def);
        if (value !== undefined) setNested(example, def.path, value);
    }
    return Object.keys(example).length > 0 ? { configuration: example } : undefined;
}

/** The example value for one config definition from its general meta. */
export function exampleOfDef(def: ConfigDef): unknown {
    return exampleValueOfDef(def);
}

function cliOptionMetaOf(meta: unknown): ConfigCliOptionMeta | undefined {
    if (!isRecord(meta)) return undefined;
    const cli = meta.cli;
    return isRecord(cli) ? (cli as ConfigCliOptionMeta) : undefined;
}

/**
 * Whether a config definition can be documented as a CLI option: it opts into
 * the CLI (`cli`, `cliFlag` or `cliFlagShort`, which gives it a `cliFlag`) and
 * is not hidden by `secret: { cli: true }` / `public: { cli: false }`.
 */
export function isCliOptionCandidate(def: ConfigDef): boolean {
    return typeof def.cliFlag === 'string' && def.hidden?.cli !== true;
}

/** The effective CLI flag of a config definition, including `meta.cli.flag`. */
export function cliFlagOfDef(def: ConfigDef): string | undefined {
    if (def.meta === undefined) return def.cliFlag ?? configFlagOf(def.path);
    if (!isRecord(def.meta)) return undefined;
    const meta = def.meta as ConfigMeta;
    if (isCliDisabled(meta)) return undefined;
    const cli = cliOptionMetaOf(meta);
    if (cli?.hidden === true) return undefined;
    if (nonEmptyString(cli?.flag)) return cli!.flag;
    if (nonEmptyString(meta.cliFlag)) return meta.cliFlag;
    return def.cliFlag ?? configFlagOf(def.path);
}

/** The effective shorthand flag of a config definition. */
export function cliShortOfDef(def: ConfigDef): string | undefined {
    if (!isRecord(def.meta)) return undefined;
    const meta = def.meta as ConfigMeta;
    if (isCliDisabled(meta)) return undefined;
    const cli = cliOptionMetaOf(meta);
    const short = nonEmptyString(cli?.short) ?? nonEmptyString(meta.cliFlagShort);
    if (!short) return undefined;
    return short.startsWith('-') ? short : `-${short}`;
}

function cliTypeOfDef(def: ConfigDef): string | undefined {
    if (!isRecord(def.meta)) return def.type ?? def.kind;
    const meta = def.meta as ConfigMeta;
    const cli = cliOptionMetaOf(meta);
    if (nonEmptyString(cli?.type)) return cli!.type;
    if (nonEmptyString(meta.tsType)) return meta.tsType;
    return def.type ?? def.kind;
}

function cliDescriptionOfDef(def: ConfigDef): string | undefined {
    if (!isRecord(def.meta)) return def.description;
    const cli = cliOptionMetaOf(def.meta);
    return nonEmptyString(cli?.description) ?? def.description;
}

function cliDefaultOfDef(def: ConfigDef): unknown {
    if (!isRecord(def.meta)) return def.default;
    const cli = cliOptionMetaOf(def.meta);
    return cli?.default !== undefined ? cli.default : def.default;
}

function cliRequiredOfDef(def: ConfigDef): boolean {
    if (!isRecord(def.meta)) return def.required === true;
    const cli = cliOptionMetaOf(def.meta);
    if (typeof cli?.required === 'boolean') return cli.required;
    return def.required === true;
}

function cliChoicesOfDef(def: ConfigDef): readonly string[] | undefined {
    if (!isRecord(def.meta)) return undefined;
    const cli = cliOptionMetaOf(def.meta);
    return Array.isArray(cli?.choices) ? cli!.choices : undefined;
}

/** Convert a config definition into a `cli-docs` option row from general meta. */
export function cliOptionOfDef(def: ConfigDef): ConfigDocsCliOption | undefined {
    const flag = cliFlagOfDef(def);
    if (!flag) return undefined;
    const choices = cliChoicesOfDef(def);
    const defaultValue = def.secret ? undefined : cliDefaultOfDef(def);
    return {
        flag,
        ...(cliShortOfDef(def) ? { short: cliShortOfDef(def) } : {}),
        ...(cliTypeOfDef(def) ? { type: cliTypeOfDef(def) } : {}),
        required: cliRequiredOfDef(def),
        ...(defaultValue !== undefined ? { default: defaultValue } : {}),
        ...(cliDescriptionOfDef(def) ? { description: cliDescriptionOfDef(def) } : {}),
        ...(exampleOfDef(def) !== undefined ? { example: exampleOfDef(def) } : {}),
        ...(choices && choices.length > 0 ? { choices } : {}),
    };
}

function commandArgsOfScope(scope: MarkdownTemplateScope): ConfigDocsCliCommand['args'] {
    const meta = isRecord(scope.meta) ? (scope.meta as ConfigMeta) : undefined;
    if (!meta || meta.cliCommand === false || !isRecord(meta.cliCommand)) return undefined;
    const raw = meta.cliCommand.args;
    if (!Array.isArray(raw)) return undefined;
    const args = raw
        .filter(isRecord)
        .map(arg => ({
            name: String(arg.name ?? ''),
            ...(nonEmptyString(arg.description) ? { description: String(arg.description) } : {}),
            ...(typeof arg.required === 'boolean' ? { required: arg.required } : {}),
        }))
        .filter(arg => arg.name.length > 0);
    return args.length > 0 ? args : undefined;
}

/** Infer the CLI command and options for a scope from general config meta. */
export function inferredCliCommands(
    scope: MarkdownTemplateScope,
    cli: Record<string, unknown>
): ConfigDocsCliCommand[] {
    const meta = isRecord(scope.meta) ? (scope.meta as ConfigMeta) : undefined;
    if (meta?.cli === false || meta?.cliCommand === false) return [];
    const commandMeta =
        meta && isRecord(meta.cliCommand)
            ? (meta.cliCommand as Record<string, unknown>)
            : undefined;
    if (commandMeta?.hidden === true) return [];
    const bin = nonEmptyString(cli.bin) ?? nonEmptyString(cli.command) ?? 'dbx';
    const name = nonEmptyString(commandMeta?.name) ?? scope.name;
    const args = commandArgsOfScope(scope);
    const options = (scope.definitions ?? [])
        .filter(isCliOptionCandidate)
        .map(cliOptionOfDef)
        .filter((option): option is ConfigDocsCliOption => option !== undefined);
    if (!commandMeta && options.length === 0) return [];
    const aliases = Array.isArray(commandMeta?.aliases)
        ? commandMeta.aliases.filter((alias): alias is string => typeof alias === 'string')
        : undefined;
    const description =
        nonEmptyString(commandMeta?.description) ??
        scopeDescription(scope) ??
        `Configure and run \`${name}\`.`;
    return [
        {
            name,
            description,
            usage: `${bin} ${name}${args ? ` <args>` : ''} [options]`,
            ...(aliases && aliases.length > 0 ? { aliases } : {}),
            ...(args ? { args } : {}),
            options,
        },
    ];
}

/**
 * Resolve the built-in template metadata for one scope: the template-specific
 * `docs` metadata when present, with general config meta providing defaults
 * and inferred CLI commands.
 */
export function resolveDocsMeta(scope: MarkdownTemplateScope, template: string): ConfigDocsMeta {
    const meta = isRecord(scope.meta) ? (scope.meta as ConfigMeta) : undefined;
    const raw = meta && isRecord(meta.docs) ? (meta.docs as ConfigDocsMeta) : undefined;
    const docs: ConfigDocsMeta = raw ? { ...raw } : {};
    const description = nonEmptyString(docs.description) ?? scopeDescription(scope);
    if (description !== undefined) {
        if (!nonEmptyString(docs.description)) docs.description = description;
        if (!nonEmptyString(docs.summary)) docs.summary = description;
    }
    if (!nonEmptyString(docs.title)) {
        docs.title =
            nonEmptyString(meta?.typeName) ??
            nonEmptyString(meta?.id) ??
            `${titleCase(scope.name)} Documentation`;
    }
    if (!isRecord(docs.examples) || Object.keys(docs.examples).length === 0) {
        const inferred = inferredExamples(scope);
        if (inferred)
            docs.examples = { ...(isRecord(docs.examples) ? docs.examples : {}), ...inferred };
    }
    if (template === 'cli-docs') {
        const cliRaw = isRecord(docs.cli) ? (docs.cli as Record<string, unknown>) : undefined;
        const cli: Record<string, unknown> = cliRaw ? { ...cliRaw } : {};
        if (cli.commands === undefined) {
            const commands = inferredCliCommands(scope, cli);
            if (commands.length > 0) cli.commands = commands;
        }
        if (Object.keys(cli).length > 0) docs.cli = cli as ConfigDocsMeta['cli'];
    }
    return docs;
}

/**
 * Infer TypeScript type aliases for named `$defs` referenced by the config
 * field types (general config meta), so `code-docs` can document and link them.
 */
export function inferredTypeDocs(scope: MarkdownTemplateScope): Record<string, string> {
    const json = isRecord(scope.jsonSchema) ? scope.jsonSchema : undefined;
    const defs = json && isRecord(json.$defs) ? (json.$defs as Record<string, unknown>) : undefined;
    if (!defs) return {};
    const defNames = new Set(Object.keys(defs));
    const referenced = new Set<string>();
    for (const def of scope.definitions ?? []) {
        const label = isRecord(def.meta) ? def.meta.tsType : undefined;
        if (typeof label !== 'string' || !label) continue;
        for (const match of label.matchAll(/[A-Za-z_$][A-Za-z0-9_$]*/g)) {
            if (defNames.has(match[0])) referenced.add(match[0]);
        }
    }
    const entries: Array<[string, string]> = [];
    for (const name of referenced) {
        const node = isRecord(defs[name]) ? (defs[name] as Record<string, unknown>) : undefined;
        if (!node) continue;
        try {
            const body = renderTsType(node as never, defs as never);
            if (body && body !== 'unknown') entries.push([name, `type ${name} = ${body};`]);
        } catch {
            // Skip definitions that cannot be rendered.
        }
    }
    return Object.fromEntries(entries);
}

/**
 * Remove internal anchor links whose target is not rendered on the page.
 * External relative/absolute URLs are kept untouched because they may point
 * at other generated pages.
 */
export function filterValidLinks(
    links: Record<string, string> | undefined,
    anchors: ReadonlySet<string>
): Record<string, string> {
    const entries: Array<[string, string]> = [];
    if (!links) return Object.fromEntries(entries);
    for (const [token, target] of Object.entries(links)) {
        if (typeof target !== 'string' || !target) continue;
        if (target.startsWith('#') && !anchors.has(target.slice(1))) continue;
        entries.push([token, target]);
    }
    return Object.fromEntries(entries);
}
