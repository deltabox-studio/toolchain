---
title: Environment variables
outline: [2, 3]
---

# Environment variables

Env vars are opt-in: a schema field is read from one only when its meta sets
`envName`, `envAliases` or `envPath`. `secret: { env: true }` keeps one out of
this list (see the
[Config Generator](/guide/config-generator/describe-a-scope#env-vars-and-cli-flags-are-opt-in)).

No environment-backed toolchain settings are declared.
