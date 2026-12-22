/** Lightweight GraphQL SDL tokenizer and parser. */

import { conversionError } from './errors.js';
type TokenKind = 'name' | 'string' | 'number' | 'punct' | 'eof';

interface Token {
    kind: TokenKind;
    value: string;
    position: number;
}

export interface TypeRef {
    kind: 'named' | 'list' | 'nonNull';
    name?: string;
    ofType?: TypeRef;
}

export interface DirectiveNode {
    name: string;
    args: Record<string, unknown>;
}

export interface FieldNode {
    name: string;
    type: TypeRef;
    description?: string;
    defaultValue?: unknown;
    hasDefault?: boolean;
    directives: DirectiveNode[];
}

export interface EnumValueNode {
    name: string;
    description?: string;
    directives: DirectiveNode[];
}

export interface TypeDefNode {
    kind: 'type' | 'input' | 'interface' | 'enum' | 'scalar' | 'union';
    name: string;
    description?: string;
    fields: FieldNode[];
    enumValues: EnumValueNode[];
    directives: DirectiveNode[];
    members: string[];
}

const PUNCTUATION = new Set(['!', '$', '(', ')', ':', '=', '@', '[', ']', '{', '}', '|', '&']);

function tokenize(source: string): Token[] {
    const tokens: Token[] = [];
    let index = 0;
    const length = source.length;
    const push = (kind: TokenKind, value: string, position: number): void => {
        tokens.push({ kind, value, position });
    };
    while (index < length) {
        const char = source[index]!;
        if (char === '\uFEFF' || /\s/.test(char) || char === ',') {
            index += 1;
            continue;
        }
        if (char === '#') {
            while (index < length && source[index] !== '\n' && source[index] !== '\r') index += 1;
            continue;
        }
        if (char === '"' && source.startsWith('"""', index)) {
            const start = index;
            index += 3;
            let value = '';
            while (index < length) {
                if (source.startsWith('"""', index)) {
                    index += 3;
                    break;
                }
                if (source.startsWith('\\"""', index)) {
                    value += '"""';
                    index += 4;
                    continue;
                }
                value += source[index];
                index += 1;
            }
            push('string', blockStringValue(value), start);
            continue;
        }
        if (char === '"') {
            const start = index;
            index += 1;
            let value = '';
            while (index < length) {
                const current = source[index]!;
                if (current === '\\') {
                    const next = source[index + 1];
                    switch (next) {
                        case 'n':
                            value += '\n';
                            break;
                        case 'r':
                            value += '\r';
                            break;
                        case 't':
                            value += '\t';
                            break;
                        case 'b':
                            value += '\b';
                            break;
                        case 'f':
                            value += '\f';
                            break;
                        case '"':
                            value += '"';
                            break;
                        case '\\':
                            value += '\\';
                            break;
                        case '/':
                            value += '/';
                            break;
                        case 'u': {
                            const hex = source.slice(index + 2, index + 6);
                            if (/^[0-9a-fA-F]{4}$/.test(hex)) {
                                value += String.fromCharCode(Number.parseInt(hex, 16));
                                index += 4;
                            }
                            break;
                        }
                        default:
                            if (next !== undefined) value += next;
                    }
                    index += 2;
                    continue;
                }
                if (current === '"') {
                    index += 1;
                    break;
                }
                value += current;
                index += 1;
            }
            push('string', value, start);
            continue;
        }
        if (source.startsWith('...', index)) {
            push('punct', '...', index);
            index += 3;
            continue;
        }
        if (PUNCTUATION.has(char)) {
            push('punct', char, index);
            index += 1;
            continue;
        }
        if (/[A-Za-z_]/.test(char)) {
            const start = index;
            index += 1;
            while (index < length && /[A-Za-z0-9_]/.test(source[index]!)) index += 1;
            push('name', source.slice(start, index), start);
            continue;
        }
        if (/[-0-9]/.test(char)) {
            const start = index;
            index += 1;
            while (index < length && /[0-9.eE+-]/.test(source[index]!)) {
                const current = source[index]!;
                if (
                    (current === '+' || current === '-') &&
                    source[index - 1] !== 'e' &&
                    source[index - 1] !== 'E'
                ) {
                    break;
                }
                index += 1;
            }
            push('number', source.slice(start, index), start);
            continue;
        }
        throw conversionError(
            `Unexpected character "${char}" in GraphQL SDL at position ${index}.`,
            {
                code: 'GRAPHQL_PARSE_ERROR',
                sourceFormat: 'graphql',
                targetFormat: 'json-schema',
            }
        );
    }
    push('eof', '', length);
    return tokens;
}

function blockStringValue(raw: string): string {
    const lines = raw.replace(/\r\n?/g, '\n').split('\n');
    let commonIndent: number | undefined;
    for (let index = 1; index < lines.length; index += 1) {
        const line = lines[index]!;
        const indent = line.match(/^[ \t]*/)?.[0].length ?? 0;
        if (indent < line.length && (commonIndent === undefined || indent < commonIndent)) {
            commonIndent = indent;
        }
    }
    if (commonIndent && commonIndent > 0) {
        for (let index = 1; index < lines.length; index += 1) {
            lines[index] = lines[index]!.slice(commonIndent);
        }
    }
    while (lines.length > 0 && lines[0]!.trim() === '') lines.shift();
    while (lines.length > 0 && lines[lines.length - 1]!.trim() === '') lines.pop();
    return lines.join('\n');
}

