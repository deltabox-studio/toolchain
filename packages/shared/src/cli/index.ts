export * from './messages.js';
export * from './global-paths.js';
export * from '../config/vscode.js';
export type {
    Colors,
    Logger,
    LoggerConfig,
    LoggerOptions,
    LogChannel,
    LogLevel,
    LogSuppression,
    LogWriteHooks,
    ToolchainLogger,
} from './logger.js';

/**
 * Set by the VS Code extension when it runs a project's own dbx. The manifest
 * versions are owned by the project's direct CLI runs, so extension-triggered
 * runs must not overwrite them with a bundled CLI's baked versions.
 */
export const SKIP_MANIFEST_VERSIONS_ENV = 'DBX_SKIP_MANIFEST_VERSIONS';
