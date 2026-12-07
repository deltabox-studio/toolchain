/**
 * Webview templates are imported as text at module scope. The extension pack
 * build maps `.html` to rolldown's `text` loader (see `packages/vscode/vite.config.ts`).
 */
declare module '*.html' {
    const content: string;
    export default content;
}
