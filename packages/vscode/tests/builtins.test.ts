import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';

const { captureCli } = vi.hoisted(() => ({ captureCli: vi.fn() }));

vi.mock('vscode', () => ({}));
vi.mock('../src/cli/index.js', () => ({ captureCli }));

import {
    BUILTIN_PROVIDERS,
    BUILTIN_TEMPLATES,
    withBuiltinProviders,
    withBuiltinTemplates,
} from '../src/core/builtins.js';
import { loadProviders } from '../src/views/providers.js';
import { loadTemplates } from '../src/views/templates.js';

beforeEach(() => captureCli.mockReset());

describe('builtin providers', () => {
    it('always exposes Vite+ with its commands', () => {
        const vite = BUILTIN_PROVIDERS.find(provider => provider.id === 'vite-plus');
        expect(vite).toBeDefined();
        expect(vite?.commands.length).toBeGreaterThan(0);
        expect(vite?.commands.map(command => command.name)).toContain('vite dev');
    });

    it('lets CLI descriptors win and fills missing builtins', () => {
        const merged = withBuiltinProviders([
            { id: 'vite-plus', name: 'Override', commands: [] },
            { id: 'custom', name: 'Custom', commands: [] },
        ]);
        expect(merged[0]?.id).toBe('vite-plus');
        expect(merged[0]?.name).toBe('Override');
        expect(merged.some(provider => provider.id === 'custom')).toBe(true);
        expect(merged.filter(provider => provider.id === 'vite-plus')).toHaveLength(1);
    });

    it('falls back to the builtins when the CLI fails', async () => {
        captureCli.mockResolvedValueOnce({ code: 1, stdout: '', stderr: 'failed' });
        const providers = await loadProviders('C:/project');
        expect(providers.some(provider => provider.id === 'vite-plus')).toBe(true);
    });

    it('merges the builtins with a successful CLI list', async () => {
        captureCli.mockResolvedValueOnce({
            code: 0,
            stdout: JSON.stringify([{ id: 'custom', name: 'Custom', commands: [] }]),
            stderr: '',
        });
        const providers = await loadProviders('C:/project');
        expect(providers.map(provider => provider.id)).toEqual(['custom', 'vite-plus']);
    });
});

describe('builtin templates', () => {
    it('includes the offline and Vite+ builtins', () => {
        const ids = BUILTIN_TEMPLATES.map(template => template.id);
        expect(ids).toEqual(
            expect.arrayContaining([
                'project',
                'application',
                'monorepo',
                'workspace',
                'vite-plus',
                'vite-plus-application',
            ])
        );
    });

    it('describes the fallback templates without stale tools', () => {
        for (const template of BUILTIN_TEMPLATES) {
            expect(template.description ?? '').not.toContain('tsdown');
        }
    });

    it('lets CLI descriptors win and fills missing builtins', () => {
        const merged = withBuiltinTemplates([
            { id: 'project', name: 'Override' },
            { id: 'local', name: 'Local' },
        ]);
        expect(merged[0]?.name).toBe('Override');
        expect(merged.some(template => template.id === 'local')).toBe(true);
        expect(merged.filter(template => template.id === 'project')).toHaveLength(1);
    });

    it('falls back to the builtins when the CLI fails', async () => {
        captureCli.mockResolvedValueOnce({ code: 1, stdout: '', stderr: 'failed' });
        const templates = await loadTemplates('C:/project');
        expect(templates.some(template => template.id === 'project')).toBe(true);
    });

    it('merges the builtins with a successful CLI list', async () => {
        captureCli.mockResolvedValueOnce({
            code: 0,
            stdout: JSON.stringify([{ id: 'local', name: 'Local', kind: 'folder' }]),
            stderr: '',
        });
        const templates = await loadTemplates('C:/project');
        expect(templates[0]?.id).toBe('local');
        expect(templates.some(template => template.id === 'local')).toBe(true);
    });
});
