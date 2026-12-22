/** Built-in CLI/TUI config markdown template (`cli-docs`). */

import { sanitizeText, titleCase } from '@deltabox/toolchain/shared/utils';

import type {
    ConfigDef,
    ConfigDocsCliArgument,
    ConfigDocsCliCommand,
    ConfigDocsCliExample,
    ConfigDocsCliMeta,
    ConfigDocsCliOption,
    ConfigDocsCodeExample,
    ConfigDocsMeta,
    ConfigDocsTuiMeta,
    MarkdownTemplateContext,
    MarkdownTemplateScope,
} from '../types/index.js';
import { envNameOf, isEnvVariable } from './env-file.js';
import { codeBlock } from './markdown-code.js';
import {
    anchorTag,
    codeLink,
    escapeTableCell,
    formatTypeWithLinks,
    linkifyCodeTokens,
    slugAnchor,
} from './markdown-links.js';
import { cliFlagOfDef, cliOptionOfDef, filterValidLinks } from './markdown-meta.js';
import { renderMarkdownPages } from './markdown-templates.js';

interface CliExample {
    title?: string;
    description?: string;
    language: string;
    code: string;
}

function codeCell(value: string): string {
    return '`' + escapeTableCell(value) + '`';
}

function defaultCell(value: unknown): string {
    if (value === undefined) return '';
    const text = typeof value === 'string' ? value : JSON.stringify(value);
    return codeCell(String(text));
}

function normalizeCliExamples(
    raw:
        | readonly (ConfigDocsCliExample | string)[]
        | Record<string, string>
        | ConfigDocsCodeExample[]
        | undefined
): CliExample[] {
    if (!raw) return [];
    if (Array.isArray(raw)) {
        return raw.map(item => {
            if (typeof item === 'string') return { language: 'bash', code: item };
            const record = item as unknown as Record<string, unknown>;
            return {
                ...(typeof record.title === 'string' ? { title: record.title } : {}),
                ...(typeof record.description === 'string'
                    ? { description: record.description }
                    : {}),
                language: String(record.language ?? record.lang ?? 'bash'),
                code: String(record.code ?? ''),
            };
        });
    }
    return Object.entries(raw).map(([name, value]) => {
        if (typeof value === 'string') {
            return { title: titleCase(name), language: 'bash', code: value };
        }
        const record = value as unknown as Record<string, unknown>;
        return {
            title: typeof record.title === 'string' ? record.title : titleCase(name),
            ...(typeof record.description === 'string' ? { description: record.description } : {}),
            language: String(record.language ?? 'bash'),
            code: String(record.code ?? ''),
        };
    });
}

function cliLinkMap(docs: ConfigDocsMeta, linkReferences = true): Record<string, string> {
    if (!linkReferences) return {};
    const links: Record<string, string> = {
        ...(docs.links && typeof docs.links === 'object' ? docs.links : {}),
    };
    const cli: ConfigDocsCliMeta = docs.cli && typeof docs.cli === 'object' ? docs.cli : {};
    for (const command of cli.commands ?? []) {
        if (typeof command?.name === 'string' && command.name) {
            links[command.name] ??= `#command-${slugAnchor(command.name)}`;
        }
    }
    return links;
}

function renderCliExamples(
    examples: CliExample[],
    headingPrefix: string,
    links: Record<string, string>
): string[] {
    const lines: string[] = [];
    for (const example of examples) {
        if (example.title) lines.push(`${headingPrefix} ${example.title}`, '');
        if (example.description) {
            lines.push(linkifyCodeTokens(sanitizeText(example.description), links), '');
        }
        lines.push(codeBlock(example.language, example.code), '');
    }
    return lines;
}

function commandFlagLabel(option: ConfigDocsCliOption): string {
    const rawFlag = option.flag ?? option.name ?? '';
    const flag = rawFlag.startsWith('-') ? rawFlag : `--${rawFlag}`;
    const short = option.short
        ? option.short.startsWith('-')
            ? option.short
            : `-${option.short}`
        : undefined;
    return short && !flag.startsWith(short) ? `${short}, ${flag}` : flag;
}

function cliOptionDescription(option: ConfigDocsCliOption, links: Record<string, string>): string {
    const description = sanitizeText(option.description ?? '');
    const text = linkifyCodeTokens(description, links);
    if (option.choices && option.choices.length > 0) {
        const choices = option.choices.map(choice => codeCell(String(choice))).join(', ');
        return escapeTableCell(`${text}${text ? ' ' : ''}(choices: ${choices})`);
    }
    return escapeTableCell(text);
}

function explicitOptionsTable(
    options: readonly ConfigDocsCliOption[],
    links: Record<string, string>
): string[] {
    const visible = options.filter(option => !option.hidden);
    if (visible.length === 0) return [];
    return [
        '| Flag | Type | Required | Default | Description | Example |',
        '| ---- | ---- | -------- | ------- | ----------- | ------- |',
        ...visible.map(option => {
            const label = commandFlagLabel(option);
            return `| ${codeCell(label)} | ${formatTypeWithLinks(option.type ?? 'string', links)} | ${option.required ? 'Yes' : 'No'} | ${defaultCell(option.default)} | ${cliOptionDescription(option, links)} | ${defaultCell(option.example)} |`;
        }),
    ];
}

