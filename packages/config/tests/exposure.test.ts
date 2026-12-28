import { describe, expect, it } from 'vite-plus/test';
import { z } from 'zod';

import {
    collect,
    collectDefinitions,
    generateConfigCliOptions,
    generateConfigJsonSchema,
    generateConfigMarkdown,
    generateConfigTypes,
    generateEnv,
    generateEnvFile,
    generateEnvMarkdown,
} from '../src/index.js';

const flagsOf = (schema: Parameters<typeof generateConfigCliOptions>[0]) =>
    generateConfigCliOptions(schema).options.map(option => option.flag);

describe('env vars are opt-in by env meta', () => {
    const schema = {
        app: z.object({
            plain: z.string().optional(),
            named: z.string().optional().meta({ envName: 'X_NAMED' }),
            aliased: z
                .string()
                .optional()
                .meta({ envAliases: ['X_ALIASED'] }),
            pathed: z.string().optional().meta({ envPath: 'pathed' }),
            group: z.object({
                inner: z.string().optional(),
                named: z.string().optional().meta({ envName: 'X_GROUP_NAMED' }),
            }),
        }),
    };
    const env = {
        X_PLAIN: 'p',
        X_NAMED: 'n',
        X_ALIASED: 'a',
        X_PATHED: 'pa',
        X_GROUP_INNER: 'gi',
        X_GROUP_NAMED: 'gn',
    };

    it('reads only fields that set `envName`, `envAliases` or `envPath`', () => {
        expect(collect(schema, { envSource: env, envPrefix: 'X_' })).toEqual({
            app: { named: 'n', aliased: 'a', pathed: 'pa', group: { named: 'gn' } },
        });
    });

    it('keeps fields without env meta out of the generated `.env` file', () => {
        const file = generateEnvFile(schema, { envPrefix: 'X_' });
        for (const name of ['X_NAMED=', 'X_PATHED=', 'X_GROUP_NAMED=']) {
            expect(file).toContain(name);
        }
        for (const name of ['X_PLAIN=', 'X_GROUP_INNER=']) {
            expect(file).not.toContain(name);
        }
    });
});

describe('CLI flags are opt-in by CLI meta', () => {
    const schema = {
        app: z.object({
            plain: z.string().optional(),
            envOnly: z.string().optional().meta({ envName: 'X_ENV_ONLY' }),
            option: z
                .string()
                .optional()
                .meta({ cli: { description: 'Option.' } }),
            flagged: z.string().optional().meta({ cliFlag: '--flagged' }),
            short: z.string().optional().meta({ cliFlagShort: 's' }),
            group: z
                .object({ inner: z.string().optional().meta({ cli: {} }) })
                .meta({ cli: false }),
        }),
    };

    it('generates flags only for fields that set `cli`, `cliFlag` or `cliFlagShort`', () => {
        expect(flagsOf(schema)).toEqual(['--option', '--flagged', '--short']);
    });

    it('does not turn an env name into a runtime CLI flag', () => {
        expect(collect(schema, { argv: ['--env-only', 'v'], envPrefix: 'X_' })).toEqual({});
        expect(collect(schema, { argv: ['--flagged', 'f', '--option', 'o'] })).toEqual({
            app: { flagged: 'f', option: 'o' },
        });
    });

    it('prunes a `cli: false` subtree even where a field opts in', () => {
        expect(collect(schema, { argv: ['--group-inner', 'g'] })).toEqual({});
    });
});

