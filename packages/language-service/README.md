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

It combines schema, Open Workflow-specific completion and CodeLens plugins, and
SDK validation for JSON documents.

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

### `createSdkValidationPlugin(language)`

Creates the Open Workflow SDK validation plugin for `"json"` or `"yaml"`.
The default JSON and YAML plugin arrays include it. Consumers assembling a
custom plugin list should include this plugin if they want SDK validation.
It reports SDK lifecycle-hook errors (such as duplicate task names and
unsupported DSL versions) that are not covered by schema validation. The SDK
validator stops at its first hook failure, so this plugin reports at most one
such failure at a time and only after the document passes schema validation.

## Building a language service

The package exports Volar's `createLanguageService` function and related types
alongside the Open Workflow plugins. A host supplies its Volar environment,
documents, and plugin list.

See the [Volar language service API](https://volarjs.dev/) for the environment
and document lifecycle required by a host. The Text Editor package includes
the Monaco integration and worker setup for browser applications.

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