function argumentsTable(
    args: readonly ConfigDocsCliArgument[],
    links: Record<string, string>
): string[] {
    if (args.length === 0) return [];
    return [
        '| Argument | Type | Required | Default | Description | Example |',
        '| -------- | ---- | -------- | ------- | ----------- | ------- |',
        ...args.map(arg => {
            const description = escapeTableCell(sanitizeText(arg.description ?? ''));
            return `| ${codeCell(arg.name)} | ${formatTypeWithLinks(arg.type ?? 'string', links)} | ${arg.required ? 'Yes' : 'No'} | ${defaultCell(arg.default)} | ${description} | ${defaultCell(arg.example)} |`;
        }),
    ];
}

function renderCommand(
    command: ConfigDocsCliCommand,
    bin: string,
    links: Record<string, string>
): string[] {
    const anchorId = `command-${slugAnchor(command.name)}`;
    const lines: string[] = [anchorTag(anchorId), ''];
    lines.push(`### \`${bin} ${command.name}\``, '');
    if (command.description) {
        lines.push(linkifyCodeTokens(sanitizeText(command.description), links), '');
    }
    if (command.usage) {
        lines.push('**Usage:**', '', codeBlock('bash', command.usage), '');
    }
    if (command.aliases && command.aliases.length > 0) {
        lines.push(`**Aliases:** ${command.aliases.map(alias => codeCell(alias)).join(', ')}`, '');
    }
    if (command.args && command.args.length > 0) {
        lines.push('#### Arguments', '', ...argumentsTable(command.args, links), '');
    }
    if (command.options && command.options.length > 0) {
        lines.push('#### Options', '', ...explicitOptionsTable(command.options, links), '');
    }
    const examples = normalizeCliExamples(command.examples);
    if (examples.length > 0) {
        lines.push('#### Examples', '');
        lines.push(...renderCliExamples(examples, '#####', links));
    }
    return lines;
}

