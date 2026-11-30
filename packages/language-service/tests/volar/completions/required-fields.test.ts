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
import { TextDocument, type Position } from "vscode-languageserver-textdocument";
import {
  createJsonSchemaLanguageServicePlugin,
  createYamlSchemaLanguageServicePlugin,
} from "../../../src/index";
import { treat, CANCELLATION_TOKEN, MINIMAL_CONTEXT } from "../../testUtils";

const HEADER = `document:
  dsl: "1.1.0"
  namespace: examples
  name: required
  version: "0.1.0"
do:
`;

const JSON_HEADER = `"document":{"dsl":"1.1.0","namespace":"e","name":"r","version":"0.1.0"}`;

let documentCount = 0;

/**
 * The schema plugin's completions at the 🎯, in the order Monaco lists them (by `sortText`,
 * else label). Each call gets its own URI: the YAML service caches documents by URI and version.
 */
const completions = async (text: string, languageId: "json" | "yaml" = "yaml") => {
  const uri = `file:///required-${(documentCount += 1)}.${languageId}`;
  const { doc, cursorPosition } = treat(text, languageId, uri);
  const plugin =
    languageId === "yaml"
      ? createYamlSchemaLanguageServicePlugin()
      : createJsonSchemaLanguageServicePlugin();
  const list = await plugin
    .create(MINIMAL_CONTEXT)
    .provideCompletionItems?.(doc, cursorPosition, { triggerKind: 1 }, CANCELLATION_TOKEN);
  const sortKey = (item: CompletionItem) => item.sortText ?? item.label;
  return [...(list?.items ?? [])].sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
};

/** Labels in list order, as shown (a required one reads "<key> (required)"). */
const listed = (items: CompletionItem[]) => items.map((item) => item.label);

const marked = (items: CompletionItem[]) =>
  listed(items).filter((label) => label.endsWith(" (required)"));

