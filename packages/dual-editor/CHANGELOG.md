# @openworkflowspec/dual-editor

## 1.2.0

### Minor Changes

- [#499](https://github.com/open-workflow-specification/editor/pull/499) [`0129aee`](https://github.com/open-workflow-specification/editor/commit/0129aee518cae359ad7839e53cd1e33bcdef0732) Thanks [@kumaradityaraj](https://github.com/kumaradityaraj)! - Dual Editor package implementation

- [#562](https://github.com/open-workflow-specification/editor/pull/562) [`2bb20fe`](https://github.com/open-workflow-specification/editor/commit/2bb20fe4dca0895f6d0b74000ae5d6f8f65ef68d) Thanks [@fantonangeli](https://github.com/fantonangeli)! - Fix the YAML autocomplete getting stuck on «Loading» in the Dual Editor Storybook.

- [#522](https://github.com/open-workflow-specification/editor/pull/522) [`b4503a6`](https://github.com/open-workflow-specification/editor/commit/b4503a61f3e49932d92afde519c5f74d1d90e3fd) Thanks [@fantonangeli](https://github.com/fantonangeli)! - Add YAML language support via `volar-service-yaml` with: schema completions, diagnostics, Hello World completion and CodeLens.

### Patch Changes

- [#561](https://github.com/open-workflow-specification/editor/pull/561) [`017638f`](https://github.com/open-workflow-specification/editor/commit/017638f7f13167c92e0e70985c853c0813518c85) Thanks [@lornakelly](https://github.com/lornakelly)! - Custom Monaco themes replace the text editor's default grey surfaces with slate colors matching the diagram editor. The shared `EDITOR_PALETTE` in `@openworkflowspec/core` ensures the colors stay synchronized

- [#509](https://github.com/open-workflow-specification/editor/pull/509) [`82de339`](https://github.com/open-workflow-specification/editor/commit/82de3396cc2ef4bc20f0871daa1870962546c5c4) Thanks [@fantonangeli](https://github.com/fantonangeli)! - downgrade TypeScript to 6 for Volar compatibility

- [#574](https://github.com/open-workflow-specification/editor/pull/574) [`eb48bd6`](https://github.com/open-workflow-specification/editor/commit/eb48bd63db9d4026cff96c533dd1b6f8f5f6bcd9) Thanks [@lornakelly](https://github.com/lornakelly)! - Fix the text editor cursor jumping to the top of the document while typing fast in the Dual Editor.

- [#545](https://github.com/open-workflow-specification/editor/pull/545) [`cabf579`](https://github.com/open-workflow-specification/editor/commit/cabf579c18d1c002867abeb5f5c12f9ad6f60b60) Thanks [@fantonangeli](https://github.com/fantonangeli)! - Fix Monaco diagnostic hover clipping by allowing overflow from the Dual Editor text pane.

- [#569](https://github.com/open-workflow-specification/editor/pull/569) [`0522f4e`](https://github.com/open-workflow-specification/editor/commit/0522f4e6bdc7a5ca6b4da3eec1f8d603fc364772) Thanks [@lornakelly](https://github.com/lornakelly)! - Add an optional `parseErrorDisplay` prop to `DiagramEditor`. The default, `"page"`, keeps today's behaviour, `"last-valid"` (dual editor) keeps the last diagram that parsed, shows a notice that it is out of date.
- Updated dependencies [[`95351f3`](https://github.com/open-workflow-specification/editor/commit/95351f392c7ed6ba2ad4c8f44ee65367c1b10cf7), [`bebb7c6`](https://github.com/open-workflow-specification/editor/commit/bebb7c699fef81bc4aaf7a7e339d4dc0249c440e), [`055d3ac`](https://github.com/open-workflow-specification/editor/commit/055d3ac6802d8e87154186bdfe717cfc4d260c8e), [`786b5a3`](https://github.com/open-workflow-specification/editor/commit/786b5a361bd7a2c2dc551773e56f3bdd530a84b3), [`017638f`](https://github.com/open-workflow-specification/editor/commit/017638f7f13167c92e0e70985c853c0813518c85), [`d1abafd`](https://github.com/open-workflow-specification/editor/commit/d1abafde2cd8b6c76c53096f13046e52bb89690c), [`82de339`](https://github.com/open-workflow-specification/editor/commit/82de3396cc2ef4bc20f0871daa1870962546c5c4), [`750950b`](https://github.com/open-workflow-specification/editor/commit/750950b0852b36fab223f98e27bb583daf97a138), [`a5ea227`](https://github.com/open-workflow-specification/editor/commit/a5ea227b3f0376ef7f94ddd86a4d5a1079738165), [`eb48bd6`](https://github.com/open-workflow-specification/editor/commit/eb48bd63db9d4026cff96c533dd1b6f8f5f6bcd9), [`47be8be`](https://github.com/open-workflow-specification/editor/commit/47be8be45ffaa197f4dc28a41d6c684c16a935dc), [`43bc9ab`](https://github.com/open-workflow-specification/editor/commit/43bc9ab78dce99739cf914ed4a53bcf88923e8f6), [`54b909f`](https://github.com/open-workflow-specification/editor/commit/54b909fc42b3d70f65738b93ee24044590d76a1d), [`b8fa98e`](https://github.com/open-workflow-specification/editor/commit/b8fa98e659a58ec861941df364fd73662b0d2cbc), [`d5d2fe2`](https://github.com/open-workflow-specification/editor/commit/d5d2fe284191a7fb98f8bd2dce7dd2ad1c5c8c01), [`600170a`](https://github.com/open-workflow-specification/editor/commit/600170af00e1ce99d1b4face2daa8db2911eec7e), [`5e558b7`](https://github.com/open-workflow-specification/editor/commit/5e558b7a62da35530381c613ae51c20f37c3e6ea), [`0522f4e`](https://github.com/open-workflow-specification/editor/commit/0522f4e6bdc7a5ca6b4da3eec1f8d603fc364772), [`61bcb95`](https://github.com/open-workflow-specification/editor/commit/61bcb9576cb5fde5c655dee2699e51d5f624ffd6), [`b91db89`](https://github.com/open-workflow-specification/editor/commit/b91db8947ec347cefee05f2993ec164db6668f04), [`9c3cae3`](https://github.com/open-workflow-specification/editor/commit/9c3cae3c810aff9b4ebc5bb7c16753c1b75be49c), [`3fd59a9`](https://github.com/open-workflow-specification/editor/commit/3fd59a9383527ae64f5550e01703243654e0cca0), [`93e8bc9`](https://github.com/open-workflow-specification/editor/commit/93e8bc9a4c1ae53cd349bc6a1d5204342fb5117c), [`cab3e89`](https://github.com/open-workflow-specification/editor/commit/cab3e89f3ceb6ac96c217a2e931bd5a2e5b08e47), [`79d4bcc`](https://github.com/open-workflow-specification/editor/commit/79d4bcccb88101f98445a957122605db07db89ef), [`7103cf7`](https://github.com/open-workflow-specification/editor/commit/7103cf7e1cafcc29726691a22065d933b817a6d8), [`b4503a6`](https://github.com/open-workflow-specification/editor/commit/b4503a61f3e49932d92afde519c5f74d1d90e3fd)]:
  - @openworkflowspec/text-editor@1.2.0
  - @openworkflowspec/diagram-editor@1.2.0
  - @openworkflowspec/core@1.2.0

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
