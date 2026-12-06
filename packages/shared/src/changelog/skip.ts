/**
 * Typed `changelog.versioning.skip` configuration.
 *
 * The runtime implementation lives in `@deltabox/toolchain-changelog`; this
 * shape is shared so `dbx.config.*` gets callback-aware types without a package
 * cycle.
 */

/** The context handed to a `versioning.skip` callback. */
export interface ChangelogSkipContext {
    /** The version that would be written next. */
    version: string;
    /** The version the bump started from. */
    current: string;
    /** The semver bump being applied. */
    level: 'major' | 'minor' | 'patch';
}
