# @openworkflowspec/language-service

## 2.0.0

No changes in this release.

## 1.2.0

### Minor Changes

- [#376](https://github.com/open-workflow-specification/editor/pull/376) [`0a2834b`](https://github.com/open-workflow-specification/editor/commit/0a2834b2592fd7a26677aa99679f54e81f0d3319) Thanks [@fantonangeli](https://github.com/fantonangeli)! - Create the language service package foundation

- [#434](https://github.com/open-workflow-specification/editor/pull/434) [`f18489d`](https://github.com/open-workflow-specification/editor/commit/f18489d82de6f5c45b63d7779c580433dc27b1c0) Thanks [@fantonangeli](https://github.com/fantonangeli)! - Add JSON language service plugins foundation for Open Workflow Spec

- [#581](https://github.com/open-workflow-specification/editor/pull/581) [`568b86b`](https://github.com/open-workflow-specification/editor/commit/568b86b723d6d05e8ea2842cf3d43efd55e05495) Thanks [@lornakelly](https://github.com/lornakelly)! - YAML field suggestions list an object's missing required fields first, marked "required".
  YAML field suggestions no longer insert an extra blank line.

- [#576](https://github.com/open-workflow-specification/editor/pull/576) [`e89a057`](https://github.com/open-workflow-specification/editor/commit/e89a057bf79a247103b614ca9495ee4e275c66dd) Thanks [@lornakelly](https://github.com/lornakelly)! - Report the SDK's validation rules that the schema can't express, so the text editor agrees with the diagram.

- [#578](https://github.com/open-workflow-specification/editor/pull/578) [`28b67bf`](https://github.com/open-workflow-specification/editor/commit/28b67bf9481c8ebe0c775d69239bf3085b9435ca) Thanks [@lornakelly](https://github.com/lornakelly)! - When choosing a new task's type, completions list the task types first (`call`, `do`, `emit`…), then the fields every task can have (`if`, `input`, `then`…), instead of all of them mixed alphabetically

- [#579](https://github.com/open-workflow-specification/editor/pull/579) [`7103cf7`](https://github.com/open-workflow-specification/editor/commit/7103cf7e1cafcc29726691a22065d933b817a6d8) Thanks [@lornakelly](https://github.com/lornakelly)! - Improve YAML key completion and indentation after list-item keys.

- [#522](https://github.com/open-workflow-specification/editor/pull/522) [`b4503a6`](https://github.com/open-workflow-specification/editor/commit/b4503a61f3e49932d92afde519c5f74d1d90e3fd) Thanks [@fantonangeli](https://github.com/fantonangeli)! - Add YAML language support via `volar-service-yaml` with: schema completions, diagnostics, Hello World completion and CodeLens.

### Patch Changes

- [#580](https://github.com/open-workflow-specification/editor/pull/580) [`055d3ac`](https://github.com/open-workflow-specification/editor/commit/055d3ac6802d8e87154186bdfe717cfc4d260c8e) Thanks [@fantonangeli](https://github.com/fantonangeli)! - Add missing README and LICENSE files.

- [#509](https://github.com/open-workflow-specification/editor/pull/509) [`82de339`](https://github.com/open-workflow-specification/editor/commit/82de3396cc2ef4bc20f0871daa1870962546c5c4) Thanks [@fantonangeli](https://github.com/fantonangeli)! - downgrade TypeScript to 6 for Volar compatibility

- [#468](https://github.com/open-workflow-specification/editor/pull/468) [`cab3e89`](https://github.com/open-workflow-specification/editor/commit/cab3e89f3ceb6ac96c217a2e931bd5a2e5b08e47) Thanks [@fantonangeli](https://github.com/fantonangeli)! - Typecheck test files during workspace builds and fix existing test type errors.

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
