/** Reading and parsing JSONC tsconfig files. */

import fs from 'node:fs';
import path from 'node:path';

import { readJsonc, stripJsonc } from '@deltabox/toolchain/shared/node';

import { isRemoteUrl, readRemoteTsconfig } from '../remote.js';
import type { TsconfigJson } from '../types/index.js';
import type { TsconfigContents } from './types.js';

/** In-memory contents for one local file, when injected by a caller. */
export function contentFor(
    contents: TsconfigContents | undefined,
    file: string
): string | undefined {
    if (!contents || isRemoteUrl(file)) return undefined;
    const key = path.resolve(file);
    return contents instanceof Map ? contents.get(key) : (contents as Record<string, string>)[key];
}

/** Read a tsconfig file (JSONC: comments + trailing commas are allowed). */
export function readTsconfig(file: string): TsconfigJson {
    return readJsonc<TsconfigJson>(file);
}

/** Parse JSONC tsconfig text (comments, trailing commas and a BOM are allowed). */
export function parseTsconfig(text: string): TsconfigJson {
    return JSON.parse(stripJsonc(text)) as TsconfigJson;
}

/** Whether a path points at an existing regular file. */
export function isFile(file: string): boolean {
    try {
        return fs.statSync(file).isFile();
    } catch {
        return false;
    }
}

/** Read a tsconfig (local or prefetched remote) with a useful failure message. */
export function readConfig(file: string, contents?: TsconfigContents): TsconfigJson {
    if (isRemoteUrl(file)) return readRemoteTsconfig(file);
    const injected = contentFor(contents, file);
    try {
        return injected !== undefined ? parseTsconfig(injected) : readTsconfig(file);
    } catch (error) {
        throw new Error(
            `Cannot parse tsconfig "${file}": ${error instanceof Error ? error.message : String(error)}`
        );
    }
}
