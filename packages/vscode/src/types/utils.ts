/** Options for `sanitizePathForDisplay`; useful for deterministic tests. */
export interface SanitizePathOptions {
    /** The home directory. @default os.homedir() */
    home?: string;
    /** The environment to read system directories from. @default process.env */
    env?: NodeJS.ProcessEnv;
    /** The platform whose path rules to use. @default process.platform */
    platform?: NodeJS.Platform;
}
