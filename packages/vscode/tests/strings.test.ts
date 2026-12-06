import { describe, expect, it } from 'vite-plus/test';

import { replaceStringTokens } from '../src/utils/strings.js';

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
