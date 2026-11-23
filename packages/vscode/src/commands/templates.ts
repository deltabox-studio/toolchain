import * as vscode from 'vscode';

import { captureCli, workspaceRoots } from '../cli/index.js';
import { pickPaged, vscodePromptHost } from '../views/prompt.js';
import { loadTemplates, type Template } from '../views/templates.js';

export interface TemplateCommandDeps {
    output: vscode.OutputChannel;
}

export interface TemplateCommands {
    /** Show a template's descriptor (`dbx template:info --json`) in the output. */
    showTemplateInfo(node?: Template): Promise<void>;
}

export function createTemplateCommands({ output }: TemplateCommandDeps): TemplateCommands {
    const showTemplateInfo = async (node?: Template): Promise<void> => {
        const root = workspaceRoots()[0];
        if (!root) {
            vscode.window.showWarningMessage('deltabox: open a workspace folder first.');
            return;
        }
        let template = node;
        if (!template) {
            const listed = await loadTemplates(root);
            if (listed.length === 0) {
                vscode.window.showWarningMessage('deltabox: no templates found.');
                return;
            }
            template = await pickPaged(
                vscodePromptHost(),
                'Which template should be inspected?',
                listed.map(candidate => ({
                    label: candidate.name || candidate.id,
                    description: candidate.id,
                    detail: [
                        candidate.kind,
                        candidate.online ? 'online' : 'offline',
                        candidate.type,
                    ]
                        .filter(Boolean)
                        .join(' \u00b7 '),
                    value: candidate,
                }))
            );
            if (!template) return;
        }
        const args = ['template:info', template.id, '--json', '--cwd', root];
        // Online-only templates are not part of the offline registry, so the
        // lookup must opt in to remote sources or it reports them as unknown.
        if (template.online) args.push('--online');
        const result = await captureCli(root, args);
        output.appendLine(`\n> dbx template:info ${template.id}`);
        output.append(result.stdout || result.stderr);
        output.show();
    };

    return { showTemplateInfo };
}
