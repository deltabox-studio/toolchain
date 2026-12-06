import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { logger } from '@deltabox/toolchain/shared/node';

import {
    reportConfigError,
    reportConfigWarning,
    resetProjectConfigWarnings,
    warnUnmanagedProject,
} from '../src/diagnostics.js';

describe('warnUnmanagedProject', () => {
    afterEach(() => {
        resetProjectConfigWarnings();
        vi.restoreAllMocks();
    });

    it('warns once per project within a process', () => {
        const warn = vi.spyOn(logger, 'warn').mockImplementation(() => {});

        warnUnmanagedProject('/repo/packages/app', 'packages/app');
        warnUnmanagedProject('/repo/packages/app', 'packages/app');

        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn.mock.calls[0]?.[0]).toContain('packages/app');
    });

    it('still warns for a different project', () => {
        const warn = vi.spyOn(logger, 'warn').mockImplementation(() => {});

        warnUnmanagedProject('/repo/packages/app', 'packages/app');
        warnUnmanagedProject('/repo/packages/other', 'packages/other');

        expect(warn).toHaveBeenCalledTimes(2);
    });

    it('reports again after the test reset', () => {
        const warn = vi.spyOn(logger, 'warn').mockImplementation(() => {});

        warnUnmanagedProject('/repo/packages/app', 'packages/app');
        resetProjectConfigWarnings();
        warnUnmanagedProject('/repo/packages/app', 'packages/app');

        expect(warn).toHaveBeenCalledTimes(2);
    });

    it('keeps one report per project across error and warning kinds', () => {
        const warn = vi.spyOn(logger, 'warn').mockImplementation(() => {});
        const error = vi.spyOn(logger, 'error').mockImplementation(() => {});

        reportConfigError('/repo/packages/app', 'broken config');
        reportConfigWarning('/repo/packages/app', 'broken config');
        warnUnmanagedProject('/repo/packages/app', 'packages/app');

        expect(error).toHaveBeenCalledTimes(1);
        expect(warn).not.toHaveBeenCalled();
    });
});
