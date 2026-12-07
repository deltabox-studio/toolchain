import type { ToolchainOxlintConfig } from '../types/tooling.js';
import type { DeepReadonly } from '../types/utility.js';
import { deepMerge } from '../utils/object-utils.js';
import { DEFAULT_IGNORE_PATTERNS } from './ignore.js';

/** Common paths linters should leave alone. */
export const DEFAULT_LINT_IGNORE_PATTERNS = [
    ...DEFAULT_IGNORE_PATTERNS,
    '**/.nuxt/**',
    '**/.svelte-kit/**',
    '**/*.min.*',
] as const;

/**
 * The Oxlint options used when `vite.lint` is `true`, and the base an options
 * object is merged over. Framework/a11y rules are disabled by default (opt in
 * per project); the remaining rules are non-blocking warnings.
 */
export const DEFAULT_LINT_RULES = {
    ignorePatterns: [...DEFAULT_LINT_IGNORE_PATTERNS],
    rules: {
        'jsx-a11y/alt-text': 'off',
        'jsx-a11y/aria-props': 'off',
        'jsx-a11y/click-events-have-key-events': 'off',
        'react/button-has-type': 'off',
        'react/react-in-jsx-scope': 'off',
        'react/exhaustive-deps': 'off',
        'typescript/no-empty-object-type': 'off',
        'typescript/no-explicit-any': 'off',
        'typescript/no-non-null-assertion': 'off',
        'typescript/no-useless-empty-export': 'off',
        eqeqeq: 'warn',
        'import/no-duplicates': 'warn',
        'no-alert': 'warn',
        'no-case-declarations': 'off',
        'no-console': 'off',
        'no-constant-condition': 'off',
        'no-control-regex': 'off',
        'no-debugger': 'warn',
        'no-inner-declarations': 'off',
        'no-return-assign': 'off',
        'no-unused-vars': 'warn',
        'no-useless-escape': 'off',
        'no-var': 'warn',
        'prefer-const': 'warn',
        'prefer-exponentiation-operator': 'off',
        'prefer-template': 'off',
    },
} as const satisfies DeepReadonly<ToolchainOxlintConfig>;

/** Merge an Oxlint patch over the shared defaults, unioning ignore patterns. */
export function mergeLintDefaults(
    overrides: Record<string, unknown> = {}
): Record<string, unknown> {
    const out = deepMerge<Record<string, unknown>>(
        DEFAULT_LINT_RULES as unknown as Record<string, unknown>,
        overrides
    );
    const baseIgnores = Array.isArray(DEFAULT_LINT_RULES.ignorePatterns)
        ? DEFAULT_LINT_RULES.ignorePatterns
        : [];
    const overrideIgnores = Array.isArray(overrides.ignorePatterns)
        ? (overrides.ignorePatterns as string[])
        : [];
    if (baseIgnores.length > 0 || overrideIgnores.length > 0) {
        out.ignorePatterns = [...new Set([...baseIgnores, ...overrideIgnores])];
    }
    return out;
}
