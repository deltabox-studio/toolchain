import { describe, expect, it } from 'vite-plus/test';

import { createMappedShorthandPath } from '../src/utils/objects.js';

describe('createMappedShorthandPath', () => {
    it('maps every leaf of a set of full ids', () => {
        expect(
            createMappedShorthandPath(
                ['deltabox.toolchain.sync', 'deltabox.toolchain.providers.add'],
                'deltabox.toolchain'
            )
        ).toEqual({
            sync: 'deltabox.toolchain.sync',
            'providers.add': 'deltabox.toolchain.providers.add',
        });
    });

    it('accepts a single id', () => {
        expect(createMappedShorthandPath('deltabox.toolchain.sync', 'deltabox.toolchain')).toEqual({
            sync: 'deltabox.toolchain.sync',
        });
    });
});
