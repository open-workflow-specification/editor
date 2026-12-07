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
import {
  createJsonLanguageServicePlugins,
  createSdkValidationPlugin,
  createYamlLanguageServicePlugins,
} from "../../src/index";
import { Classes, SchemaValidationError, validate } from "@openworkflowspec/sdk";
import { parse, stringify } from "yaml";
import { CANCELLATION_TOKEN, MINIMAL_CONTEXT, getDiagnosticMessages } from "../testUtils";

const header = (dsl = "1.1.0") => `document:
  dsl: "${dsl}"
  namespace: examples
  name: sdk-validation
  version: "0.1.0"
`;

const yamlDoc = (text: string) => TextDocument.create("file:///wf.yaml", "yaml", 1, text);

const diagnose = async (doc: TextDocument, languageId: "json" | "yaml" = "yaml") =>
  (await createSdkValidationPlugin(languageId)
    .create(MINIMAL_CONTEXT)
    .provideDiagnostics?.(doc, CANCELLATION_TOKEN)) ?? [];

/** Each diagnostic as the text it underlines and its message. */
const marked = async (doc: TextDocument, languageId: "json" | "yaml" = "yaml") =>
  (await diagnose(doc, languageId)).map((d) => ({
    text: doc.getText(d.range),
    message: d.message,
    severity: d.severity,
  }));

const DUPLICATED_C = "The following task names are duplicated: 'c'.";

