<!--
   Copyright 2021-Present The Open Workflow Specification Authors

   Licensed under the Apache License, Version 2.0 (the "License");
   you may not use this file except in compliance with the License.
   You may obtain a copy of the License at

   http://www.apache.org/licenses/LICENSE-2.0

   Unless required by applicable law or agreed to in writing, software
   distributed under the License is distributed on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   See the License for the specific language governing permissions and
   limitations under the License.
-->

# @openworkflowspec/language-service

Language service foundation for the Open Workflow Specification, built on [Volar](https://volarjs.dev/).

The package provides the common infrastructure for Open Workflow language features.

## Architecture

Volar-specific code is isolated under `src/volar/`. Imports from `@volar/*` and `volar-service-*` outside this directory are prevented by Oxlint.

```text
src/
├── samples/               (OWS sample documents)
├── utils.ts               (shared OWS utilities)
└── volar/                 (Volar adapters)
```

## API

### `createJsonLanguageServicePlugins()`

Creates the default set of Volar `LanguageServicePlugin`s for Open Workflow JSON support.

It combines the schema, completion, and CodeLens plugins provided by this package.

```ts
import { createJsonLanguageServicePlugins } from "@openworkflowspec/language-service";

const plugins = createJsonLanguageServicePlugins();
```

### `createJsonSchemaLanguageServicePlugin()`

Creates the JSON language service plugin based on `volar-service-json` and the Open Workflow schema.

### `createJsonCompletionsPlugin()`

Creates the Open Workflow-specific JSON completion plugin.

### `createJsonCodeLensesPlugin()`

Creates the Open Workflow JSON CodeLens plugin.

### `createYamlLanguageServicePlugins()`

Creates the default set of Volar `LanguageServicePlugin`s for Open Workflow YAML support.

It combines the schema, completion, and CodeLens plugins provided by this package.

```ts
import { createYamlLanguageServicePlugins } from "@openworkflowspec/language-service";

const plugins = createYamlLanguageServicePlugins();
```

### `createYamlSchemaLanguageServicePlugin()`

Creates the YAML language service plugin based on `volar-service-yaml` and the Open Workflow schema. It provides schema completions, validation, and hover. The native YAML CodeLenses are disabled.

### `createYamlCompletionsPlugin()`

Creates the Open Workflow-specific YAML completion plugin.

### `createYamlCodeLensesPlugin()`

Creates the Open Workflow YAML CodeLens plugin.

When the document is empty, the CodeLens opens the text editor's searchable workflow template picker. The package exports `WORKFLOW_TEMPLATES`, containing Hello World and nine curated examples for common workflow patterns.

## Development

```bash
# Run unit tests
pnpm test

# Linting
pnpm lint

# Build package (development)
pnpm run build:dev

# Build package (production - includes linting and tests)
pnpm run build:prod
```