class GraphQLParser {
    private index = 0;

    constructor(private readonly tokens: Token[]) {}

    private peek(offset = 0): Token {
        return this.tokens[Math.min(this.index + offset, this.tokens.length - 1)]!;
    }

    private next(): Token {
        return this.tokens[this.index++]!;
    }

    private isPunct(value: string): boolean {
        const token = this.peek();
        return token.kind === 'punct' && token.value === value;
    }

    private isName(value?: string): boolean {
        const token = this.peek();
        return token.kind === 'name' && (value === undefined || token.value === value);
    }

    private matchPunct(value: string): boolean {
        if (!this.isPunct(value)) return false;
        this.index += 1;
        return true;
    }

    private matchName(value: string): boolean {
        if (!this.isName(value)) return false;
        this.index += 1;
        return true;
    }

    private expectPunct(value: string): void {
        if (!this.matchPunct(value)) this.fail(`Expected "${value}"`);
    }

    private expectName(): string {
        const token = this.peek();
        if (token.kind !== 'name') this.fail('Expected a name');
        this.index += 1;
        return token.value;
    }

    private fail(message: string): never {
        const token = this.peek();
        throw conversionError(
            `${message} at GraphQL SDL position ${token.position} (found "${token.value || 'end of input'}").`,
            {
                code: 'GRAPHQL_PARSE_ERROR',
                sourceFormat: 'graphql',
                targetFormat: 'json-schema',
            }
        );
    }

    private parseDescription(): string | undefined {
        if (this.peek().kind !== 'string') return undefined;
        return this.next().value;
    }

    private parseTypeRef(): TypeRef {
        if (this.matchPunct('[')) {
            const ofType = this.parseTypeRef();
            this.expectPunct(']');
            const list: TypeRef = { kind: 'list', ofType };
            if (this.matchPunct('!')) return { kind: 'nonNull', ofType: list };
            return list;
        }
        const name = this.expectName();
        const named: TypeRef = { kind: 'named', name };
        if (this.matchPunct('!')) return { kind: 'nonNull', ofType: named };
        return named;
    }

    private parseValue(): unknown {
        const token = this.peek();
        if (token.kind === 'string') return this.next().value;
        if (token.kind === 'number') {
            const raw = this.next().value;
            const value = Number(raw);
            if (Number.isNaN(value)) this.fail(`Invalid number "${raw}"`);
            return value;
        }
        if (token.kind === 'name') {
            const value = this.next().value;
            if (value === 'true') return true;
            if (value === 'false') return false;
            if (value === 'null') return null;
            return value;
        }
        if (this.matchPunct('[')) {
            const list: unknown[] = [];
            while (!this.isPunct(']')) {
                if (this.peek().kind === 'eof') this.fail('Unterminated list value');
                list.push(this.parseValue());
            }
            this.expectPunct(']');
            return list;
        }
        if (this.matchPunct('{')) {
            const object: Record<string, unknown> = {};
            while (!this.isPunct('}')) {
                if (this.peek().kind === 'eof') this.fail('Unterminated object value');
                const key = this.expectName();
                this.expectPunct(':');
                object[key] = this.parseValue();
            }
            this.expectPunct('}');
            return object;
        }
        if (this.matchPunct('$')) {
            // Variables are not valid in SDL defaults/directive args; consume name.
            return `$${this.expectName()}`;
        }
        return this.fail('Expected a value');
    }

    private parseDirectives(): DirectiveNode[] {
        const directives: DirectiveNode[] = [];
        while (this.matchPunct('@')) {
            const name = this.expectName();
            const args: Record<string, unknown> = {};
            if (this.matchPunct('(')) {
                while (!this.isPunct(')')) {
                    if (this.peek().kind === 'eof') this.fail('Unterminated directive arguments');
                    const argName = this.expectName();
                    this.expectPunct(':');
                    args[argName] = this.parseValue();
                }
                this.expectPunct(')');
            }
            directives.push({ name, args });
        }
        return directives;
    }

    private skipBalanced(open: string, close: string): void {
        this.expectPunct(open);
        let depth = 1;
        while (depth > 0) {
            const token = this.peek();
            if (token.kind === 'eof') this.fail(`Unterminated "${open}" block`);
            if (token.kind === 'punct' && token.value === open) depth += 1;
            else if (token.kind === 'punct' && token.value === close) depth -= 1;
            this.index += 1;
        }
    }

    private parseArgumentsDefinition(): void {
        if (!this.isPunct('(')) return;
        this.expectPunct('(');
        while (!this.isPunct(')')) {
            if (this.peek().kind === 'eof') this.fail('Unterminated argument definitions');
            this.parseDescription();
            this.expectName();
            this.expectPunct(':');
            this.parseTypeRef();
            if (this.matchPunct('=')) this.parseValue();
            this.parseDirectives();
        }
        this.expectPunct(')');
    }

