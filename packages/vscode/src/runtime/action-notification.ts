import * as vscode from 'vscode';

import { shouldNotifyResult } from '../config/index.js';
import type { CliRunner, PromptAction, PromptActionRunner } from '../types/index.js';

export interface ActionRunnerOptions {
    /** The shared CLI runner, used to cancel a running CLI action. */
    cli: CliRunner;
    /** Whether to show the running notification (the new setting). */
    isEnabled: () => boolean;
}

function formatValue(value: unknown): string {
    if (Array.isArray(value)) return value.length > 0 ? value.join(', ') : '(none)';
    if (typeof value === 'boolean') return value ? 'yes' : 'no';
    if (value === undefined || value === null || value === '') return '(empty)';
    return String(value);
}

/** A compact list of the action's description and resolved prompt values. */
export function describeAction(action: PromptAction, values?: Record<string, unknown>): string {
    const parts: string[] = [];
    if (action.description) parts.push(action.description);
    for (const arg of action.arguments ?? []) {
        const value = values?.[arg.name];
        if (value === undefined) continue;
        parts.push(`${arg.name}: ${formatValue(value)}`);
    }
    return parts.join(' • ');
}

/** Strip the CLI logger frame/colors so short output fits in a notification. */
function cleanActionOutput(value: string): string {
    return value
        .replace(/\x1b\[[0-9;]*m/g, '')
        .replace(/\r/g, '\n')
        .split('\n')
        .map(line => line.trim())
        .filter(line => line.length > 0 && !/^[┌└│]/.test(line))
        .map(line =>
            line
                .replace(/^[●◆]\s*/, '')
                .replace(/^dbx:\s*/, '')
                .trim()
        )
        .filter(Boolean)
        .join('\n');
}

/**
 * Wrap action execution in a cancellable VS Code notification. The progress
 * notification's built-in Cancel button aborts the action's CLI child; the
 * notification closes automatically when the action finishes. Short actions
 * (those not configured to use the terminal) show their captured output as a
 * regular notification after they succeed.
 */
export function createActionRunner({ cli, isEnabled }: ActionRunnerOptions): PromptActionRunner {
    return async (action, values, execute) => {
        const enabled = isEnabled();
        const cancellation = cli.beginAction(action.command);
        if (!cancellation) {
            void vscode.window.showWarningMessage(
                'deltabox: another action is already running; wait for it to finish or cancel it first.'
            );
            return;
        }
        try {
            if (!enabled) {
                await execute();
                return;
            }
            const detail = describeAction(action, values);
            const message = detail ? `${detail}` : 'Cancel to stop.';
            await vscode.window.withProgress(
                {
                    location: vscode.ProgressLocation.Notification,
                    title: `Running action: ${action.label}`,
                    cancellable: true,
                },
                async (progress, token) => {
                    const subscription = token.onCancellationRequested(() => cancellation.cancel());
                    progress.report({ message });
                    try {
                        await execute();
                    } finally {
                        subscription.dispose();
                    }
                    if (token.isCancellationRequested || cancellation.cancelled) {
                        void vscode.window.showWarningMessage(
                            `deltabox: action cancelled: ${action.label}`
                        );
                    }
                }
            );
        } finally {
            cli.endAction(cancellation);
        }
        if (
            enabled &&
            !cancellation.cancelled &&
            !cancellation.failed &&
            shouldNotifyResult(cancellation.commandId)
        ) {
            const output = cleanActionOutput(cancellation.output);
            if (output) {
                const summary = output
                    .split('\n')
                    .map(line => line.trim())
                    .filter(Boolean)
                    .join(' | ');
                const message = summary.length > 1000 ? `${summary.slice(0, 1000)}…` : summary;
                void vscode.window.showInformationMessage(`deltabox: ${action.label}: ${message}`);
            }
        }
    };
}
