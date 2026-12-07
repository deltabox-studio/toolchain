/** The default Home quick actions (command shorthands resolved per stable/dev). */
type HomeQuickActionDefault = {
    title: string;
    command: string;
    variant: 'primary' | 'secondary';
};

/**
 * The command shorthands are checked against `ExtensionCommandIdShort` where
 * these defaults are consumed (`views/home-actions.ts`) to avoid a type cycle
 * with the manifest that supplies the command ids.
 */
export const DEFAULT_HOME_QUICK_ACTIONS = [
    { title: 'Add provider...', command: 'providers.add', variant: 'secondary' },
    { title: 'Add template...', command: 'templateAdd', variant: 'secondary' },
    { title: 'Check sync', command: 'syncCheck', variant: 'secondary' },
    { title: 'Sync tsconfig', command: 'syncTsconfig', variant: 'secondary' },
    { title: 'Format project', command: 'fmt', variant: 'secondary' },
    { title: 'Lint project', command: 'lint', variant: 'secondary' },
    { title: 'Refresh projects', command: 'refresh', variant: 'secondary' },
    { title: 'Migrate tooling...', command: 'migrate', variant: 'secondary' },
    { title: 'Install MCP...', command: 'installMcp', variant: 'secondary' },
    { title: 'Install skill...', command: 'installSkills', variant: 'secondary' },
] as const satisfies readonly HomeQuickActionDefault[];
