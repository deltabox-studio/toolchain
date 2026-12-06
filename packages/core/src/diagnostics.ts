import path from 'node:path';

import { logger } from '@deltabox/toolchain/shared/node';

/**
 * Projects already reported in this process. One command (or one recursive
 * walk) can load the same project from several tasks; the user must see the
 * problem once, not once per task.
 */
const reported = new Set<string>();

function reportProjectOnce(dir: string, emit: () => void): void {
    const key = path.resolve(dir);
    if (reported.has(key)) return;
    reported.add(key);
    emit();
}

/**
 * Warn once per project when the graph lists it as a dbx project (a
 * `dbx.config.*` or a `dbx()` Vite plugin) but loading its config came back
 * unmanaged.
 */
export function warnUnmanagedProject(dir: string, label: string): void {
    reportProjectOnce(dir, () =>
        logger.warn(
            `dbx: ${label} is listed as a dbx project but its config could not be loaded; skipping.`
        )
    );
}

/** Report a config load failure once per project (non-fatal commands). */
export function reportConfigWarning(dir: string, message: string): void {
    reportProjectOnce(dir, () => logger.warn(message));
}

/** Report a config load failure once per project (commands that must fail). */
export function reportConfigError(dir: string, message: string): void {
    reportProjectOnce(dir, () => logger.error(message));
}

/** Forget the reported projects (tests only). */
export function resetProjectConfigWarnings(): void {
    reported.clear();
}