    private parseFields(definition: TypeDefNode): void {
        this.expectPunct('{');
        while (!this.isPunct('}')) {
            if (this.peek().kind === 'eof') this.fail('Unterminated field block');
            const description = this.parseDescription();
            const name = this.expectName();
            this.parseArgumentsDefinition();
            this.expectPunct(':');
            const type = this.parseTypeRef();
            let hasDefault = false;
            let defaultValue: unknown;
            if (this.matchPunct('=')) {
                hasDefault = true;
                defaultValue = this.parseValue();
            }
            const directives = this.parseDirectives();
            definition.fields.push({
                name,
                type,
                ...(description !== undefined ? { description } : {}),
                ...(hasDefault ? { defaultValue, hasDefault: true } : {}),
                directives,
            });
        }
        this.expectPunct('}');
    }

    parseDocument(): Map<string, TypeDefNode> {
        const types = new Map<string, TypeDefNode>();
        while (this.peek().kind !== 'eof') {
            const description = this.parseDescription();
            const keyword = this.expectName();
            if (keyword === 'schema') {
                this.parseDirectives();
                if (this.isPunct('{')) this.skipBalanced('{', '}');
                continue;
            }
            if (keyword === 'directive') {
                this.expectPunct('@');
                this.expectName();
                this.parseArgumentsDefinition();
                this.matchName('repeatable');
                this.matchName('on');
                while (this.peek().kind === 'name') this.next();
                if (this.matchPunct('|')) {
                    if (this.peek().kind === 'name') this.next();
                    while (this.matchPunct('|')) {
                        if (this.peek().kind === 'name') this.next();
                    }
                }
                continue;
            }
            if (keyword === 'extend') {
                const extended = this.expectName();
                if (extended === 'schema') {
                    this.parseDirectives();
                    if (this.isPunct('{')) this.skipBalanced('{', '}');
                    continue;
                }
                const name = this.expectName();
                const existing = types.get(name);
                if (!existing) continue;
                this.parseDirectives();
                if (this.isPunct('{')) {
                    if (existing.kind === 'enum') this.parseEnumValues(existing);
                    else this.parseFields(existing);
                }
                continue;
            }
            if (
                keyword !== 'type' &&
                keyword !== 'input' &&
                keyword !== 'interface' &&
                keyword !== 'enum' &&
                keyword !== 'scalar' &&
                keyword !== 'union'
            ) {
                this.fail(`Unexpected GraphQL definition "${keyword}"`);
            }
            const name = this.expectName();
            let existing = types.get(name);
            if (!existing) {
                existing = {
                    kind: keyword,
                    name,
                    ...(description !== undefined ? { description } : {}),
                    fields: [],
                    enumValues: [],
                    directives: [],
                    members: [],
                };
                types.set(name, existing);
            } else if (description !== undefined && !existing.description) {
                existing.description = description;
            }
            if (keyword === 'type' || keyword === 'interface') {
                if (this.matchName('implements')) {
                    this.matchPunct('&');
                    this.expectName();
                    while (this.matchPunct('&')) this.expectName();
                }
                existing.directives.push(...this.parseDirectives());
                if (this.isPunct('{')) this.parseFields(existing);
                continue;
            }
            if (keyword === 'input') {
                existing.directives.push(...this.parseDirectives());
                if (this.isPunct('{')) this.parseFields(existing);
                continue;
            }
            if (keyword === 'enum') {
                existing.directives.push(...this.parseDirectives());
                if (this.isPunct('{')) this.parseEnumValues(existing);
                continue;
            }
            if (keyword === 'scalar') {
                existing.directives.push(...this.parseDirectives());
                continue;
            }
            if (keyword === 'union') {
                existing.directives.push(...this.parseDirectives());
                if (this.matchPunct('=')) {
                    this.matchPunct('|');
                    existing.members.push(this.expectName());
                    while (this.matchPunct('|')) existing.members.push(this.expectName());
                }
            }
        }
        return types;
    }

    private parseEnumValues(definition: TypeDefNode): void {
        this.expectPunct('{');
        while (!this.isPunct('}')) {
            if (this.peek().kind === 'eof') this.fail('Unterminated enum block');
            const description = this.parseDescription();
            const name = this.expectName();
            const directives = this.parseDirectives();
            definition.enumValues.push({
                name,
                ...(description !== undefined ? { description } : {}),
                directives,
            });
        }
        this.expectPunct('}');
    }
}

/** Parse a GraphQL SDL document into a token/AST level type map. */
export function parseGraphQLSchema(sdl: string): Map<string, TypeDefNode> {
    if (typeof sdl !== 'string') {
        throw conversionError('GraphQL schema input must be an SDL string.', {
            code: 'GRAPHQL_PARSE_ERROR',
            sourceFormat: 'graphql',
            targetFormat: 'json-schema',
        });
    }
    return new GraphQLParser(tokenize(sdl)).parseDocument();
}
