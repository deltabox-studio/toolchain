import fs from 'node:fs';
import { basename, dirname, resolve, isAbsolute } from 'node:path';

import type { MergeDeep } from 'type-fest';

import { getExtensionBaseConstants } from '../../../constants/index.js';
import type { IExtensionPackageJson, WriteJsonOptions } from '../../../types/index.js';
import {
    type ExtensionManifestBuilderConfig,
    type ExtensionManifestBuilderOptions,
    type ExtensionManifestBuilderSetOptions,
    type ExtensionManifestContext,
    type ExtensionManifestContextMeta,
    type ExtensionManifestContextBase,
    type IExtensionManifestBase,
    type ExtensionManifestContextGetPackageJsonOptions,
} from '../../../types/manifest/builder.js';
import { getJson, writeJson } from '../../../utils/fs.js';
import { deepMerge } from '../../../utils/objects.js';

export abstract class ExtensionManifestBuilderBase<
    Options extends ExtensionManifestBuilderOptions,
    ContextMeta extends ExtensionManifestContextMeta,
    Context extends ExtensionManifestContext<Options, ContextMeta>,
    ExtraOptions = {},
> implements IExtensionManifestBase<Options, ContextMeta, Context, ExtraOptions> {
    readonly ctx: Context;
    readonly name: Context['constants']['EXTENSION_NAME'];
    readonly displayName: Context['constants']['EXTENSION_DISPLAY_NAME'];
    readonly publisher: Context['constants']['EXTENSION_PUBLISHER'];
    readonly version: Options['version'];
    readonly engines: Options['engines'];

    options: ExtensionManifestBuilderConfig<
        Omit<Options, keyof ExtensionManifestContextBase>,
        ContextMeta,
        Context,
        ExtraOptions
    >;

    constructor(options: Options);
    constructor(options: Options) {
        const {
            cwd: _cwd = process.cwd(),
            pkgJsonFilename = 'package.json',
            // These scope the generated identifiers but are not VS Code
            // manifest fields, so they must not be written to package.json.
            scope: _scope,
            viewContainerId: _viewContainerId,
            ...opts
        } = options;

        const constants = getExtensionBaseConstants<Options>(options);

        this.ctx = {
            cwd: _cwd,
            pkgJsonFilename,
            constants,
            meta: {
                viewContainerIds: [],
                viewIds: [],
                commandIds: [],
                viewContainerIdsShort: [],
                viewIdsShort: [],
                commandIdsShort: [],
                viewContainerMappedIds: {},
                viewMappedIds: {},
                commandMappedIds: {},
                viewContainerMappedIdsInverted: {},
                viewMappedIdsInverted: {},
                commandMappedIdsInverted: {},
            },
        } as unknown as Context;

        this.name = this.ctx.constants.EXTENSION_NAME;
        this.displayName = this.ctx.constants.EXTENSION_DISPLAY_NAME;
        this.publisher = this.ctx.constants.EXTENSION_PUBLISHER;

        this.version = opts.version;
        this.engines = opts.engines;

        this.options = {
            ...opts,
            name: this.name,
            displayName: this.displayName,
            publisher: this.publisher,
        } as any;
    }

    protected resolveOptions<T extends Record<string, any>>(
        this: this,
        options: ExtensionManifestBuilderSetOptions<this, T>
    ): T {
        return typeof options === 'function' ? options(this) : options;
    }

    protected extendWithExtraOptions<
        T,
        TContextMeta extends ExtensionManifestContextMeta = ContextMeta,
    >(this: this, value: T) {
        return this.extendOptions<
            typeof this,
            T,
            'options',
            typeof this,
            ExtensionManifestBuilderBase<
                Options,
                TContextMeta,
                ExtensionManifestContext<Options, TContextMeta>,
                MergeDeep<ExtraOptions, T>
            >
        >(this, deepMerge(this.options as any, value as any), 'options');
    }

    protected extendWithExtraNestedOptions<
        T,
        K extends keyof this['options'] | (string & {}),
        TContextMeta extends ExtensionManifestContextMeta = ContextMeta,
    >(this: this, value: T, key: K) {
        return this.extendOptions<
            typeof this.options,
            T,
            typeof key,
            typeof this,
            ExtensionManifestBuilderBase<
                Options,
                TContextMeta,
                ExtensionManifestContext<Options, TContextMeta>,
                MergeDeep<
                    ExtraOptions,
                    {
                        [P in K]: T;
                    }
                >
            >
        >(this.options, deepMerge((this.options as any)[key], value as any), key);
    }

    protected extendWithFunction<
        Instance,
        FuncName extends string,
        Func extends (...args: any[]) => unknown,
        R = this & Instance & { [P in FuncName]: Func },
    >(this: this, instance: Instance, funcName: FuncName, func: Func): R {
        return this.extendMember<Func, FuncName, Instance, R>(instance, func, funcName);
    }

    protected extendOptions<
        Target,
        T,
        K extends keyof Target | (string & {}),
        Instance = ExtensionManifestBuilderBase<Options, ContextMeta, Context, ExtraOptions>,
        R = this & Instance & { [P in K]: T },
    >(this: this, target: Target, value: T, key: K): R {
        if (!target) {
            throw new Error(`Cannot extend option '${key as any}' for an undefined target.`);
        }
        Object.defineProperty(target, key, {
            value,
            configurable: true,
            writable: true,
            enumerable: true,
        });
        return this as any;
    }

    protected extendMember<
        T,
        K extends keyof this | (string & {}),
        Target = this,
        R = Target & { [P in K]: T },
    >(this: this, target: Target, value: T, key: K): R {
        return new Proxy(target as object, {
            get(t, p, receiver) {
                const v = p === key ? value : Reflect.get(t, p, receiver);
                return typeof v === 'function' ? v.bind(receiver) : v;
            },
        }) as R;
    }

    getJSON<T extends Record<string, any> = IExtensionPackageJson>(
        options?: ExtensionManifestContextGetPackageJsonOptions
    ) {
        return getJson<T>(
            resolve(options?.cwd || this.ctx.cwd, options?.filename || this.ctx.pkgJsonFilename)
        );
    }

    updateJSON<T extends Record<string, any>>(
        this: this,
        path: string,
        data: T,
        options?: WriteJsonOptions & {
            cwd?: string;
            mergeDepth?: 'top-level' | 'deep';
        }
    ) {
        const { cwd = this.ctx.cwd, mergeDepth = 'top-level', ...writeOptions } = options ?? {};

        const isAbsolutePath = isAbsolute(path);
        const fullPath = isAbsolutePath ? path : resolve(cwd, path);

        const pkg = fs.existsSync(fullPath)
            ? this.getJSON({
                  cwd: dirname(fullPath),
                  filename: basename(fullPath),
              })
            : {
                  indent: writeOptions?.indent || 2,
                  data: {} as IExtensionPackageJson,
                  content: '',
              };

        switch (mergeDepth) {
            case 'deep':
                pkg.data = deepMerge(pkg.data, data);
                break;
            default:
                for (const k in data) {
                    if (data[k] === undefined) continue;
                    pkg.data[k] = data[k];
                }
                break;
        }

        return this.applyJSON(fullPath, pkg.data as typeof pkg.data & T, {
            ...writeOptions,
            indent: writeOptions?.indent || pkg.indent,
        });
    }

    applyJSON<T extends Record<string, any>>(
        path: string,
        data: T,
        options?: WriteJsonOptions & { cwd?: string }
    ) {
        const { cwd = this.ctx.cwd, ...writeOptions } = options ?? {};

        const isAbsolutePath = isAbsolute(path);
        const fullPath = isAbsolutePath ? path : resolve(cwd, path);

        return writeJson(fullPath, data, writeOptions);
    }
}
