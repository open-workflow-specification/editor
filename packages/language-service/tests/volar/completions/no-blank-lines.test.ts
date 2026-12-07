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

import { describe, it, expect } from "vitest";
import { createYamlSchemaLanguageServicePlugin } from "../../../src/index";
import { treat, CANCELLATION_TOKEN, MINIMAL_CONTEXT } from "../../testUtils";

const TASK = `document:
  dsl: "1.1.0"
  namespace: examples
  name: no-blank-lines
  version: "0.1.0"
do:
  - t:
      🎯
`;

/** What accepting the item for key `key` at the 🎯 of a task with no type inserts. */
const insertedFor = async (key: string) => {
  const { doc, cursorPosition } = treat(TASK, "yaml", `file:///no-blank-lines-${key}.yaml`);
  const list = await createYamlSchemaLanguageServicePlugin()
    .create(MINIMAL_CONTEXT)
    .provideCompletionItems?.(doc, cursorPosition, { triggerKind: 1 }, CANCELLATION_TOKEN);
  const item = list?.items.find((candidate) => (candidate.filterText ?? candidate.label) === key);
  return item?.textEdit?.newText ?? item?.insertText;
};

describe("inserts without blank lines", () => {
  it.each([
    // The service leaves a blank line after an object or list value when a field follows.
    ["listen", "listen:\n  to:\n    $1\n  read: ${2:data}"],
    ["fork", "fork:\n  branches:\n    - $1\n  compete: ${2:false}"],
    // A trailing line break is not a blank line.
    ["do", "do:\n  - $1\n"],
  ])("inserts %s with no blank line", async (key, expected) => {
    expect(await insertedFor(key)).toBe(expected);
  });
});
