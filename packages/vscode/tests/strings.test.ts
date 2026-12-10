import { describe, expect, it } from 'vite-plus/test';

import { extensionManifest } from '../src/manifest/index.js';
import { pathHead, pathLeaf, shorthandPath, splitPathSegments } from '../src/utils/paths.js';
import { replaceStringTokens } from '../src/utils/strings.js';

const prefix = extensionManifest.ctx.constants.EXTENSION_COMMAND_PREFIX;
const nonDotted = extensionManifest.ctx.constants.EXTENSION_PUBLISHER;
const sync = `${prefix}.sync`;

describe('replaceStringTokens', () => {
    it('replaces every occurrence of the given tokens', () => {
        expect(
            replaceStringTokens('nonce: DBX_NONCE / DBX_NONCE; csp: DBX_CSP', {
                DBX_NONCE: 'abc123',
                DBX_CSP: "default-src 'none'",
            })
        ).toBe("nonce: abc123 / abc123; csp: default-src 'none'");
    });

    it('leaves undefined tokens for a later pass', () => {
        expect(
            replaceStringTokens('DBX_FIRST DBX_SECOND', {
                DBX_FIRST: 'one',
                DBX_SECOND: undefined,
            })
        ).toBe('one DBX_SECOND');
    });

    it('replaces longer tokens before their prefixes', () => {
        expect(
            replaceStringTokens('DBX_STYLE_HOME and DBX_STYLE', {
                DBX_STYLE: 'style',
                DBX_STYLE_HOME: 'home',
            })
        ).toBe('home and style');
    });

    it('stringifies non-string values', () => {
        expect(
            replaceStringTokens('DBX_ZERO DBX_FALSE DBX_NULL', {
                DBX_ZERO: 0,
                DBX_FALSE: false,
                DBX_NULL: null,
            })
        ).toBe('0 false null');
    });
});

describe('shorthand paths', () => {
    it('splits dotted ids into head and leaf', () => {
        expect(pathHead(sync)).toBe(prefix);
        expect(pathLeaf(sync, prefix)).toBe('sync');
        expect(splitPathSegments(sync, prefix)).toEqual([prefix, 'sync']);
    });

    it('maps a shorthand leaf back to the full id', () => {
        expect(shorthandPath(sync, prefix)).toEqual({ sync });
    });

    it('keeps a non-dotted id unchanged when the head is the id itself', () => {
        expect(shorthandPath(nonDotted, nonDotted)).toEqual({ [nonDotted]: nonDotted });
    });
});
