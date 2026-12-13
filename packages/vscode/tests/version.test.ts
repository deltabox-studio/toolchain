import { describe, expect, it } from 'vite-plus/test';

import {
    marketplaceVersion,
    resolveExtensionVersion,
    stripPrerelease,
} from '../scripts/version.js';
import { extensionVersionMatches } from '../src/versions.js';

describe('extension version helpers', () => {
    it('maps pre-releases to a unique patch', () => {
        expect(marketplaceVersion('3.0.0-beta.11')).toBe('3.0.12');
        expect(marketplaceVersion('3.0.0-beta.12')).toBe('3.0.13');
        expect(marketplaceVersion('3.0.0-beta.0')).toBe('3.0.1');
        expect(marketplaceVersion('3.0.1-beta.2')).toBe('3.0.1003');
    });

    it('uses stable versions directly', () => {
        expect(marketplaceVersion('3.0.0')).toBe('3.0.0');
        expect(marketplaceVersion('3.0.1')).toBe('3.0.1');
        expect(marketplaceVersion('3.0.20')).toBe('3.0.20');
        expect(marketplaceVersion('3.1.0')).toBe('3.1.0');
    });

    it('strips a pre-release suffix', () => {
        expect(stripPrerelease('3.0.0-beta.11')).toBe('3.0.0');
        expect(stripPrerelease('3.0.1')).toBe('3.0.1');
    });

    it('rejects unsupported versions', () => {
        expect(() => marketplaceVersion('3.0')).toThrow(/Unsupported extension version/);
        expect(() => stripPrerelease('3')).toThrow(/Unsupported extension version/);
    });

    it('matches installed versions against the Marketplace mapping', () => {
        expect(extensionVersionMatches('3.0.0-beta.18', '3.0.19')).toBe(true);
        expect(extensionVersionMatches('3.0.0', '3.0.20')).toBe(true);
        expect(extensionVersionMatches('3.0.20', '3.0.20')).toBe(true);
        expect(extensionVersionMatches('3.1.0', '3.1.0')).toBe(true);
        expect(extensionVersionMatches('3.0.19', '3.0.19')).toBe(true);
        expect(extensionVersionMatches('3.0.0-beta.18', '3.0.20')).toBe(false);
    });

    it('resolves explicit, marketplace and stripped versions', () => {
        expect(resolveExtensionVersion('3.0.0-beta.11')).toBe('3.0.0-beta.11');
        expect(resolveExtensionVersion('3.0.0-beta.11', { marketplace: true })).toBe('3.0.12');
        expect(resolveExtensionVersion('3.0.0-beta.11', { stripPrerelease: true })).toBe('3.0.0');
        expect(resolveExtensionVersion('3.0.0-beta.11', { version: '3.0.50' })).toBe('3.0.50');
    });
});
