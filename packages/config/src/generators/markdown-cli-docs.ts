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
import { envAliasesOf, envAliasesSuffix, envNameOf, isEnvVariable } from './env-file.js';
import { codeBlock } from './markdown-code.js';
import {
    anchorTag,
    codeLink,
    copyLinks,
    escapeTableCell,
    formatTypeWithLinks,
    linkifyCodeTokens,
    slugAnchor,
} from './markdown-links.js';
import { cliOptionOfDef, filterValidLinks, isCliOptionCandidate } from './markdown-meta.js';
import { stringifyExample } from './markdown-template-data.js';
import { renderMarkdownPages } from './markdown-templates.js';

interface CliExample {
    title?: string;
    description?: string;
    language: string;
    code: string;
}

function codeCell(value: string): string {
    return '`' + escapeTableCell(String(value).replace(/`/g, "'")) + '`';
}

function defaultCell(value: unknown): string {
    if (value === undefined) return '';
    let text: string;
    if (typeof value === 'string') text = value;
    else {
        try {
            text =
                JSON.stringify(value, (_key, item: unknown) =>
                    typeof item === 'bigint' ? item.toString() : item
                ) ?? 'null';
        } catch {
            text = String(value);
        }
    }
    return codeCell(text);
}

function isRecordValue(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeCliExamples(
    raw:
        | readonly (ConfigDocsCliExample | string)[]
        | Record<string, unknown>
        | ConfigDocsCodeExample[]
        | undefined
): CliExample[] {
    if (!raw) return [];
    if (Array.isArray(raw)) {
        return raw.flatMap(item => {
            if (typeof item === 'string') return [{ language: 'bash', code: item }];
            if (!isRecordValue(item)) return [];
            return [
                {
                    ...(typeof item.title === 'string' ? { title: item.title } : {}),
                    ...(typeof item.description === 'string'
                        ? { description: item.description }
                        : {}),
                    language: String(item.language ?? item.lang ?? 'bash'),
                    code: String(item.code ?? ''),
                },
            ];
        });
    }
    if (!isRecordValue(raw)) return [];
    return Object.entries(raw).flatMap(([name, value]) => {
        if (typeof value === 'string') {
            return [{ title: titleCase(name), language: 'bash', code: value }];
        }
        if (!isRecordValue(value)) return [];
        return [
            {
                title: typeof value.title === 'string' ? value.title : titleCase(name),
                ...(typeof value.description === 'string'
                    ? { description: value.description }
                    : {}),
                language: String(value.language ?? 'bash'),
                code: String(value.code ?? ''),
            },
        ];
    });
}

function cliLinkMap(docs: ConfigDocsMeta, linkReferences = true): Record<string, string> {
    if (!linkReferences) return {};
    const links = copyLinks(
        docs.links && typeof docs.links === 'object' && !Array.isArray(docs.links)
            ? docs.links
            : undefined
    );
    const cli: ConfigDocsCliMeta =
        docs.cli && typeof docs.cli === 'object' && !Array.isArray(docs.cli) ? docs.cli : {};
    if (!Array.isArray(cli.commands)) return links;
    for (const command of cli.commands) {
        if (typeof command?.name === 'string' && command.name) {
            if (!Object.prototype.hasOwnProperty.call(links, command.name)) {
                links[command.name] = `#command-${slugAnchor(command.name)}`;
            }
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
        if (example.title) lines.push(`${headingPrefix} ${sanitizeText(example.title)}`, '');
        if (example.description) {
            lines.push(linkifyCodeTokens(sanitizeText(example.description), links), '');
        }
        lines.push(codeBlock(example.language, String(example.code ?? '')), '');
    }
    return lines;
}

function commandFlagLabel(option: ConfigDocsCliOption): string {
    const rawFlag = String(option.flag ?? option.name ?? '');
    const flag = rawFlag.startsWith('-') ? rawFlag : `--${rawFlag}`;
    const rawShort = option.short ? String(option.short) : undefined;
    const short = rawShort ? (rawShort.startsWith('-') ? rawShort : `-${rawShort}`) : undefined;
    return short && !flag.startsWith(short) ? `${short}, ${flag}` : flag;
}

function cliOptionDescription(option: ConfigDocsCliOption, links: Record<string, string>): string {
    const description = sanitizeText(String(option.description ?? ''));
    const text = linkifyCodeTokens(description, links);
    const choices = Array.isArray(option.choices) ? option.choices : [];
    if (choices.length > 0) {
        const labels = choices
            .map(choice => '`' + String(choice).replace(/`/g, "'").replace(/\r?\n/g, ' ') + '`')
            .join(', ');
        return escapeTableCell(`${text}${text ? ' ' : ''}(choices: ${labels})`);
    }
    return escapeTableCell(text);
}

function explicitOptionsTable(
    options: readonly ConfigDocsCliOption[],
    links: Record<string, string>
): string[] {
    const visible = options.filter(option => isRecordValue(option) && option.hidden !== true);
    if (visible.length === 0) return [];
    return [
        '| Flag | Type | Required | Default | Description | Example |',
        '| ---- | ---- | -------- | ------- | ----------- | ------- |',
        ...visible.map(option => {
            const label = commandFlagLabel(option);
            return `| ${codeCell(label)} | ${formatTypeWithLinks(String(option.type ?? 'string'), links)} | ${option.required ? 'Yes' : 'No'} | ${defaultCell(option.default)} | ${cliOptionDescription(option, links)} | ${defaultCell(option.example)} |`;
        }),
    ];
}

function argumentsTable(
    args: readonly ConfigDocsCliArgument[],
    links: Record<string, string>
): string[] {
    const visible = args.filter(isRecordValue);
    if (visible.length === 0) return [];
    return [
        '| Argument | Type | Required | Default | Description | Example |',
        '| -------- | ---- | -------- | ------- | ----------- | ------- |',
        ...visible.map(arg => {
            const description = escapeTableCell(sanitizeText(String(arg.description ?? '')));
            return `| ${codeCell(String(arg.name ?? ''))} | ${formatTypeWithLinks(String(arg.type ?? 'string'), links)} | ${arg.required ? 'Yes' : 'No'} | ${defaultCell(arg.default)} | ${description} | ${defaultCell(arg.example)} |`;
        }),
    ];
}

function renderCommand(
    command: ConfigDocsCliCommand,
    bin: string,
    links: Record<string, string>
): string[] {
    if (!isRecordValue(command) || typeof command.name !== 'string' || !command.name) return [];
    const anchorId = `command-${slugAnchor(command.name)}`;
    const lines: string[] = [anchorTag(anchorId), ''];
    lines.push(`### \`${bin} ${command.name}\``, '');
    if (command.description) {
        lines.push(linkifyCodeTokens(sanitizeText(String(command.description)), links), '');
    }
    if (command.usage) {
        lines.push('**Usage:**', '', codeBlock('bash', String(command.usage)), '');
    }
    if (command.aliases && command.aliases.length > 0) {
        lines.push(
            `**Aliases:** ${command.aliases.map(alias => codeCell(String(alias))).join(', ')}`,
            ''
        );
    }
    if (Array.isArray(command.args) && command.args.length > 0) {
        lines.push('#### Arguments', '', ...argumentsTable(command.args, links), '');
    }
    if (Array.isArray(command.options) && command.options.length > 0) {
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
        if (!isCliOptionCandidate(def)) continue;
        const option = cliOptionOfDef(def);
        if (!option) continue;
        const flag = String(option.flag ?? `--${def.path}`);
        const short = option.short ? String(option.short) : undefined;
        const label = short && !flag.startsWith(short) ? `${short}, ${flag}` : flag;
        const anchorId = `cli-flag-${slugAnchor(def.path)}`;
        const target = base ? `${base}#option-${slugAnchor(def.path)}` : `#${anchorId}`;
        const flagCell = linkReferences
            ? `${anchorTag(anchorId)}${codeLink(label, target)}`
            : `${anchorTag(anchorId)}${codeCell(label)}`;
        const env = isEnvVariable(def) ? envNameOf(def, envPrefix) : '';
        const aliases = env ? envAliasesOf(def) : [];
        const description = cliOptionDescription(option, links);
        const example = defaultCell(option.example);
        rows.push(
            `| ${flagCell} | ${formatTypeWithLinks(String(option.type ?? 'string'), links)} | ${env ? `${codeCell(env)}${envAliasesSuffix(aliases, codeCell)}` : ''} | ${defaultCell(option.default)} | ${option.required ? 'Yes' : 'No'} | ${description} | ${example} |`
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
    if (!isRecordValue(tui)) return [];
    const lines: string[] = ['<a id="tui"></a>', ''];
    lines.push('## TUI', '');
    if (tui.description)
        lines.push(linkifyCodeTokens(sanitizeText(String(tui.description)), links), '');
    if (tui.launch ?? tui.command) {
        lines.push(`**Launch:** ${codeCell(String(tui.launch ?? tui.command ?? ''))}`, '');
    }
    if (Array.isArray(tui.features) && tui.features.length > 0) {
        lines.push('### Features', '');
        for (const feature of tui.features) {
            lines.push(`- ${linkifyCodeTokens(sanitizeText(String(feature)), links)}`);
        }
        lines.push('');
    }
    const views = Array.isArray(tui.views) ? tui.views.filter(isRecordValue) : [];
    if (views.length > 0) {
        lines.push(
            '### Views',
            '',
            '| View | Keys | Description |',
            '| ---- | ---- | ----------- |',
            ...views.map(
                view =>
                    `| **${escapeTableCell(sanitizeText(String(view.name ?? '')))}** | ${(Array.isArray(view.keys) ? view.keys : []).map(key => codeCell(String(key))).join(', ')} | ${escapeTableCell(linkifyCodeTokens(sanitizeText(String(view.description ?? '')), links))} |`
            ),
            ''
        );
    }
    const keys = Array.isArray(tui.keys) ? tui.keys.filter(isRecordValue) : [];
    if (keys.length > 0) {
        lines.push(
            '### Keybindings',
            '',
            '| Key | Action | Context | Description |',
            '| --- | ------ | ------- | ----------- |',
            ...keys.map(
                binding =>
                    `| ${codeCell(String(binding.key ?? ''))} | ${escapeTableCell(linkifyCodeTokens(sanitizeText(String(binding.action ?? '')), links))} | ${escapeTableCell(sanitizeText(String(binding.context ?? '')))} | ${escapeTableCell(linkifyCodeTokens(sanitizeText(String(binding.description ?? '')), links))} |`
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
    const cli: ConfigDocsCliMeta =
        docs.cli && typeof docs.cli === 'object' && !Array.isArray(docs.cli) ? docs.cli : {};
    const linkReferences = options.linkReferences !== false;
    const commands = Array.isArray(cli.commands)
        ? cli.commands.filter(
              (command): command is ConfigDocsCliCommand =>
                  isRecordValue(command) &&
                  typeof command.name === 'string' &&
                  command.name.length > 0
          )
        : [];
    const anchors = new Set<string>();
    for (const command of commands) {
        anchors.add(`command-${slugAnchor(command.name)}`);
    }
    if (isRecordValue(cli.tui)) anchors.add('tui');
    for (const def of scope.definitions ?? []) {
        if (!isCliOptionCandidate(def)) continue;
        if (cliOptionOfDef(def)) anchors.add(`cli-flag-${slugAnchor(def.path)}`);
    }
    const links = filterValidLinks(cliLinkMap(docs, linkReferences), anchors);
    const bin =
        (typeof cli.bin === 'string' && cli.bin) ||
        (typeof cli.command === 'string' && cli.command) ||
        'dbx';
    const lines: string[] = [];

    const summary = docs.summary ?? docs.description ?? scope.meta?.description;
    if (summary) lines.push(linkifyCodeTokens(sanitizeText(String(summary)), links), '');
    if (cli.description) {
        lines.push(linkifyCodeTokens(sanitizeText(String(cli.description)), links), '');
    }

    const install = Array.isArray(cli.install)
        ? cli.install
              .filter(value => value !== null && value !== undefined)
              .map(value => String(value))
              .filter(Boolean)
        : cli.install
          ? [String(cli.install)]
          : [];
    const metaRows: Array<[string, string]> = [];
    metaRows.push(['Binary', codeCell(bin)]);
    if (cli.version) metaRows.push(['Version', codeCell(String(cli.version))]);
    metaRows.push(['Usage', codeCell(String(cli.usage ?? `${bin} <command> [options]`))]);
    if (install.length > 0)
        metaRows.push(['Install', install.map(item => codeCell(item)).join(' ')]);
    if (isRecordValue(cli.tui)) {
        metaRows.push(['TUI', codeCell(String(cli.tui.launch ?? cli.tui.command ?? `${bin} tui`))]);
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

    if (isRecordValue(cli.tui)) {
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
                        typeof value === 'string' ? value : stringifyExample(value)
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
