/** Yield once so VS Code can paint a tree view's built-in loading state. */
export function yieldToEventLoop(): Promise<void> {
    return new Promise(resolve => setImmediate(resolve));
}
