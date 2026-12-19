import { z } from 'zod';

import { changelogWorkflowSettingSchema } from './changelog.js';
import { withEnabled } from './meta.js';
import {
    workflowConfigSchema,
    workflowJobOverrideSchema,
    workflowTokensSchema,
} from './workflow.js';

/**
 * GitHub Actions workflows written to `.github/workflows`. The section is
 * opt-in by presence, and so is every workflow inside it: omit a workflow (or
 * set it to `false`) to leave it unmanaged. `enabled: false` disables the whole
 * section.
 */
export const ciConfigSchema = withEnabled(
    workflowConfigSchema.extend({
        tokens: workflowTokensSchema
            .describe(
                'Shared workflow token overrides applied to every generated workflow ' +
                    '(per-workflow `tokens` win).'
            )
            .optional(),
        jobOverrides: z
            .record(z.string(), workflowJobOverrideSchema)
            .describe(
                'Shared partial job overrides keyed by job id, applied to every generated ' +
                    'workflow that defines that job.'
            )
            .optional(),
        changelog: changelogWorkflowSettingSchema
            .describe(
                'The changelog/version workflow (`changelog.yml`) plus the changelog ' +
                    'pipeline config (versioning, VS Code settings, commitlint).'
            )
            .optional(),
    })
)
    .describe('GitHub Actions workflows to generate (CI, release, issues, changelog, sync).')
    .meta({ id: 'ToolchainCiConfig' });
