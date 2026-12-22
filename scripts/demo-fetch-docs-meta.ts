/** Docs metadata for the fetch-docs template demo. */

import type { ConfigDocsMeta } from '@deltabox/toolchain/config';

import { demoRealWorldConfig } from './demo-real-world-config.js';
const graphqlQuery = `mutation ApplyDbxConfig(
  $workspace: String!
  $config: DbxConfigInput!
  $dryRun: Boolean = false
) {
  applyDbxConfig(workspace: $workspace, config: $config, dryRun: $dryRun) {
    synced
    applied {
      section
      files
    }
    warnings {
      section
      message
    }
  }
}`;

const syncSuccess = {
    synced: true,
    applied: [
        { section: 'project', files: ['package.json'] },
        { section: 'ci', files: ['.github/workflows/ci.yml', '.github/workflows/changelog.yml'] },
        { section: 'fmt', files: ['.oxfmtrc.json', 'vite.config.ts'] },
        { section: 'lint', files: ['.oxlintrc.json', 'vite.config.ts'] },
        { section: 'tsconfig', files: ['tsconfig.json', 'tsconfig.workspaces.json'] },
        { section: 'catalogs', files: ['yarn.config.cjs', '.yarnrc.yml'] },
    ],
    warnings: [],
};

export const fetchDocsMeta: ConfigDocsMeta = {
    template: 'fetch-docs',
    title: 'dbx.config',
    summary:
        'Fetch-style GraphQL API reference generated from the toolchain Zod schema extended with demo-only docs metadata. Shows the GraphQL endpoint/query/variables, auth, parameters, per-status response bodies, API versions, multi-language code tabs (curl, fetch, Python) and full real-world configuration examples.',
    apiVersion: 'v3',
    apiVersions: ['v3', 'v3.3'],
    auth: {
        type: 'bearer',
        scheme: 'bearer',
        header: 'Authorization',
        env: 'DBX_TOKEN',
        description: 'Use a deltabox API token with config sync scope.',
    },
    baseUrl: 'https://api.deltabox.studio',
    operationId: 'applyDbxConfig',
    tags: ['Config', 'GraphQL'],
    params: [
        {
            name: 'workspace',
            in: 'graphql',
            type: 'String!',
            required: true,
            description: 'Workspace/project selector passed as a GraphQL variable.',
            example: 'acme-platform',
        },
        {
            name: 'config',
            in: 'graphql',
            type: 'DbxConfigInput!',
            required: true,
            description: 'Full toolchain configuration payload (see full example below).',
        },
        {
            name: 'dryRun',
            in: 'graphql',
            type: 'Boolean',
            required: false,
            default: false,
            description: 'Validate without writing managed files.',
        },
    ],
    graphql: {
        endpoint: 'https://api.deltabox.studio/graphql',
        operationName: 'ApplyDbxConfig',
        query: graphqlQuery,
        variables: {
            workspace: 'acme-platform',
            dryRun: false,
            config: demoRealWorldConfig,
        },
    },
    responses: [
        {
            status: 200,
            description: 'Configuration applied and managed files generated',
            body: { data: { applyDbxConfig: syncSuccess } },
        },
        {
            status: 400,
            description: 'Validation errors in the GraphQL variables/config payload',
            body: {
                errors: [
                    {
                        message: 'Invalid configuration: toolchain.ci.release must be a boolean',
                        path: ['applyDbxConfig', 'config', 'ci', 'release'],
                        extensions: { code: 'BAD_USER_INPUT' },
                    },
                ],
            },
        },
        {
            status: 401,
            description: 'Missing or invalid bearer token',
            body: {
                errors: [{ message: 'Unauthorized', extensions: { code: 'UNAUTHENTICATED' } }],
            },
        },
        {
            status: 429,
            description: 'Rate limit exceeded',
            body: {
                errors: [
                    {
                        message: 'Too many requests; retry after 60s',
                        extensions: { code: 'RATE_LIMITED', retryAfter: 60 },
                    },
                ],
            },
        },
    ],
    examples: {
        fullConfig: { toolchain: demoRealWorldConfig },
        syncResult: { data: { applyDbxConfig: syncSuccess } },
        validationError: {
            errors: [
                {
                    message: 'Invalid configuration: toolchain.ci.release must be a boolean',
                    path: ['applyDbxConfig', 'config', 'ci', 'release'],
                    extensions: { code: 'BAD_USER_INPUT' },
                },
            ],
        },
    },
    links: {
        'String!': 'https://graphql.org/learn/schema/#scalar-types',
        Boolean: 'https://graphql.org/learn/schema/#scalar-types',
        'DbxConfigInput!': '/config/template-demos/config-docs',
    },
    codeExamples: [
        {
            language: 'bash',
            label: 'curl',
            code: `# dbx.config.json contains the full toolchain config (see the Variables
# block above or the Full Config example below).
CONFIG=$(cat dbx.config.json)

QUERY='mutation ApplyDbxConfig($workspace: String!, $config: DbxConfigInput!, $dryRun: Boolean = false) {
  applyDbxConfig(workspace: $workspace, config: $config, dryRun: $dryRun) {
    synced
    applied { section files }
    warnings { section message }
  }
}'

curl --request POST \\
  --url "https://api.deltabox.studio/graphql" \\
  --header "Authorization: Bearer $DBX_TOKEN" \\
  --header "Content-Type: application/json" \\
  --data "{\\"query\\":$(jq -Rs . <<<"$QUERY"),\\"variables\\":{\\"workspace\\":\\"acme-platform\\",\\"dryRun\\":false,\\"config\\":$CONFIG}}"`,
        },
        {
            language: 'ts',
            label: 'TypeScript',
            code: `import config from './dbx.config.json' with { type: 'json' };

const query = \`mutation ApplyDbxConfig(
  $workspace: String!
  $config: DbxConfigInput!
  $dryRun: Boolean = false
) {
  applyDbxConfig(workspace: $workspace, config: $config, dryRun: $dryRun) {
    synced
    applied {
      section
      files
    }
    warnings {
      section
      message
    }
  }
}\`;

const response = await fetch("https://api.deltabox.studio/graphql", {
  method: "POST",
  headers: {
    Authorization: \`Bearer \${process.env.DBX_TOKEN}\`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    query,
    variables: {
      workspace: "acme-platform",
      dryRun: false,
      config: config.toolchain,
    },
  }),
});
const { data, errors } = await response.json();`,
        },
        {
            language: 'python',
            label: 'Python',
            code: `import json, os, requests

with open("dbx.config.json") as file:
    config = json.load(file)["toolchain"]

query = """
mutation ApplyDbxConfig(
  $workspace: String!
  $config: DbxConfigInput!
  $dryRun: Boolean = false
) {
  applyDbxConfig(workspace: $workspace, config: $config, dryRun: $dryRun) {
    synced
    applied {
      section
      files
    }
    warnings {
      section
      message
    }
  }
}
"""

response = requests.post(
    "https://api.deltabox.studio/graphql",
    headers={"Authorization": f"Bearer {os.environ['DBX_TOKEN']}"},
    json={
        "query": query,
        "variables": {
            "workspace": "acme-platform",
            "dryRun": False,
            "config": config,
        },
    },
)
print(response.json())`,
        },
    ],
};