describe("required fields first", () => {
  it("lists a task's missing required field first, marked required", async () => {
    const items = await completions(`${HEADER}  - greet:\n      call: http\n      🎯\n`);
    expect(listed(items)).toEqual([
      "with (required)",
      "export",
      "if",
      "input",
      "metadata",
      "output",
      "then",
      "timeout",
    ]);
  });

  it("marks the missing required fields of a nested object", async () => {
    const items = await completions(
      `${HEADER}  - greet:\n      call: http\n      with:\n        method: get\n        🎯\n`,
    );
    expect(listed(items)[0]).toBe("endpoint (required)");
    expect(marked(items)).toEqual(["endpoint (required)"]);
  });

  it("marks the fields of an object that is still empty", async () => {
    const items = await completions(
      `${HEADER}  - greet:\n      call: http\n      with:\n        🎯\n`,
    );
    expect(marked(items)).toEqual(["endpoint (required)", "method (required)"]);
  });

  it.each([
    ["null", " null"],
    ["~", " ~"],
    ["null on the line below", "\n          null"],
    ["~ on the line below", "\n          ~"],
  ])("reads a key set to %s as a value, not an empty object", async (_, value) => {
    // YAML reads `headers: null` as complete, so the line below belongs to `with`.
    const items = await completions(
      `${HEADER}  - greet:\n      call: http\n      with:\n        method: get\n        headers:${value}\n          🎯\n`,
    );
    expect(marked(items)).toEqual(["endpoint (required)"]);
  });

  it("marks the fields of an empty object while its first key is being typed", async () => {
    // Monaco asks as the first letter is typed; YAML reads `with:\n  me` as `with: me`.
    const items = await completions(
      `${HEADER}  - greet:\n      call: http\n      with:\n        me🎯\n`,
    );
    expect(marked(items)).toEqual(
      expect.arrayContaining(["endpoint (required)", "method (required)"]),
    );
  });

  it("reads a word on the line below its key as a value once the cursor has left it", async () => {
    const items = await completions(
      `${HEADER}  - greet:\n      call: http\n      with:\n        method:\n          get\n          🎯\n`,
    );
    expect(marked(items)).toEqual(["endpoint (required)"]);
  });

  it("still filters and inserts by the key alone", async () => {
    const items = await completions(`${HEADER}  - greet:\n      call: http\n      🎯\n`);
    const withItem = items.find((item) => item.label === "with (required)");
    expect(withItem?.filterText).toBe("with");
    const inserted = withItem?.textEdit?.newText ?? withItem?.insertText;
    expect(inserted).toMatch(/^with:/);
  });

  it("marks nothing in a task with no type yet, leaving task types first", async () => {
    // Any field the validator calls missing is a guess at the type; the type comes first.
    const items = await completions(`${HEADER}  - greet:\n      🎯\n`);
    expect(marked(items)).toEqual([]);
    expect(listed(items)[0]).toBe("call");
  });

  it.each([
    ["a run task (container, script, shell or workflow)", "  - go:\n      run:\n        🎯\n"],
    [
      "a script (inline code or an external source)",
      "  - go:\n      run:\n        script:\n          🎯\n",
    ],
  ])("marks and reorders nothing in %s", async (_, tasks) => {
    const items = await completions(`${HEADER}${tasks}`);
    expect(marked(items)).toEqual([]);
    // The service's own sort keys (`_RunContainer` for an option template) are all there is.
    const ours = items.filter((item) => item.sortText && !item.sortText.startsWith("_"));
    expect(ours).toEqual([]);
  });

  it("treats a line at a key's own column as its parent's", async () => {
    // At `with`'s column the cursor is in the task, so `with`'s fields aren't the ones offered.
    const items = await completions(
      `${HEADER}  - greet:\n      call: http\n      with:\n        method: get\n      🎯\n`,
    );
    expect(listed(items)).toContain("then");
    expect(marked(items)).toEqual([]);
  });

  it("doesn't take another object's missing field as this one's", async () => {
    // `fetch` lacks its required `with`; `use`'s function call takes an optional one.
    const items = await completions(
      `${HEADER}  - fetch:\n      call: http\n  - use:\n      call: myFunction\n      🎯\n`,
    );
    expect(listed(items)).toContain("with");
    expect(listed(items)).not.toContain("with (required)");
  });

  it("reads each empty object's own fields when the document hasn't changed between requests", async () => {
    // Same URI and version for both requests: a copy cached from the first must not answer
    // the second.
    const emptyWith = "      with:\n        ";
    const text = `${HEADER}  - fetch:\n      call: http\n${emptyWith}\n  - remote:\n      call: grpc\n${emptyWith}\n`;
    const doc = TextDocument.create("file:///required-unedited.yaml", "yaml", 1, text);
    const inside = (offset: number) => doc.positionAt(offset + emptyWith.length);
    const instance = createYamlSchemaLanguageServicePlugin().create(MINIMAL_CONTEXT);
    const markedAt = async (position: Position) =>
      marked(
        (
          await instance.provideCompletionItems?.(
            doc,
            position,
            { triggerKind: 1 },
            CANCELLATION_TOKEN,
          )
        )?.items ?? [],
      );

    expect(await markedAt(inside(text.indexOf(emptyWith)))).toEqual(
      expect.arrayContaining(["endpoint (required)", "method (required)"]),
    );
    expect(await markedAt(inside(text.lastIndexOf(emptyWith)))).toEqual(
      expect.arrayContaining(["proto (required)", "service (required)", "method (required)"]),
    );
  });

  it.each([
    ["a task", `{${JSON_HEADER},"do":[{"greet":{"call":"http",🎯}}]}`],
    ["an empty object", `{${JSON_HEADER},"do":[{"greet":{"call":"http","with":{🎯}}}]}`],
    // The JSON service gives no sign of schema options: `container` would read as required.
    ["a run task", `{${JSON_HEADER},"do":[{"go":{"run":{🎯}}}]}`],
  ])("leaves JSON suggestions unmarked in %s (YAML only for now)", async (_, text) => {
    const items = await completions(text, "json");
    expect(marked(items)).toEqual([]);
  });

  it("skips validation once the request is cancelled", async () => {
    const { doc, cursorPosition } = treat(
      `${HEADER}  - greet:\n      call: http\n      🎯\n`,
      "yaml",
      "file:///required-cancelled.yaml",
    );
    const instance = createYamlSchemaLanguageServicePlugin().create(MINIMAL_CONTEXT);
    // Cancelled while the service built its list (Monaco never shows it): with no validation,
    // `with` (required, unmarked otherwise) comes back as the service gave it.
    let cancelled = false;
    const token = {
      ...CANCELLATION_TOKEN,
      get isCancellationRequested() {
        return cancelled;
      },
    };
    const listed = instance.provideCompletionItems?.(
      doc,
      cursorPosition,
      { triggerKind: 1 },
      token,
    );
    cancelled = true;

    const items = (await listed)?.items ?? [];
    expect(items.map((item) => item.label)).toContain("with");
    expect(marked(items)).toEqual([]);
  });

  it("leaves the list as it is when nothing required is missing", async () => {
    const items = await completions(`${HEADER}  - store:\n      set:\n        x: 1\n      🎯\n`);
    expect(marked(items)).toEqual([]);
    expect(items.every((item) => item.sortText === undefined)).toBe(true);
  });
});
