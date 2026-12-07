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
import type { CompletionItem } from "@volar/language-service";
import {
  createJsonSchemaLanguageServicePlugin,
  createYamlSchemaLanguageServicePlugin,
} from "../../../src/index";
import { treat, CANCELLATION_TOKEN, MINIMAL_CONTEXT } from "../../testUtils";

const HEADER = `document:
  dsl: "1.1.0"
  namespace: examples
  name: order
  version: "0.1.0"
do:
`;

const JSON_HEADER = `"document":{"dsl":"1.1.0","namespace":"e","name":"o","version":"0.1.0"}`;

const TASK_TYPES = [
  "call",
  "do",
  "emit",
  "for",
  "fork",
  "listen",
  "raise",
  "run",
  "set",
  "switch",
  "try",
  "wait",
];
const COMMON_FIELDS = ["export", "if", "input", "metadata", "output", "then", "timeout"];

let documentCount = 0;

/**
 * The labels at the 🎯 in the order Monaco lists them with nothing typed: by `sortText`, else
 * label. Each call gets its own URI: the YAML service caches documents by URI and version.
 */
const listed = async (text: string, languageId: "json" | "yaml" = "yaml") => {
  const uri = `file:///order-${(documentCount += 1)}.${languageId}`;
  const { doc, cursorPosition } = treat(text, languageId, uri);
  const plugin =
    languageId === "yaml"
      ? createYamlSchemaLanguageServicePlugin()
      : createJsonSchemaLanguageServicePlugin();
  const list = await plugin
    .create(MINIMAL_CONTEXT)
    .provideCompletionItems?.(doc, cursorPosition, { triggerKind: 1 }, CANCELLATION_TOKEN);
  const sortKey = (item: CompletionItem) => item.sortText ?? item.label;
  return [...(list?.items ?? [])]
    .sort((a, b) => sortKey(a).localeCompare(sortKey(b)))
    .map((item) => item.label);
};

describe("task types first", () => {
  it("lists a new task's types, then the fields every task has, then those of one type", async () => {
    const labels = await listed(`${HEADER}  - step:\n      🎯\n`);
    expect(labels.slice(0, TASK_TYPES.length)).toEqual(TASK_TYPES);
    expect(labels.slice(TASK_TYPES.length, TASK_TYPES.length + COMMON_FIELDS.length)).toEqual(
      COMMON_FIELDS,
    );
    // `catch` (try), `foreach` (listen), `while` (for), `with` (each kind of call).
    expect(new Set(labels.slice(TASK_TYPES.length + COMMON_FIELDS.length))).toEqual(
      new Set(["catch", "foreach", "while", "with"]),
    );
  });

  it("orders JSON the same way", async () => {
    const labels = await listed(`{${JSON_HEADER},"do":[{"step":{🎯}}]}`, "json");
    expect(labels.slice(0, TASK_TYPES.length)).toEqual(TASK_TYPES);
  });

  it.each([
    // A catch offers `do`, its own task list, as its only task-type-named key.
    [
      "a catch",
      `  - t:\n      try:\n        - a:\n            wait: PT1S\n      catch:\n        🎯\n`,
    ],
    // A typed task: `do` here is the for loop's body.
    ["a typed task", `  - l:\n      for:\n        in: .x\n      🎯\n`],
  ])("leaves the order alone in %s", async (_, tasks) => {
    const uri = `file:///order-${(documentCount += 1)}.yaml`;
    const { doc, cursorPosition } = treat(`${HEADER}${tasks}`, "yaml", uri);
    const list = await createYamlSchemaLanguageServicePlugin()
      .create(MINIMAL_CONTEXT)
      .provideCompletionItems?.(doc, cursorPosition, { triggerKind: 1 }, CANCELLATION_TOKEN);
    expect(list?.items.length).toBeGreaterThan(0);
    // Only a missing required field (`for`'s `do`) may be moved first, never a task type.
    const first = list?.items.filter((item) => item.sortText?.startsWith("0")) ?? [];
    expect(first.every((item) => item.label.endsWith(" (required)"))).toBe(true);
  });
});
