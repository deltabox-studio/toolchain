import { describe, expect, it } from 'vite-plus/test';

import { marketplaceVersion } from '../scripts/vscode-marketplace-version.mjs';

describe('vscode marketplace version', () => {
    it('maps pre-releases to a unique patch', () => {
        expect(marketplaceVersion('3.0.0-beta.11')).toBe('3.0.12');
        expect(marketplaceVersion('3.0.0-beta.12')).toBe('3.0.13');
        expect(marketplaceVersion('3.0.0-beta.0')).toBe('3.0.1');
        // The base patch keeps a later cycle from colliding with an earlier one.
        expect(marketplaceVersion('3.0.1-beta.2')).toBe('3.0.1003');
    });

    it('moves stable releases above the pre-release series', () => {
        expect(marketplaceVersion('3.0.0')).toBe('3.1.0');
        expect(marketplaceVersion('3.0.1')).toBe('3.1.1');
        expect(marketplaceVersion('3.1.0')).toBe('3.2.0');
    });

    it('rejects unsupported versions', () => {
        expect(() => marketplaceVersion('3.0')).toThrow(/unsupported extension version/);
    });
});