describe("createSdkValidationPlugin", () => {
  it("reports nothing for a valid workflow", async () => {
    const doc = yamlDoc(`${header()}do:
  - a:
      set: { x: 1 }
`);
    expect(await diagnose(doc)).toEqual([]);
  });

  it("marks every repeat of a duplicated task name, not the first", async () => {
    const doc = yamlDoc(`${header()}do:
  - c:
      set: { x: 1 }
  - c:
      set: { x: 2 }
  - c:
      set: { x: 3 }
`);
    const found = await marked(doc);
    expect(found).toEqual([
      { text: "c", message: DUPLICATED_C, severity: 1 },
      { text: "c", message: DUPLICATED_C, severity: 1 },
    ]);
    const text = doc.getText();
    const repeats = [text.indexOf("- c:", text.indexOf("- c:") + 1), text.lastIndexOf("- c:")];
    const starts = (await diagnose(doc)).map((d) => doc.offsetAt(d.range.start));
    expect(starts).toEqual(repeats.map((offset) => offset + "- ".length));
  });

  it.each([
    [
      "a nested do",
      `do:
  - outer:
      do:
        - c:
            set: { x: 1 }
        - c:
            set: { x: 2 }
`,
    ],
    [
      "fork branches",
      `do:
  - split:
      fork:
        branches:
          - c:
              set: { x: 1 }
          - c:
              set: { x: 2 }
`,
    ],
    [
      "a try block",
      `do:
  - attempt:
      try:
        - c:
            set: { x: 1 }
        - c:
            set: { x: 2 }
      catch:
        errors:
          with:
            type: https://example.com/errors/any
`,
    ],
  ])("marks a duplicated name in %s", async (_, body) => {
    expect(await marked(yamlDoc(`${header()}${body}`))).toEqual([
      { text: "c", message: DUPLICATED_C, severity: 1 },
    ]);
  });

  it("treats a number and a string as the same name, as the SDK does", async () => {
    const doc = yamlDoc(`${header()}do:
  - 1:
      set: { x: 1 }
  - "1":
      set: { x: 2 }
`);
    expect(await marked(doc)).toEqual([
      {
        text: '"1"',
        message: "The following task names are duplicated: '1'.",
        severity: 1,
      },
    ]);
  });

  it("marks a repeated name inside a task body reused through an alias", async () => {
    const doc = yamlDoc(`${header()}do:
  - keep:
      set:
        body: &body
          do:
            - c: { set: { x: 1 } }
            - c: { set: { x: 2 } }
  - outer: *body
`);
    const found = await diagnose(doc);
    expect(found.map((d) => doc.getText(d.range))).toEqual(["c"]);
    expect(doc.offsetAt(found[0]!.range.start)).toBe(doc.getText().lastIndexOf("c: {"));
  });

  it("marks a task entry reused through an alias on the alias", async () => {
    const doc = yamlDoc(`${header()}do:
  - c: { set: { x: 1 } }
  - keep:
      set:
        entry: &entry { c: { set: { x: 2 } } }
  - *entry
`);
    expect(await marked(doc)).toEqual([{ text: "*entry", message: DUPLICATED_C, severity: 1 }]);
  });

  it("expands merge keys like the diagram's parser, so merged bodies validate", async () => {
    const doc = yamlDoc(`${header()}do:
  - c: &body { set: { x: 1 } }
  - c: { <<: *body }
`);
    const found = await diagnose(doc);
    expect(found.map((d) => [doc.getText(d.range), d.message])).toEqual([["c", DUPLICATED_C]]);
    expect(doc.offsetAt(found[0]!.range.start)).toBe(doc.getText().lastIndexOf("c: {"));
  });

  it("marks a repeated name in a task list brought in by a merge key", async () => {
    const doc = yamlDoc(`${header()}do:
  - keep:
      set:
        base: &base
          do:
            - c: { set: { x: 1 } }
            - c: { set: { x: 2 } }
  - outer: { <<: *base }
`);
    const found = await diagnose(doc);
    expect(found.map((d) => doc.getText(d.range))).toEqual(["c"]);
    expect(doc.offsetAt(found[0]!.range.start)).toBe(doc.getText().lastIndexOf("c: {"));
  });

  it.each([
    ["merges itself", "  - c: &self { <<: *self, set: { x: 1 } }\n  - c: { set: { x: 2 } }\n"],
    [
      "is merged inside itself",
      "  - c: { set: { x: 1 } }\n  - outer: &self\n      do:\n        - c: { <<: *self }\n",
    ],
  ])("ends on a map that %s", async (_, tasks) => {
    await expect(diagnose(yamlDoc(`${header()}do:\n${tasks}`))).resolves.toBeDefined();
  });

  it("marks an aliased DSL version on the anchored value", async () => {
    const doc = yamlDoc(`document:
  version: &v "0.9.0"
  dsl: *v
  namespace: examples
  name: sdk-validation
do:
  - a:
      set: { x: 1 }
`);
    const found = await diagnose(doc);
    expect(found.map((d) => doc.getText(d.range))).toEqual(['"0.9.0"']);
    expect(found[0]?.message).toContain("does not satisfy the DSL version range");
  });

  it("marks a DSL version the SDK doesn't support on its value", async () => {
    const found = await marked(
      yamlDoc(`${header("0.9.0")}do:
  - a:
      set: { x: 1 }
`),
    );
    expect(found).toHaveLength(1);
    expect(found[0]?.text).toBe('"0.9.0"');
    expect(found[0]?.message).toContain("'0.9.0' does not satisfy the DSL version range");
  });

  it("leaves schema errors to the schema plugin", async () => {
    const text = `${header()}do:
  - a:
      wait: 5
`;
    expect(() => validate("Workflow", new Classes.Workflow(parse(text)))).toThrow(
      SchemaValidationError,
    );
    expect(await diagnose(yamlDoc(text))).toEqual([]);
  });

  it.each([
    ["empty text", ""],
    ["a syntax error", `${header()}do:\n  - a: [\n`],
    ["a scalar", "hello"],
    ["a list", "- a\n- b\n"],
  ])("reports nothing for %s", async (_, text) => {
    expect(await diagnose(yamlDoc(text))).toEqual([]);
  });

  it("reads JSON", async () => {
    const text = JSON.stringify(
      {
        document: { dsl: "1.1.0", namespace: "examples", name: "json", version: "0.1.0" },
        do: [{ c: { set: { x: 1 } } }, { c: { set: { x: 2 } } }],
      },
      null,
      2,
    );
    const doc = TextDocument.create("file:///wf.json", "json", 1, text);
    expect(await marked(doc, "json")).toEqual([
      { text: '"c"', message: DUPLICATED_C, severity: 1 },
    ]);
  });

  it("ignores documents of the other language", async () => {
    const doc = TextDocument.create("file:///wf.json", "json", 1, "{}");
    const result = await createSdkValidationPlugin("yaml")
      .create(MINIMAL_CONTEXT)
      .provideDiagnostics?.(doc, CANCELLATION_TOKEN);
    expect(result).toBeNull();
  });

  it.each([
    ["YAML", "yaml", createYamlLanguageServicePlugins],
    ["JSON", "json", createJsonLanguageServicePlugins],
  ] as const)("runs with the %s plugins", async (_, languageId, create) => {
    const workflow = {
      document: { dsl: "1.1.0", namespace: "examples", name: "all", version: "0.1.0" },
      do: [{ c: { set: { x: 1 } } }, { c: { set: { x: 2 } } }],
    };
    const doc = TextDocument.create(
      `file:///all.${languageId}`,
      languageId,
      1,
      languageId === "json" ? JSON.stringify(workflow) : stringify(workflow),
    );
    const instances = create().map((plugin) => plugin.create(MINIMAL_CONTEXT));
    expect(await getDiagnosticMessages(instances, doc)).toContain(DUPLICATED_C);
  });
});
