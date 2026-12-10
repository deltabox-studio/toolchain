import type {
    ExtensionCommandId,
    ExtensionCommandIdShort,
    ExtensionCommandTitle,
} from './commands.js';
import type { ExtensionMenuCommandId, ExtensionMenuCommandIdShort } from './menus.js';

/**
 * VS Code built-in commands this extension invokes directly. Keeping them in a
 * closed union makes `executeCommand` / `command` typo-checked while still
 * allowing the workbench commands the UI genuinely needs.
 */
export type BuiltinCommandId =
    | 'revealInExplorer'
    | 'setContext'
    | 'vscode.open'
    | 'workbench.action.openSettings';

/** Every command id the extension is allowed to execute or reference. */
export type CommandId = ExtensionCommandId | ExtensionMenuCommandId | BuiltinCommandId;

/** Every shorthand command id the extension is allowed to execute or reference. */
export type CommandIdShort = ExtensionCommandIdShort | ExtensionMenuCommandIdShort;

declare module 'vscode' {
    export namespace commands {
        /**
         * Registers a command that can be invoked via a keyboard shortcut,
         * a menu item, an action, or directly.
         *
         * Registering a command with an existing command identifier twice
         * will cause an error.
         *
         * @param command A unique identifier for the command.
         * @param callback A command handler function.
         * @param thisArg The `this` context used when invoking the handler function.
         * @returns Disposable which unregisters this command on disposal.
         */
        export function registerCommand<T extends ExtensionCommandId>(
            command: T,
            callback: (...args: any[]) => any,
            thisArg?: any
        ): Disposable;

        /**
         * Registers a text editor command that can be invoked via a keyboard shortcut,
         * a menu item, an action, or directly.
         *
         * Text editor commands are different from ordinary {@link commands.registerCommand commands} as
         * they only execute when there is an active editor when the command is called. Also, the
         * command handler of an editor command has access to the active editor and to an
         * {@link TextEditorEdit edit}-builder. Note that the edit-builder is only valid while the
         * callback executes.
         *
         * @param command A unique identifier for the command.
         * @param callback A command handler function with access to an {@link TextEditor editor} and an {@link TextEditorEdit edit}.
         * @param thisArg The `this` context used when invoking the handler function.
         * @returns Disposable which unregisters this command on disposal.
         */
        export function registerTextEditorCommand<T extends ExtensionCommandId>(
            command: T,
            callback: (textEditor: TextEditor, edit: TextEditorEdit, ...args: any[]) => void,
            thisArg?: any
        ): Disposable;

        /**
         * Executes the command denoted by the given command identifier.
         *
         * * *Note 1:* When executing an editor command not all types are allowed to
         * be passed as arguments. Allowed are the primitive types `string`, `boolean`,
         * `number`, `undefined`, and `null`, as well as {@linkcode Position}, {@linkcode Range}, {@linkcode Uri} and {@linkcode Location}.
         * * *Note 2:* There are no restrictions when executing commands that have been contributed
         * by extensions.
         *
         * @param command Identifier of the command to execute.
         * @param rest Parameters passed to the command function.
         * @returns A thenable that resolves to the returned value of the given command. Returns `undefined` when
         * the command handler function doesn't return anything.
         */
        export function executeCommand<T = unknown, C extends CommandId = CommandId>(
            command: C,
            ...rest: any[]
        ): Thenable<T>;
    }

    /**
     * Represents a reference to a command. Provides a title which
     * will be used to represent a command in the UI and, optionally,
     * an array of arguments which will be passed to the command handler
     * function when invoked.
     */
    export interface Command<T extends CommandId = CommandId> {
        /**
         * Title of the command, like `save`.
         */
        /// @ts-expect-error
        title: ExtensionCommandTitle<T>;

        /**
         * The identifier of the actual command handler.
         * @see {@link commands.registerCommand}
         */
        /// @ts-expect-error
        command: T;
    }
}
