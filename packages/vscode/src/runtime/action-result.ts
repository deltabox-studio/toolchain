/** Turn captured CLI output into a short, single-line notification result. */

import path from 'node:path';

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function stringValue(value: unknown): string | undefined {
    return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function count(value: unknown): number | undefined {
    return Array.isArray(value) ? value.length : undefined;
}

function plural(value: number, one: string, many = `${one}s`): string {
    return `${value} ${value === 1 ? one : many}`;
}

function commandName(args: string[] | undefined): string {
    const words: string[] = [];
    for (const arg of args ?? []) {
        if (arg.startsWith('-')) break;
        words.push(arg);
    }
    return words.join(' ');
}

/** Strip ANSI + CLI decoration and keep only meaningful output lines. */
function cleanLines(output: string): string[] {
    return output
        .replace(/\x1b\[[0-9;]*m/g, '')
        .replace(/\r/g, '\n')
        .split('\n')
        .map(line => line.trim())
        .filter(Boolean)
        .filter(line => !/^\[dbx exited\b/i.test(line))
        .filter(line => !/^[>$│┌└]\s?/.test(line))
        .map(line =>
            line
                .replace(/^[●◆•✔✖!?]\s*/u, '')
                .replace(/^dbx:\s*/i, '')
                .trim()
        )
        .filter(Boolean)
        .filter(line => !/^(?:done|completed|synced|loaded|generated)\.?$/i.test(line));
}

/** Parse the JSON block a CLI writes; ignore any leading/trailing log lines. */
function parseJson(output: string): unknown {
    const text = cleanLines(output).join('\n');
    const starts = [text.indexOf('{'), text.indexOf('[')].filter(index => index >= 0);
    if (starts.length === 0) return undefined;
    const start = Math.min(...starts);
    const end = Math.max(text.lastIndexOf('}'), text.lastIndexOf(']'));
    if (end <= start) return undefined;
    try {
        return JSON.parse(text.slice(start, end + 1)) as unknown;
    } catch {
        return undefined;
    }
}

function summarizeSync(value: unknown, check: boolean): string | undefined {
    if (!isRecord(value)) return undefined;
    const results = Array.isArray(value.results)
        ? (value.results as Array<{ result?: Record<string, unknown> }>)
        : undefined;
    if (results) {
        const outOfDate = results.filter(entry => entry.result?.upToDate === false).length;
        if (check && outOfDate > 0) {
            return `${plural(outOfDate, 'project')} out of date`;
        }
        let written = 0;
        let removed = 0;
        for (const entry of results) {
            const result = entry.result;
            if (!result) continue;
            written += count(result.written) ?? 0;
            removed += count(result.removed) ?? 0;
        }
        return `synced ${plural(results.length, 'project')}, wrote ${plural(written, 'file')}${
            removed > 0 ? `, removed ${plural(removed, 'file')}` : ''
        }`;
    }
    const written = count(value.written) ?? 0;
    const removed = count(value.removed) ?? 0;
    if (value.upToDate === true && written === 0 && removed === 0) {
        return 'generated files are up to date';
    }
    return `wrote ${plural(written, 'file')}${
        removed > 0 ? `, removed ${plural(removed, 'file')}` : ''
    }`;
}

function summarizeJson(command: string, value: unknown, args: string[]): string | undefined {
    if (command === 'version' && isRecord(value)) {
        const dbx = stringValue(value.dbx);
        const vscode = stringValue(value.vscode);
        if (dbx || vscode) {
            return [dbx ? `dbx ${dbx}` : undefined, vscode ? `VS Code ${vscode}` : undefined]
                .filter(Boolean)
                .join(' · ');
        }
    }
    if (['enabled', 'enable', 'disable'].includes(command) && isRecord(value)) {
        if (typeof value.enabled === 'boolean') {
            const scope = stringValue(value.scope);
            return `toolchain ${value.enabled ? 'enabled' : 'disabled'}${
                scope ? ` (${scope})` : ''
            }`;
        }
    }
    if (command === 'sync') return summarizeSync(value, args.includes('--check'));
    if (command === 'projects' && isRecord(value)) {
        const projects = count(value.projects);
        if (projects !== undefined) {
            const manager = stringValue(value.packageManager);
            return `${plural(projects, 'project')}${manager ? ` · ${manager}` : ''}`;
        }
    }
    if (command === 'providers' && Array.isArray(value)) {
        return `${plural(value.length, 'provider')} available`;
    }
    if (command === 'mcp list' && Array.isArray(value)) {
        return `${plural(value.length, 'MCP provider')} available`;
    }
    if (command === 'template list' && Array.isArray(value)) {
        return `${plural(value.length, 'template')} available`;
    }
    if (command === 'template registry' && Array.isArray(value)) {
        return `${plural(value.length, 'registry source')} configured`;
    }
    if (command === 'migrate list' && Array.isArray(value)) {
        return `${plural(value.length, 'migration')} available`;
    }
    if (command === 'mcp install' && isRecord(value)) {
        const config = stringValue(value.configPath);
        const skill = stringValue(value.skillPath);
        return `MCP server installed${config ? ` (${path.basename(config)})` : ''}${
            skill ? ' + skill' : ''
        }`;
    }
    if (command === 'skills' && Array.isArray(value)) {
        const installed = value.filter(item => isRecord(item) && item.installed === true).length;
        return `${plural(installed, 'skill')} installed`;
    }
    if (Array.isArray(value)) return plural(value.length, 'item');
    if (isRecord(value)) {
        const removedFiles = count(value.removedFiles) ?? count(value.removed);
        if (removedFiles !== undefined && removedFiles > 0) {
            return `${plural(removedFiles, 'file')} removed`;
        }
        const written = count(value.written);
        if (written !== undefined && written > 0) return `wrote ${plural(written, 'file')}`;
        const files = count(value.files);
        if (files !== undefined) return plural(files, 'file');
        const message = stringValue(value.message) ?? stringValue(value.summary);
        if (message) return message;
        const keys = Object.keys(value).filter(key => value[key] !== undefined);
        if (keys.length > 0) return keys.slice(0, 4).join(', ');
    }
    if (typeof value === 'string') return value;
    return undefined;
}

/** A readable sentence from non-JSON CLI output. Notifications do not render newlines. */
function sentence(output: string, limit = 400): string | undefined {
    const text = cleanLines(output).join('; ').replace(/\s+/g, ' ').trim();
    if (!text) return undefined;
    const clean = text.replace(/[.;:]+$/, '');
    return clean.length > limit ? `${clean.slice(0, limit).trimEnd()}…` : `${clean}.`;
}

/**
 * Format a successful action result for a VS Code notification. Prefer the
 * command's JSON representation; fall back to a single-line sentence.
 */
export function formatActionResult(args: string[] | undefined, output: string): string | undefined {
    const command = commandName(args);
    const parsed = parseJson(output);
    if (parsed !== undefined) {
        const formatted = summarizeJson(command, parsed, args ?? []);
        if (formatted) return formatted;
    }
    return sentence(output);
}
