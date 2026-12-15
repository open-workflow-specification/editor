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

[![FOSSA Status](https://app.fossa.com/api/projects/git%2Bgithub.com%2Fopen-workflow-specification%2Feditor.svg?type=large)](https://app.fossa.com/projects/git%2Bgithub.com%2Fopen-workflow-specification%2Feditor?ref=badge_large)

# editor

The official **vendor-neutral visual editor** for the [Open Workflow Specification](https://github.com/open-workflow-specification/specification).

[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](https://opensource.org/licenses/Apache-2.0)
[![CNCF Sandbox](https://img.shields.io/badge/CNCF-Sandbox-informational)](https://www.cncf.io/projects/serverless-workflow/)
[![FOSSA Status](https://app.fossa.com/api/projects/git%2Bgithub.com%2Fopen-workflow-specification%2Feditor.svg?type=shield)](https://app.fossa.com/projects/git%2Bgithub.com%2Fopen-workflow-specification%2Feditor?ref=badge_shield)

**[Try the editor](https://open-workflow-specification.github.io/editor/latest/)** — the latest released version.

## Overview

This project provides an interactive, visual diagram editor designed to be:

- **Vendor-neutral**: No platform-specific dependencies
- **Embeddable**: Core logic decoupled from platform APIs (VS Code, browser extensions, etc.)
- **Specification-first**: Built around the official Open Workflow Specification

## Prerequisites

To build and run the editor locally, you will need:

- **Node.js**: `^22.22.2 || ^24.15.0 || >=26.0.0` (see [nodejs.org](https://nodejs.org/))
- **pnpm**: `10.32.0` (exact version, enforced by `packageManager` field)

## Getting Started with the Diagram Editor

See the [Getting Started guide](./packages/open-workflow-diagram-editor/README.md#getting-started) for installation and usage instructions for the Open Workflow Diagram Editor React component.

## Building the Project

```bash
# Clone the repository
git clone https://github.com/open-workflow-specification/editor.git
cd editor

# Install dependencies
pnpm install

# Build all packages (development)
pnpm run build:dev

# Or build all packages (production - includes linting and tests)
pnpm run build:prod
```

## Development

### Running Storybook

Storybook provides interactive documentation and examples for the editors. Start
the Storybook for a package from the repository root:

```bash
cd packages/open-workflow-diagram-editor
pnpm start  # Starts Storybook on http://localhost:6006
```

### Running Tests

```bash
cd packages/open-workflow-diagram-editor

# Unit tests (Vitest)
pnpm test

# E2E tests (Playwright)
pnpm test-e2e          # Headless
pnpm test-e2e:ui       # With Playwright UI

# Type checking
pnpm typecheck

# Linting
pnpm lint
```

Before running E2E tests for the first time:

```bash
# From root directory
pnpm playwright:install:ci
```

### Code Quality

```bash
# Format all files
pnpm format

# Check formatting without modifying
pnpm format:check

# Check dependency versions across packages
pnpm dependencies:check

# Fix dependency version mismatches
pnpm dependencies:fix
```

## Repository Structure

```
editor/
├── .github/                    # CI workflows, issue templates, Dependabot config
├── .husky/                     # Git hooks (commit-msg for DCO, pre-commit for linting)
├── adr/                        # Architecture Decision Records
├── packages/                   # Monorepo workspace packages
│   ├── open-workflow-diagram-editor/  # Visual diagram editor
│   ├── dual-editor/            # Combined text and diagram editors
│   ├── text-editor/            # Monaco-based workflow editor
│   ├── language-service/       # Volar language features
│   ├── core/                   # Shared editor types and utilities
│   └── i18n/                   # Internationalization utilities
├── .changeset/                 # Changesets for version management
├── .oxfmtrc.json               # Formatter config (oxfmt)
├── .oxlintrc.json              # Linter config (oxlint)
├── .syncpackrc.json            # Monorepo package version consistency
├── netlify.toml                # Netlify configuration for Storybook previews
├── pnpm-workspace.yaml         # pnpm workspace definition with catalog dependencies
├── tsconfig.base.json          # Shared TypeScript config (strict mode enabled)
└── CONTRIBUTING.md             # Contribution guidelines
```

## Packages

### [@openworkflowspec/diagram-editor](./packages/open-workflow-diagram-editor)

The visual workflow editor component built with:

- **TypeScript** (strict mode)
- **React**
- **[@xyflow/react](https://reactflow.dev/)** for diagram rendering (isolated in `src/react-flow/`)
- **[@openworkflowspec/sdk](https://github.com/open-workflow-specification/sdk-typescript)** (isolated in `src/core/`)
- **[shadcn/ui](https://ui.shadcn.com/)** for UI primitives (with `dec:` Tailwind prefix)
- **[Storybook](https://storybook.js.org/)** for component development
- **[Vitest](https://vitest.dev/)** and **[Playwright](https://playwright.dev/)** for testing

### [@openworkflowspec/text-editor](./packages/text-editor)

Monaco-based JSON/YAML editor with Open Workflow completions, diagnostics, and
CodeLens support. See its README for the required Monaco and language-service
worker setup.

### [@openworkflowspec/dual-editor](./packages/dual-editor)

Combines the text and diagram editors in a resizable, synchronized view.

### [@openworkflowspec/language-service](./packages/language-service)

Volar plugins providing Open Workflow schema support, completions, CodeLenses,
and SDK validation for JSON and YAML.

### [@openworkflowspec/core](./packages/core)

Shared color-mode utilities, color types, and editor palette.

### [@openworkflowspec/i18n](./packages/i18n)

Internationalization utilities used by the diagram editor.

## Technology Stack

- **Language**: [TypeScript](https://www.typescriptlang.org/) with strict mode
- **UI Framework**: [React](https://react.dev/)
- **Diagram Library**: [@xyflow/react](https://reactflow.dev/) (React Flow)
- **Auto Layout**: [ELK.js](https://eclipse.dev/elk/)
- **Workflow SDK**: [@openworkflowspec/sdk](https://github.com/open-workflow-specification/sdk-typescript)
- **UI Components**: [shadcn/ui](https://ui.shadcn.com/) + [Radix UI](https://www.radix-ui.com/)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/)
- **Testing**: [Vitest](https://vitest.dev/), [Playwright](https://playwright.dev/)
- **Linting**: [oxlint](https://oxc.rs/)
- **Formatting**: [oxfmt](https://oxc.rs/)
- **Component Development**: [Storybook](https://storybook.js.org/)
- **Build Tool**: [Vite](https://vite.dev/)
- **Package Manager**: [pnpm](https://pnpm.io/)

## Architecture

The diagram editor maintains strict separation of concerns:

- **SDK Isolation**: SDK integration helpers live under `src/core/` (e.g., `workflowSdk.ts`, `graph.ts`, `taskSubType.ts`, `taskDetails.ts`, `mermaidExport.ts`); other layers may also import SDK types/enums (e.g., `Specification`, `GraphNodeType`) when needed.
- **React Flow Isolation**: React Flow rendering components live in `src/react-flow/` (nodes/edges/diagram); other layers may import `@xyflow/react` types and/or `ReactFlowProvider`.
- **Platform Agnostic**: Core logic decoupled from platform-specific APIs
- **Embeddable**: Designed for integration into VS Code, web apps, and browser extensions

See [adr/](./adr/) for Architecture Decision Records.

## Contributing

We welcome contributions! Please see [CONTRIBUTING.md](./CONTRIBUTING.md) for details on:

- Setting up your development environment
- Coding standards and best practices
- Testing requirements
- Pull request process
- DCO sign-off requirements (required for all commits)

### DCO Sign-off

As a CNCF project, all commits must include a `Signed-off-by` line:

```bash
git commit -s -m "Your commit message"
```

The `commit-msg` hook will automatically verify DCO compliance.

## Continuous Integration

- **Automated Testing**: All PRs run linting, type checking, unit tests, and E2E tests
- **Netlify Previews**: Netlify publishes package previews for all pull requests
- **GitHub Pages**: Each released version is published to [open-workflow-specification.github.io/editor/latest/](https://open-workflow-specification.github.io/editor/latest/), built from its git tag. Unlike the Netlify previews, this only ever shows what has been released to npm
- **Dependency Updates**: Automated via Dependabot
- **License Header Checks**: Apache 2.0 headers verified on all source files

## Release Process

This project uses [Changesets](https://github.com/changesets/changesets) for version management:

```bash
# Create a changeset when making package changes
pnpm changeset

# Or compare against upstream explicitly
# add upstream remote, if you don't have it already
git remote add upstream https://github.com/open-workflow-specification/editor.git

pnpm changeset --since upstream/main
```

See [RELEASE_PROCESS.md](./RELEASE_PROCESS.md) for details.

## Community

- **Slack**: Join [#open-workflow](https://cloud-native.slack.com/archives/C06PYFT9HTZ) on [CNCF Slack](https://slack.cncf.io/)
- **Issues**: [GitHub Issues](https://github.com/open-workflow-specification/editor/issues)
- **Discussions**: [GitHub Discussions](https://github.com/open-workflow-specification/editor/discussions)

## License

This project is licensed under the [Apache License 2.0](LICENSE).

### elkjs is used under EPL-2.0, not GPL

[elkjs](https://github.com/kieler/elkjs), used for automatic graph layout, is dual-licensed
`EPL-2.0 OR GPL-3.0-or-later`. `OR` means the recipient chooses, and **this project uses elkjs
under the Eclipse Public License 2.0**.

## Related Projects

- [Open Workflow Specification](https://github.com/open-workflow-specification/specification)
- [Open Workflow SDK (TypeScript)](https://github.com/open-workflow-specification/sdk-typescript)