describe('`public` / `secret` visibility targets', () => {
    const schema = {
        app: z.object({
            token: z
                .string()
                .optional()
                .meta({ envName: 'X_TOKEN', cli: {}, secret: { env: true, cli: true } }),
            internal: z
                .string()
                .default('i')
                .meta({ envName: 'X_INTERNAL', cli: {}, secret: { file: true } }),
            visible: z
                .string()
                .default('v')
                .meta({ envName: 'X_VISIBLE', cli: {}, public: { cli: false } }),
            group: z
                .object({
                    inner: z.string().optional().meta({ envName: 'X_GROUP_INNER' }),
                    shown: z
                        .string()
                        .optional()
                        .meta({ envName: 'X_GROUP_SHOWN', public: { env: true } }),
                })
                .meta({ secret: { env: true } }),
        }),
    };

    it('resolves the hidden targets, inheriting from ancestors', () => {
        const hidden = Object.fromEntries(
            collectDefinitions(schema).map(def => [def.path, def.hidden ?? {}])
        );
        expect(hidden).toEqual({
            token: { env: true, cli: true },
            internal: { file: true },
            visible: { cli: true },
            'group.inner': { env: true },
            'group.shown': {},
        });
    });

    it('still reads hidden env vars and flags at runtime', () => {
        expect(
            collect(schema, {
                envSource: { X_TOKEN: 't', X_GROUP_INNER: 'gi' },
                argv: ['--visible', 'cv'],
            })
        ).toEqual({
            app: { token: 't', internal: 'i', visible: 'cv', group: { inner: 'gi' } },
        });
    });

    it('leaves hidden env vars out of the env outputs', () => {
        const file = generateEnvFile(schema);
        const docs = generateEnvMarkdown(collectDefinitions(schema));
        for (const output of [file, docs]) {
            expect(output).not.toContain('X_TOKEN');
            expect(output).not.toContain('X_GROUP_INNER');
            expect(output).toContain('X_INTERNAL');
            expect(output).toContain('X_VISIBLE');
            expect(output).toContain('X_GROUP_SHOWN');
        }
    });

    it('marks hidden flags as hidden options', () => {
        const options = generateConfigCliOptions(schema).options;
        expect(options.map(option => [option.flag, option.hidden === true])).toEqual([
            ['--token', true],
            ['--internal', false],
            ['--visible', true],
        ]);
    });

    it('leaves `file`-hidden fields out of the docs, JSON Schema and types', async () => {
        const reference = Object.values(generateConfigMarkdown(schema)).join('\n');
        expect(reference).toContain('visible');
        expect(reference).not.toContain('internal');

        const jsonSchema = JSON.stringify(await generateConfigJsonSchema(schema));
        expect(jsonSchema).toContain('"visible"');
        expect(jsonSchema).not.toContain('"internal"');

        const types = Object.values(generateConfigTypes(schema)).join('\n');
        expect(types).toContain('visible');
        expect(types).not.toContain('internal');
    });

    it('keeps `secret: true` as a redacted but listed value', () => {
        const redacted = {
            app: z.object({
                key: z.string().default('top-secret').meta({ envName: 'X_KEY', secret: true }),
            }),
        };
        const file = generateEnvFile(redacted);
        expect(file).toContain('X_KEY=');
        expect(file).not.toContain('top-secret');
    });

    it('types only explicitly public env vars on `import.meta.env`', () => {
        const env = generateEnv({
            app: z.object({
                server: z.string().optional().meta({ envName: 'X_SERVER' }),
                browser: z.string().optional().meta({ envName: 'X_BROWSER', public: true }),
                scoped: z
                    .string()
                    .optional()
                    .meta({ envName: 'X_SCOPED', public: { env: true } }),
            }),
        });
        const viteEnv = env.slice(env.indexOf('import.meta.env'));
        expect(viteEnv).toContain('X_BROWSER');
        expect(viteEnv).toContain('X_SCOPED');
        expect(viteEnv).not.toContain('X_SERVER');
    });
});

describe('deprecated `envExpose` / `cliExpose`', () => {
    const schema = {
        app: z.object({
            exposed: z.string().optional().meta({ envExpose: true, cliExpose: true }),
            named: z.string().optional().meta({ envName: 'X_NAMED', envExpose: false }),
            flagged: z.string().optional().meta({ cliFlag: '--flagged', cliExpose: false }),
            group: z
                .object({ inner: z.string().optional().meta({ cli: {} }) })
                .meta({ cliExpose: false }),
        }),
    };

    it('`envExpose: true` opts in a path-named env var and `false` opts out', () => {
        expect(
            collect(schema, {
                envSource: { X_EXPOSED: 'e', X_NAMED: 'n' },
                envPrefix: 'X_',
                sources: ['env'],
            })
        ).toEqual({ app: { exposed: 'e' } });
        const file = generateEnvFile(schema, { envPrefix: 'X_' });
        expect(file).toContain('X_EXPOSED=');
        expect(file).not.toContain('X_NAMED=');
    });

    it('`cliExpose: true` opts in a flag and `false` prunes like `cli: false`', () => {
        expect(flagsOf(schema)).toEqual(['--exposed']);
        expect(
            collect(schema, {
                argv: ['--exposed', 'a', '--flagged', 'b', '--group-inner', 'c'],
                sources: ['cli'],
            })
        ).toEqual({ app: { exposed: 'a' } });
    });
});
