/*
 * Copyright 2021-Present The Open Workflow Specification Authors
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 * http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import type * as monaco from "monaco-editor/editor";

const INDENT: monaco.languages.IndentAction.Indent = 1;

/**
 * Custom Enter key behavior for YAML (first matching rule applies).
 *
 * Fixes indentation after list item keys like `  - hello:` - adds extra spaces
 * to indent past the `- ` marker so the cursor lands in the value area, not
 * aligned with sibling keys.
 *
 * Known limit: a nested list (`- - item:`) still lands level with `item` — the appended text is
 * fixed, so it can't count `- ` markers.
 */
export const YAML_ON_ENTER_RULES: monaco.languages.OnEnterRule[] = [
  // `- key:` with nothing after the colon; a `#` anywhere means a comment, so leave it to Monaco.
  { beforeText: /^\s*- [^\s#][^#]*:\s*$/, action: { indentAction: INDENT, appendText: "  " } },
  // Monaco's own (monaco-editor/languages/definitions/yaml): `onEnterRules` replace it whole.
  { beforeText: /:\s*$/, action: { indentAction: INDENT } },
];

/**
 * Overrides Monaco's YAML Enter rules after its config loads.
 * Only changes `onEnterRules` to preserve other Monaco YAML settings
 */
export function registerYamlEnterRules(languages: typeof monaco.languages): monaco.IDisposable {
  return languages.onLanguageEncountered("yaml", () => {
    void import("monaco-editor/languages/definitions/yaml/yaml").then(() => {
      // Monaco sets its conf from a microtask after this same import resolves; a macrotask
      // runs after every pending microtask, so this lands second (last set wins per field).
      setTimeout(() => {
        languages.setLanguageConfiguration("yaml", { onEnterRules: YAML_ON_ENTER_RULES });
      });
    });
  });
}
