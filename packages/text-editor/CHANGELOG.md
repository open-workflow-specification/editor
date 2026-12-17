# @openworkflowspec/text-editor

## 2.0.0

### Patch Changes

- Updated dependencies []:
  - @openworkflowspec/core@2.0.0
  - @openworkflowspec/language-service@2.0.0

## 1.2.0

### Minor Changes

- [#386](https://github.com/open-workflow-specification/editor/pull/386) [`95351f3`](https://github.com/open-workflow-specification/editor/commit/95351f392c7ed6ba2ad4c8f44ee65367c1b10cf7) Thanks [@fantonangeli](https://github.com/fantonangeli)! - Add a Monaco-based controlled React Text Editor for JSON and YAML Open Workflow documents.

- [#490](https://github.com/open-workflow-specification/editor/pull/490) [`786b5a3`](https://github.com/open-workflow-specification/editor/commit/786b5a361bd7a2c2dc551773e56f3bdd530a84b3) Thanks [@kumaradityaraj](https://github.com/kumaradityaraj)! - Core package implementation

- [#561](https://github.com/open-workflow-specification/editor/pull/561) [`017638f`](https://github.com/open-workflow-specification/editor/commit/017638f7f13167c92e0e70985c853c0813518c85) Thanks [@lornakelly](https://github.com/lornakelly)! - Custom Monaco themes replace the text editor's default grey surfaces with slate colors matching the diagram editor. The shared `EDITOR_PALETTE` in `@openworkflowspec/core` ensures the colors stay synchronized

- [#460](https://github.com/open-workflow-specification/editor/pull/460) [`d5d2fe2`](https://github.com/open-workflow-specification/editor/commit/d5d2fe284191a7fb98f8bd2dce7dd2ad1c5c8c01) Thanks [@fantonangeli](https://github.com/fantonangeli)! - Integrate the OWS language service with Monaco Editor: JSON completions, CodeLenses and diagnostics via `@volar/monaco`.

- [#440](https://github.com/open-workflow-specification/editor/pull/440) [`600170a`](https://github.com/open-workflow-specification/editor/commit/600170af00e1ce99d1b4face2daa8db2911eec7e) Thanks [@kumaradityaraj](https://github.com/kumaradityaraj)! - Light and Dark Theme support for the text-editor

- [#522](https://github.com/open-workflow-specification/editor/pull/522) [`b4503a6`](https://github.com/open-workflow-specification/editor/commit/b4503a61f3e49932d92afde519c5f74d1d90e3fd) Thanks [@fantonangeli](https://github.com/fantonangeli)! - Add YAML language support via `volar-service-yaml` with: schema completions, diagnostics, Hello World completion and CodeLens.

### Patch Changes

- [#509](https://github.com/open-workflow-specification/editor/pull/509) [`82de339`](https://github.com/open-workflow-specification/editor/commit/82de3396cc2ef4bc20f0871daa1870962546c5c4) Thanks [@fantonangeli](https://github.com/fantonangeli)! - downgrade TypeScript to 6 for Volar compatibility

- [#574](https://github.com/open-workflow-specification/editor/pull/574) [`eb48bd6`](https://github.com/open-workflow-specification/editor/commit/eb48bd63db9d4026cff96c533dd1b6f8f5f6bcd9) Thanks [@lornakelly](https://github.com/lornakelly)! - Fix the text editor cursor jumping to the top of the document while typing fast in the Dual Editor.

- [#504](https://github.com/open-workflow-specification/editor/pull/504) [`47be8be`](https://github.com/open-workflow-specification/editor/commit/47be8be45ffaa197f4dc28a41d6c684c16a935dc) Thanks [@fantonangeli](https://github.com/fantonangeli)! - Expose the Monaco Editor Worker from the Text Editor package and configure it in the Vanilla Web Component example to prevent `editorWorkerService` errors.

- [#492](https://github.com/open-workflow-specification/editor/pull/492) [`54b909f`](https://github.com/open-workflow-specification/editor/commit/54b909fc42b3d70f65738b93ee24044590d76a1d) Thanks [@fantonangeli](https://github.com/fantonangeli)! - Fix JSON Schema diagnostics failing silently in production builds by using `minify: "esbuild"` instead of the Oxc default.

- [#571](https://github.com/open-workflow-specification/editor/pull/571) [`9c3cae3`](https://github.com/open-workflow-specification/editor/commit/9c3cae3c810aff9b4ebc5bb7c16753c1b75be49c) Thanks [@lornakelly](https://github.com/lornakelly)! - Style the text editor's popups to match the editor theme

- [#468](https://github.com/open-workflow-specification/editor/pull/468) [`cab3e89`](https://github.com/open-workflow-specification/editor/commit/cab3e89f3ceb6ac96c217a2e931bd5a2e5b08e47) Thanks [@fantonangeli](https://github.com/fantonangeli)! - Typecheck test files during workspace builds and fix existing test type errors.

- [#579](https://github.com/open-workflow-specification/editor/pull/579) [`7103cf7`](https://github.com/open-workflow-specification/editor/commit/7103cf7e1cafcc29726691a22065d933b817a6d8) Thanks [@lornakelly](https://github.com/lornakelly)! - Improve YAML key completion and indentation after list-item keys.
- Updated dependencies [[`055d3ac`](https://github.com/open-workflow-specification/editor/commit/055d3ac6802d8e87154186bdfe717cfc4d260c8e), [`786b5a3`](https://github.com/open-workflow-specification/editor/commit/786b5a361bd7a2c2dc551773e56f3bdd530a84b3), [`0a2834b`](https://github.com/open-workflow-specification/editor/commit/0a2834b2592fd7a26677aa99679f54e81f0d3319), [`017638f`](https://github.com/open-workflow-specification/editor/commit/017638f7f13167c92e0e70985c853c0813518c85), [`82de339`](https://github.com/open-workflow-specification/editor/commit/82de3396cc2ef4bc20f0871daa1870962546c5c4), [`f18489d`](https://github.com/open-workflow-specification/editor/commit/f18489d82de6f5c45b63d7779c580433dc27b1c0), [`568b86b`](https://github.com/open-workflow-specification/editor/commit/568b86b723d6d05e8ea2842cf3d43efd55e05495), [`e89a057`](https://github.com/open-workflow-specification/editor/commit/e89a057bf79a247103b614ca9495ee4e275c66dd), [`9c3cae3`](https://github.com/open-workflow-specification/editor/commit/9c3cae3c810aff9b4ebc5bb7c16753c1b75be49c), [`28b67bf`](https://github.com/open-workflow-specification/editor/commit/28b67bf9481c8ebe0c775d69239bf3085b9435ca), [`cab3e89`](https://github.com/open-workflow-specification/editor/commit/cab3e89f3ceb6ac96c217a2e931bd5a2e5b08e47), [`7103cf7`](https://github.com/open-workflow-specification/editor/commit/7103cf7e1cafcc29726691a22065d933b817a6d8), [`b4503a6`](https://github.com/open-workflow-specification/editor/commit/b4503a61f3e49932d92afde519c5f74d1d90e3fd)]:
  - @openworkflowspec/core@1.2.0
  - @openworkflowspec/language-service@1.2.0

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
