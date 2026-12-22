/** GraphQL SDL -> JSON Schema config conversion. */

import type { GraphQLSchemaOptions, JsonSchema, JsonSchemaObject } from '../types/json-schema.js';
import { conversionError } from './errors.js';
import { parseGraphQLSchema } from './graphql-parser.js';
import type { DirectiveNode, TypeDefNode, TypeRef } from './graphql-parser.js';

export { parseGraphQLSchema } from './graphql-parser.js';
function directiveMeta(directives: DirectiveNode[]): Record<string, unknown> {
    const meta: Record<string, unknown> = {};
    for (const directive of directives) {
        if (directive.name === 'deprecated') {
            meta.deprecated = true;
            if (typeof directive.args.reason === 'string') {
                meta.deprecationMessage = directive.args.reason;
            }
            continue;
        }
        if (directive.name === 'dbx' || directive.name === 'config') {
            Object.assign(meta, directive.args);
        }
    }
    return meta;
}

function applyGraphQLMeta(
    schema: JsonSchemaObject,
    meta: Record<string, unknown>
): JsonSchemaObject {
    return { ...schema, ...meta } as JsonSchemaObject;
}

const BUILTIN_SCALARS: Record<string, JsonSchemaObject> = {
    Int: { type: 'integer' },
    Float: { type: 'number' },
    String: { type: 'string' },
    Boolean: { type: 'boolean' },
    ID: { type: 'string' },
};

/** Convert GraphQL SDL to a JSON Schema document. */
export function graphqlToJsonSchema(
    sdl: string,
    options: GraphQLSchemaOptions = {}
): JsonSchemaObject {
    const types = parseGraphQLSchema(sdl);
    const compositeKinds = new Set(['type', 'input', 'interface']);
    const candidates = [...types.values()].filter(
        type => compositeKinds.has(type.kind) || type.kind === 'enum' || type.kind === 'scalar'
    );
    let rootName = options.type ?? options.rootType;
    if (!rootName) {
        if (types.has('Config')) rootName = 'Config';
        else if (types.has('Query')) rootName = 'Query';
        else {
            const composite = candidates.filter(type =>
                ['type', 'input', 'interface'].includes(type.kind)
            );
            if (composite.length === 1) rootName = composite[0]!.name;
            else {
                throw conversionError(
                    `GraphQL schema has multiple candidate root types (${composite
                        .map(type => type.name)
                        .join(
                            ', '
                        )}); select one with \`graphql: { type: 'Name' }\` or \`graphqlSchema(sdl, { graphql: { type: 'Name' } })\`.`,
                    {
                        code: 'GRAPHQL_ROOT_TYPE_REQUIRED',
                        sourceFormat: 'graphql',
                        targetFormat: 'json-schema',
                    }
                );
            }
        }
    }
    const rootDef = types.get(rootName!);
    if (!rootDef) {
        throw conversionError(
            `GraphQL root type "${rootName}" was not found. Available types: ${[...types.keys()].join(', ') || '(none)'}.`,
            {
                code: 'GRAPHQL_ROOT_TYPE_NOT_FOUND',
                sourceFormat: 'graphql',
                targetFormat: 'json-schema',
            }
        );
    }

    const defs: Record<string, JsonSchema> = {};
    const building = new Set<string>();

    const ensureDef = (name: string): JsonSchema => {
        if (defs[name] !== undefined) return { $ref: `#/$defs/${name}` };
        const def = types.get(name);
        if (!def) {
            throw conversionError(`Unknown GraphQL type "${name}".`, {
                code: 'GRAPHQL_UNKNOWN_TYPE',
                sourceFormat: 'graphql',
                targetFormat: 'json-schema',
            });
        }
        defs[name] = {};
        building.add(name);
        defs[name] = buildDefinition(def);
        building.delete(name);
        return { $ref: `#/$defs/${name}` };
    };

    const typeRefToSchema = (ref: TypeRef): { schema: JsonSchema; required: boolean } => {
        if (ref.kind === 'nonNull') {
            const inner = typeRefToSchema(ref.ofType!);
            return { schema: inner.schema, required: true };
        }
        if (ref.kind === 'list') {
            return {
                schema: { type: 'array', items: typeRefToSchema(ref.ofType!).schema },
                required: false,
            };
        }
        const name = ref.name!;
        if (BUILTIN_SCALARS[name]) return { schema: { ...BUILTIN_SCALARS[name] }, required: false };
        if (options.scalars?.[name] !== undefined) {
            return { schema: options.scalars[name]!, required: false };
        }
        const def = types.get(name);
        if (!def) {
            throw conversionError(`Unknown GraphQL type "${name}".`, {
                code: 'GRAPHQL_UNKNOWN_TYPE',
                sourceFormat: 'graphql',
                targetFormat: 'json-schema',
            });
        }
        if (def.kind === 'scalar') return { schema: { type: 'string' }, required: false };
        if (def.kind === 'union') {
            return {
                schema: {
                    anyOf: def.members.map(member => ensureDef(member)),
                },
                required: false,
            };
        }
        return { schema: ensureDef(name), required: false };
    };

    const buildDefinition = (def: TypeDefNode): JsonSchemaObject => {
        const meta = {
            ...(def.description ? { description: def.description } : {}),
            ...directiveMeta(def.directives),
        };
        if (def.kind === 'scalar') {
            return applyGraphQLMeta({ type: 'string' }, meta);
        }
        if (def.kind === 'enum') {
            return applyGraphQLMeta(
                {
                    type: 'string',
                    enum: def.enumValues.map(value => value.name),
                },
                meta
            );
        }
        if (def.kind === 'union') {
            return applyGraphQLMeta({ anyOf: def.members.map(member => ensureDef(member)) }, meta);
        }
        const properties: Record<string, JsonSchema> = {};
        const required: string[] = [];
        for (const field of def.fields) {
            const resolved = typeRefToSchema(field.type);
            const fieldMeta = {
                ...(field.description ? { description: field.description } : {}),
                ...(field.hasDefault ? { default: field.defaultValue } : {}),
                ...directiveMeta(field.directives),
            };
            let fieldSchema = resolved.schema;
            if (fieldSchema && typeof fieldSchema === 'object' && !Array.isArray(fieldSchema)) {
                fieldSchema = applyGraphQLMeta(fieldSchema as JsonSchemaObject, fieldMeta);
            }
            if (field.hasDefault && fieldSchema && typeof fieldSchema === 'object') {
                // Zod defaults.js treats objects with `default` as optional in generated types;
                // keep the required list accurate for non-null fields with defaults too.
            }
            properties[field.name] = fieldSchema;
            if (resolved.required) required.push(field.name);
        }
        return applyGraphQLMeta(
            {
                type: 'object',
                properties,
                ...(required.length > 0 ? { required } : {}),
                additionalProperties: false,
            },
            meta
        );
    };

    const rootSchema = (() => {
        defs[rootDef.name] = {};
        building.add(rootDef.name);
        const built = buildDefinition(rootDef);
        defs[rootDef.name] = built;
        building.delete(rootDef.name);
        return built;
    })();

    // Remove placeholder empty defs that were never referenced (only root can be
    // built directly; referenced types are populated by ensureDef).
    for (const [name, value] of Object.entries(defs)) {
        if (value && typeof value === 'object' && Object.keys(value).length === 0) {
            delete defs[name];
        }
    }
    void building;
    const rootObject: JsonSchemaObject = { ...rootSchema };
    if (Object.keys(defs).length > 0) rootObject.$defs = defs;
    return rootObject;
}
