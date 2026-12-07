export type Schema =
    | ObjectSchema
    | ArraySchema
    | StringSchema
    | NumberSchema
    | IntegerSchema
    | BooleanSchema
    | NullSchema;

export type _JsonSchema = boolean | JsonSchema;
export type SchemaType = 'object' | 'array' | 'string' | 'number' | 'boolean' | 'null' | 'integer';

export type JsonSchema = {
    [k: string & {}]: unknown;
    $schema?:
        | 'https://json-schema.org/draft/2020-12/schema'
        | 'http://json-schema.org/draft-07/schema#'
        | 'http://json-schema.org/draft-04/schema#';
    $id?: string;
    $anchor?: string;
    $ref?: string;
    $dynamicRef?: string;
    $dynamicAnchor?: string;
    $vocabulary?: Record<string, boolean>;
    $comment?: string;
    $defs?: Record<string, JsonSchema>;
    type?: SchemaType | SchemaType[];
    additionalItems?: _JsonSchema;
    unevaluatedItems?: _JsonSchema;
    prefixItems?: _JsonSchema[];
    items?: _JsonSchema | _JsonSchema[];
    contains?: _JsonSchema;
    additionalProperties?: _JsonSchema;
    unevaluatedProperties?: _JsonSchema;
    properties?: Record<string, _JsonSchema>;
    patternProperties?: Record<string, _JsonSchema>;
    dependentSchemas?: Record<string, _JsonSchema>;
    propertyNames?: _JsonSchema;
    if?: _JsonSchema;
    then?: _JsonSchema;
    else?: _JsonSchema;
    allOf?: JsonSchema[];
    anyOf?: JsonSchema[];
    oneOf?: JsonSchema[];
    not?: _JsonSchema;
    multipleOf?: number;
    maximum?: number;
    exclusiveMaximum?: number | boolean;
    minimum?: number;
    exclusiveMinimum?: number | boolean;
    maxLength?: number;
    minLength?: number;
    pattern?: string;
    maxItems?: number;
    minItems?: number;
    uniqueItems?: boolean;
    maxContains?: number;
    minContains?: number;
    maxProperties?: number;
    minProperties?: number;
    required?: string[];
    dependentRequired?: Record<string, string[]>;
    enum?: Array<string | number | boolean | null>;
    const?: string | number | boolean | null;
    id?: string;
    title?: string;
    description?: string;
    default?: unknown;
    deprecated?: boolean;
    readOnly?: boolean;
    writeOnly?: boolean;
    nullable?: boolean;
    examples?: unknown[];
    format?: string;
    contentMediaType?: string;
    contentEncoding?: string;
    contentSchema?: JsonSchema;
    _prefault?: unknown;
};

export type BaseSchema = JsonSchema;

export interface ObjectSchema extends JsonSchema {
    type: 'object';
}

export interface ArraySchema extends JsonSchema {
    type: 'array';
}

export interface StringSchema extends JsonSchema {
    type: 'string';
}

export interface NumberSchema extends JsonSchema {
    type: 'number';
}

export interface IntegerSchema extends JsonSchema {
    type: 'integer';
}

export interface BooleanSchema extends JsonSchema {
    type: 'boolean';
}

export interface NullSchema extends JsonSchema {
    type: 'null';
}