function configOptionsTable(
    defs: ConfigDef[],
    links: Record<string, string>,
    envPrefix: string,
    configDocsUrl: string | undefined,
    linkReferences: boolean
): string[] {
    const base = configDocsUrl?.replace(/#.*$/, '').replace(/\/+$/, '');
    const rows: string[] = [];
    for (const def of defs) {
        if (!isEnvVariable(def)) continue;
        const option = cliOptionOfDef(def);
        if (!option) continue;
        const flag = option.flag ?? `--${def.path}`;
        const short = option.short;
        const label = short && !flag.startsWith(short) ? `${short}, ${flag}` : flag;
        const anchorId = `cli-flag-${slugAnchor(def.path)}`;
        const target = base ? `${base}#option-${slugAnchor(def.path)}` : `#${anchorId}`;
        const flagCell = linkReferences
            ? `${anchorTag(anchorId)}${codeLink(label, target)}`
            : `${anchorTag(anchorId)}${codeCell(label)}`;
        const env = envNameOf(def, envPrefix);
        const description = cliOptionDescription(option, links);
        const example = defaultCell(option.example);
        rows.push(
            `| ${flagCell} | ${formatTypeWithLinks(option.type ?? 'string', links)} | ${env ? codeCell(env) : ''} | ${defaultCell(option.default)} | ${option.required ? 'Yes' : 'No'} | ${description} | ${example} |`
        );
    }
    if (rows.length === 0) return [];
    return [
        '| Flag | Type | Env | Default | Required | Description | Example |',
        '| ---- | ---- | --- | ------- | -------- | ----------- | ------- |',
        ...rows,
    ];
}

function renderTui(tui: ConfigDocsTuiMeta, links: Record<string, string>): string[] {
    const lines: string[] = ['<a id="tui"></a>', ''];
    lines.push('## TUI', '');
    if (tui.description) lines.push(linkifyCodeTokens(sanitizeText(tui.description), links), '');
    if (tui.launch ?? tui.command) {
        lines.push(`**Launch:** ${codeCell(tui.launch ?? tui.command ?? '')}`, '');
    }
    if (tui.features && tui.features.length > 0) {
        lines.push('### Features', '');
        for (const feature of tui.features) {
            lines.push(`- ${linkifyCodeTokens(sanitizeText(feature), links)}`);
        }
        lines.push('');
    }
    if (tui.views && tui.views.length > 0) {
        lines.push(
            '### Views',
            '',
            '| View | Keys | Description |',
            '| ---- | ---- | ----------- |',
            ...tui.views.map(
                view =>
                    `| **${escapeTableCell(view.name)}** | ${(view.keys ?? []).map(key => codeCell(key)).join(', ')} | ${escapeTableCell(linkifyCodeTokens(sanitizeText(view.description ?? ''), links))} |`
            ),
            ''
        );
    }
    if (tui.keys && tui.keys.length > 0) {
        lines.push(
            '### Keybindings',
            '',
            '| Key | Action | Context | Description |',
            '| --- | ------ | ------- | ----------- |',
            ...tui.keys.map(
                binding =>
                    `| ${codeCell(binding.key)} | ${escapeTableCell(linkifyCodeTokens(sanitizeText(binding.action), links))} | ${escapeTableCell(binding.context ?? '')} | ${escapeTableCell(linkifyCodeTokens(sanitizeText(binding.description ?? ''), links))} |`
            ),
            ''
        );
    }
    const examples = normalizeCliExamples(tui.examples);
    if (examples.length > 0) {
        lines.push('### TUI Examples', '');
        lines.push(...renderCliExamples(examples, '####', links));
    }
    return lines;
}

function renderCliScope(
    scope: MarkdownTemplateScope,
    docs: ConfigDocsMeta,
    options: MarkdownTemplateContext['options']
): string {
    const cli: ConfigDocsCliMeta = docs.cli && typeof docs.cli === 'object' ? docs.cli : {};
    const linkReferences = options.linkReferences !== false;
    const commands = Array.isArray(cli.commands) ? cli.commands : [];
    const anchors = new Set<string>();
    for (const command of commands) {
        if (typeof command?.name === 'string' && command.name) {
            anchors.add(`command-${slugAnchor(command.name)}`);
        }
    }
    if (cli.tui) anchors.add('tui');
    for (const def of scope.definitions ?? []) {
        if (isEnvVariable(def) && cliFlagOfDef(def)) {
            anchors.add(`cli-flag-${slugAnchor(def.path)}`);
        }
    }
    const links = filterValidLinks(cliLinkMap(docs, linkReferences), anchors);
    const bin = cli.bin ?? cli.command ?? 'dbx';
    const lines: string[] = [];

    const summary = docs.summary ?? docs.description ?? scope.meta?.description;
    if (summary) lines.push(linkifyCodeTokens(sanitizeText(summary), links), '');
    if (cli.description) {
        lines.push(linkifyCodeTokens(sanitizeText(cli.description), links), '');
    }

    const install = Array.isArray(cli.install) ? cli.install : cli.install ? [cli.install] : [];
    const metaRows: Array<[string, string]> = [];
    metaRows.push(['Binary', codeCell(bin)]);
    if (cli.version) metaRows.push(['Version', codeCell(cli.version)]);
    metaRows.push(['Usage', codeCell(cli.usage ?? `${bin} <command> [options]`)]);
    if (install.length > 0) metaRows.push(['Install', install.map(codeCell).join(' ')]);
    if (cli.tui) {
        metaRows.push(['TUI', codeCell(cli.tui.launch ?? cli.tui.command ?? `${bin} tui`)]);
    }
    lines.push(
        '| CLI | Value |',
        '| --- | ----- |',
        ...metaRows.map(([key, value]) => `| **${key}** | ${value} |`),
        ''
    );

    const explicitExamples = normalizeCliExamples(cli.examples);
    if (explicitExamples.length > 0) {
        lines.push('## Usage Examples', '');
        lines.push(...renderCliExamples(explicitExamples, '###', links));
    } else {
        lines.push('## Quick Start', '', codeBlock('bash', `${bin} --help`), '');
    }

    if (commands.length > 0) {
        lines.push('## Commands', '');
        for (const command of commands) {
            lines.push(...renderCommand(command, bin, links));
        }
    }

    if (cli.tui) {
        lines.push(...renderTui(cli.tui, links));
    }

    if (Array.isArray(cli.options) && cli.options.length > 0) {
        lines.push('## Global Options', '', ...explicitOptionsTable(cli.options, links), '');
    }

    const envPrefix = options.envPrefix ?? 'APP_';
    const autoOptions = configOptionsTable(
        scope.definitions,
        links,
        envPrefix,
        docs.configDocsUrl,
        linkReferences
    );
    if (autoOptions.length > 0) {
        lines.push('## Configuration Options', '', ...autoOptions, '');
    }

    if (docs.examples && typeof docs.examples === 'object' && !Array.isArray(docs.examples)) {
        const entries = Object.entries(docs.examples).filter(
            ([key]) => !['request', 'response'].includes(key)
        );
        if (entries.length > 0) {
            lines.push('## Examples', '');
            for (const [name, value] of entries) {
                lines.push(
                    `### ${titleCase(name)}`,
                    '',
                    codeBlock(
                        typeof value === 'string' ? 'text' : 'json',
                        typeof value === 'string' ? value : JSON.stringify(value, null, 2)
                    ),
                    ''
                );
            }
        }
    }

    return lines.join('\n').trim();
}

/** Built-in `cli-docs` markdown template (CLI commands, full examples and TUI). */
export function renderCliDocs(context: MarkdownTemplateContext): string {
    return renderMarkdownPages(context, renderCliScope);
}
