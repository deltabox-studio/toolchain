import type { ConfigMeta, ConfigVisibilityTarget } from './meta.js';

/** The value type a config value resolves to. */
export type ConfigValueType = 'string' | 'number' | 'boolean' | 'array' | 'object';

/** Every value kind config validation can address. */
export type ConfigValueKind =
    | 'boolean'
    | 'number'
    | 'string'
    | 'array'
    | 'object'
    | 'enum'
    | 'union'
    | 'tuple'
    | 'record'
    | 'map'
    | 'set'
    | 'date'
    | 'bigint'
    | 'symbol'
    | 'null'
    | 'undefined'
    | 'void'
    | 'never'
    | 'any'
    | 'unknown'
    | 'literal'
    | 'promise'
    | 'function'
    | 'file'
    | 'custom';

/** A collected config definition (env/cli metadata is optional). */
export interface ConfigDef {
    /** The env var name, when the value is env-backed. */
    name?: string;
    /** The dotted config path. */
    path: string;
    /** The CLI flag, when the value is CLI-backed or derives from an env var. */
    cliFlag?: string;
    description?: string;
    default?: unknown;
    required?: boolean;
    /** `secret: true`: the value stays listed, but its default/examples are never emitted. */
    secret?: boolean;
    /** The env var is browser-safe (`public: true` or `public: { env: true }`). */
    public?: boolean;
    /**
     * The generated-output targets the field is hidden from, resolved from the
     * object form of `public`/`secret` on the field and its ancestors.
     */
    hidden?: Partial<Record<ConfigVisibilityTarget, true>>;
    scope: string;
    type?: ConfigValueType;
    /** The element type for `array` definitions. */
    items?: ConfigValueType;
    /** The schema value kind (used by the error filters). */
    kind?: ConfigValueKind;
    /**
     * The allowed values of a string enum leaf. Env/CLI strings are trimmed and
     * matched to them ignoring case (`DEBUG` -> `debug`).
     */
    enum?: readonly string[];
    /** The raw config metadata attached to the schema leaf. */
    meta?: ConfigMeta;
}

/**
 * The schema's object key that holds the config fields.
 */
export type ConfigGroup = 'base' | (string & {}) | ConfigGroup[];

/** A config scope. */
export type ConfigScope = string;
