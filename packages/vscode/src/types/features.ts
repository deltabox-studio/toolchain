/** Dependencies for the MCP/skill install commands. */
export interface McpCommandsDeps {
    runCli: (cwd: string, args: string[]) => Promise<number>;
}

export interface McpCommands {
    /** Install the dbx MCP server + skill into an AI harness/editor. */
    installMcp(cwd?: string): Promise<void>;
    /** Install the official dbx docs skill into an AI harness/editor. */
    installSkills(cwd?: string): Promise<void>;
}

/** Dependencies for the Vite+ command runner. */
export interface ViteCommandsDeps {
    /** Scaffold a new Vite+ project (the interactive `vp create`). */
    createViteProject: (cwd?: string) => Promise<void>;
}
