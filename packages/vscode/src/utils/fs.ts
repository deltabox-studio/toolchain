import fs from 'node:fs';

import type {
    GetJsonResult,
    ReadJsonOptions,
    WriteJsonOptions,
    WriteJsonResult,
} from '../types/index.js';

export function getJson<T extends Record<string, any>>(path: string): GetJsonResult<T> {
    const content = readJson(path);
    const data = JSON.parse(content) as T;
    const indent = /^\{\r?\n([ \t]+)"/.exec(content)?.[1]?.length || 2;
    return { indent, data, content };
}

export function readJson<T extends Record<string, any>, Parse extends boolean = false>(
    file: string,
    options?: ReadJsonOptions<Parse>
): typeof parse extends true | undefined ? T : string {
    const { parse, stripBOM } = options || {};
    const content = readFile(file, { stripBOM });
    if (!parse) return content as any;
    return JSON.parse(content) as any;
}

export function writeJson<T>(
    path: string,
    data: T,
    options?: WriteJsonOptions
): WriteJsonResult<T> {
    const { indent = 2, writeFile: canWrite = true, onContent = (x: string) => x } = options || {};
    const content = onContent(JSON.stringify(data, null, indent));
    const _data = JSON.parse(content) as T;
    if (canWrite) writeFile(path, content);
    return { path, data: _data, content };
}

export function readFile(
    file: string,
    options?: {
        stripBOM?: boolean;
    }
): string {
    const { stripBOM: sb = true } = options || {};
    let content = fs.readFileSync(file, 'utf-8');
    if (sb) content = stripBOM(content);
    return content;
}

export function writeFile(file: string, content: string) {
    fs.writeFileSync(file, content, 'utf-8');
}

export function stripBOM(str: string) {
    return str.replace(/^\uFEFF/, '');
}
