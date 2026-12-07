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
import { TextDocument } from "vscode-languageserver-textdocument";
import { createYamlSchemaLanguageServicePlugin } from "../../../src/index";
import { treat, CANCELLATION_TOKEN, MINIMAL_CONTEXT } from "../../testUtils";

const HEADER = `document:
  dsl: "1.1.0"
  namespace: examples
  name: implied-types
  version: "0.1.0"
do:
`;

let documentCount = 0;
const nextUri = () => `file:///implied-types-${(documentCount += 1)}.yaml`;

const instance = () => createYamlSchemaLanguageServicePlugin().create(MINIMAL_CONTEXT);

/** What accepting the item for key `label` at the 🎯 inserts (a required key's label reads "<key> (required)"). */
const insertedFor = async (label: string, text: string) => {
  const { doc, cursorPosition } = treat(text, "yaml", nextUri());
  const list = await instance().provideCompletionItems?.(
    doc,
    cursorPosition,
    { triggerKind: 1 },
    CANCELLATION_TOKEN,
  );
  const item = list?.items.find((candidate) => (candidate.filterText ?? candidate.label) === label);
  return item?.textEdit?.newText ?? item?.insertText;
};

describe("keys whose schema gives no type of its own", () => {
  it.each([
    // Every form is an object: the key's fields are a new line away, offered at once.
    [
      "an object",
      "with",
      `${HEADER}  - hello:\n      emit:\n        event:\n          🎯\n`,
      "with:\n  ",
    ],
    // An expression or a list: no form is assumed either.
    ["text or a list", "in", `${HEADER}  - loop:\n      for:\n        🎯\n`, "in: "],
    // A URI or an object: no form is assumed, the value goes on the key's line.
    [
      "one of several kinds",
      "endpoint",
      `${HEADER}  - greet:\n      call: http\n      with:\n        🎯\n`,
      "endpoint: ",
    ],
  ])("inserts the key with its colon when the value is %s", async (_, label, text, expected) => {
    expect(await insertedFor(label, text)).toBe(expected);
  });

  it.each([
    // A plain `$ref` the service follows itself: its insert fills in the target's required fields.
    [
      "lifetime",
      `${HEADER}  - r:\n      run:\n        container:\n          🎯\n`,
      "lifetime:\n  cleanup: ${1:never}",
    ],
    [
      "do",
      `${HEADER}  - t:\n      try:\n        - a:\n            wait: PT1S\n      catch:\n        🎯\n`,
      "do:\n  - $1\n",
    ],
  ])(
    "leaves %s, which the service already inserts with its colon, as it is",
    async (label, text, expected) => {
      expect(await insertedFor(label, text)).toBe(expected);
    },
  );

  it("still accepts every form of such a key", async () => {
    // `endpoint` as a URI and as an object, `set` as a map and as an expression: the added
    // types only say what the forms already allow. `query` also has `additionalProperties` beside
    // its forms, which says nothing about its type: it was once read as "object only".
    const doc = TextDocument.create(
      nextUri(),
      "yaml",
      1,
      `${HEADER}  - byUri:
      call: http
      with:
        method: get
        endpoint: https://example.com
  - byObject:
      call: http
      with:
        method: get
        endpoint:
          uri: https://example.com
  - queryAsExpression:
      call: http
      with:
        method: get
        endpoint: https://example.com
        query: \${ .params }
  - asMap:
      set:
        a: 1
  - asExpression:
      set: \${ . }
  - split:
      fork:
        branches:
          - one:
              wait: PT1S
`,
    );
    expect(await instance().provideDiagnostics?.(doc, CANCELLATION_TOKEN)).toEqual([]);
  });
});
