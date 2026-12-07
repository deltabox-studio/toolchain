/** A registry source allow/deny policy (host and path globs). */
export interface RegistryPolicy {
    /** Allowed host/path globs. An empty list allows everything not denied. */
    allow?: string[];
    /** Denied host/path globs (checked first). */
    deny?: string[];
}
