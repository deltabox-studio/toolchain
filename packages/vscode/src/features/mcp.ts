import * as vscode from 'vscode';

import { captureCli, workspaceRoots } from '../cli/index.js';

interface McpAgent {
    id: string;
    name: string;
    description: string;
}

export interface McpCommandsDeps {
    runCli: (cwd: string, args: string[]) => Promise<number>;
}

export interface McpCommands {
    /** Install the dbx MCP server + skill into an AI harness/editor. */
    installMcp(cwd?: string): Promise<void>;
    /** Install the official dbx docs skill into an AI harness/editor. */
    installSkills(cwd?: string): Promise<void>;
}

/** The installable MCP/skill agents from `dbx mcp:list --json`. */
async function loadMcpAgents(root: string): Promise<McpAgent[]> {
    const listed = await captureCli(root, ['mcp:list', '--json']);
    try {
        const parsed = JSON.parse(listed.stdout) as unknown;
        return Array.isArray(parsed) ? (parsed as McpAgent[]) : [];
    } catch {
        return [];
    }
}

/** Prompt for the install scope. */
async function pickScope(): Promise<'project' | 'global' | undefined> {
    return (
        await vscode.window.showQuickPick(
            [
                {
                    label: 'Project',
                    description: 'Write the config into this workspace.',
                    value: 'project' as const,
                },
                {
                    label: 'Global',
                    description: 'Write the config into your user profile.',
                    value: 'global' as const,
                },
            ],
            { placeHolder: 'Install scope?' }
        )
    )?.value;
}

export function createMcpCommands({ runCli }: McpCommandsDeps): McpCommands {
    const installMcp = async (cwd?: string): Promise<void> => {
        const root = cwd ?? workspaceRoots()[0];
        if (!root) {
            vscode.window.showWarningMessage('deltabox: open a workspace folder first.');
            return;
        }
        const providers = await loadMcpAgents(root);
        if (providers.length === 0) {
            vscode.window.showWarningMessage('deltabox: the MCP providers could not be loaded.');
            return;
        }
        const provider = await vscode.window.showQuickPick(
            providers.map(entry => ({
                label: entry.name,
                description: entry.id,
                detail: entry.description,
                id: entry.id,
            })),
            {
                placeHolder: 'Install the dbx MCP server for which client?',
                matchOnDescription: true,
            }
        );
        if (!provider) return;
        const scope = await pickScope();
        if (!scope) return;
        const args = ['mcp:install', '--provider', provider.id, '--scope', scope];
        if ((await runCli(root, args)) === 0) {
            vscode.window.showInformationMessage(
                `deltabox: MCP + skill installed for ${provider.label} (${scope}).`
            );
        }
    };

    const installSkills = async (cwd?: string): Promise<void> => {
        const root = cwd ?? workspaceRoots()[0];
        if (!root) {
            vscode.window.showWarningMessage('deltabox: open a workspace folder first.');
            return;
        }
        const providers = await loadMcpAgents(root);
        if (providers.length === 0) {
            vscode.window.showWarningMessage('deltabox: the skill agents could not be loaded.');
            return;
        }
        const provider = await vscode.window.showQuickPick(
            providers.map(entry => ({
                label: entry.name,
                description: entry.id,
                detail: entry.description,
                id: entry.id,
            })),
            {
                placeHolder: 'Install the official dbx skill for which client?',
                matchOnDescription: true,
            }
        );
        if (!provider) return;
        const scope = await pickScope();
        if (!scope) return;
        const args = ['skills', '--official', '--provider', provider.id, '--scope', scope];
        if ((await runCli(root, args)) === 0) {
            vscode.window.showInformationMessage(
                `deltabox: official skill installed for ${provider.label} (${scope}).`
            );
        }
    };

    return { installMcp, installSkills };
}
