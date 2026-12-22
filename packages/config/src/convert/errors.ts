/** Errors raised while detecting or converting config schemas. */

export interface SchemaConversionErrorOptions {
    code?: string;
    path?: string;
    keyword?: string;
    sourceFormat?: string;
    targetFormat?: string;
    cause?: unknown;
}

/** A schema could not be detected or converted to the requested target. */
export class SchemaConversionError extends Error {
    readonly code: string;
    readonly path?: string;
    readonly keyword?: string;
    readonly sourceFormat?: string;
    readonly targetFormat?: string;

    constructor(message: string, options: SchemaConversionErrorOptions = {}) {
        super(message, options.cause !== undefined ? { cause: options.cause } : undefined);
        this.name = 'SchemaConversionError';
        this.code = options.code ?? 'SCHEMA_CONVERSION_ERROR';
        this.path = options.path;
        this.keyword = options.keyword;
        this.sourceFormat = options.sourceFormat;
        this.targetFormat = options.targetFormat;
    }
}

/** Build a conversion error with a path and keyword context. */
export function conversionError(
    message: string,
    options: SchemaConversionErrorOptions = {}
): SchemaConversionError {
    return new SchemaConversionError(message, options);
}
