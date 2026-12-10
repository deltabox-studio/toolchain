import { describe, expect, it } from 'vite-plus/test';

import { extensionManifest } from '../src/manifest/index.js';
import { createMappedShorthandPath } from '../src/utils/objects.js';

const prefix = extensionManifest.ctx.constants.EXTENSION_COMMAND_PREFIX;
const sync = `${prefix}.sync`;
const addProvider = `${prefix}.providers.add`;

describe('createMappedShorthandPath', () => {
    it('maps every leaf of a set of full ids', () => {
        expect(createMappedShorthandPath([sync, addProvider], prefix)).toEqual({
            sync,
            'providers.add': addProvider,
        });
    });

    it('accepts a single id', () => {
        expect(createMappedShorthandPath(sync, prefix)).toEqual({ sync });
    });
});
