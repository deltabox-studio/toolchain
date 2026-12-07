/** A complete vendor workflow setting (GitHub, GitLab or Azure). */
export interface VendorWorkflowConfig {
    provider: 'github' | 'gitlab' | 'azure';
    workflow: Record<string, unknown>;
    filename?: string;
    dir?: string;
    setup?: boolean;
    enabled?: boolean;
}
