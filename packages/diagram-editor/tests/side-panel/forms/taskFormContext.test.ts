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

import { describe, expect, it } from "vitest";
import { leaf } from "../../test-utils/validation-helpers";
import {
  computeSentinelDefaults,
  hasValue,
  filterReadOnlyFields,
  collectFormListPaths,
  collectValueMapFields,
  valueMapModelValue,
  collectWholeValuePaths,
  selectedVariantIndexFromSentinels,
} from "../../../src/side-panel/forms/taskFormContext";
import { getFormFieldsForNodeType } from "../../../src/core";
import { getNestedValue } from "../../../src/core/taskDraft";
import {
  flattenSentinels,
  SENTINEL_KEY,
  SENTINEL_SELF_KEY,
  sentinelPath,
} from "../../../src/side-panel/forms/sentinels";
import {
  COMMON_FIELDS_PATH,
  forEachField,
  type EnumField,
  type FormFieldDescriptor,
  type OneOfField,
} from "../../../src/core/schemaToFormFields";
import { RAISE_BOTH_ERROR_SHAPES_WORKFLOW, SET_EXAMPLE_WORKFLOW } from "../../fixtures/workflows";
import { nodeAt, parseFixture } from "../../test-utils/workflow-helpers";

// ---------------------------------------------------------------------------
// Fixtures derived from the "Set Example" workflow
// ---------------------------------------------------------------------------

/** The `initialize` task body from the Set Example workflow. */
const initializeTask = SET_EXAMPLE_WORKFLOW.do[0]!["initialize"]! as Record<string, unknown>;

// ---------------------------------------------------------------------------
// getNestedValue
// ---------------------------------------------------------------------------

describe("getNestedValue", () => {
  it.each([
    ["top-level key", initializeTask, "set", { startEvent: "${ $workflow.input[0] }" }],
    ["nested two-level path", initializeTask, "set.startEvent", "${ $workflow.input[0] }"],
  ] as const)("%s", (_label, data, path, expected) => {
    expect(getNestedValue(data, path)).toEqual(expected);
  });

  it("returns undefined for a missing top-level key", () => {
    expect(getNestedValue(initializeTask, "output")).toBeUndefined();
  });

  it("returns undefined when an intermediate segment is missing", () => {
    expect(getNestedValue(initializeTask, "set.missing.deep")).toBeUndefined();
  });

  it("returns undefined when an intermediate segment is null", () => {
    expect(getNestedValue({ a: null }, "a.b")).toBeUndefined();
  });

  it("returns undefined when an intermediate segment is an array", () => {
    expect(getNestedValue({ a: [1, 2] }, "a.b")).toBeUndefined();
  });

  it("reads into list entries", () => {
    const task = { listen: { to: { all: [{ with: { type: "a" } }, { with: { type: "b" } }] } } };
    expect(getNestedValue(task, "listen.to.all.1.with.type")).toBe("b");
    expect(getNestedValue(task, "listen.to.all.2.with")).toBeUndefined();
    expect(getNestedValue(task, "listen.to.all.x")).toBeUndefined();
  });

  it("returns undefined for an empty data object", () => {
    expect(getNestedValue({}, "set")).toBeUndefined();
  });

  it("returns the whole object for an empty path string", () => {
    // A single split("") on "" produces [""], so we get data[""] which is undefined.
    expect(getNestedValue(initializeTask, "")).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// hasValue
// ---------------------------------------------------------------------------

describe("hasValue", () => {
  it.each([
    ["non-empty string", { x: "hello" }, "x", true],
    ["number zero", { x: 0 }, "x", true],
    ["false boolean", { x: false }, "x", true],
    ["object value", { x: { y: 1 } }, "x", true],
    ["empty string", { x: "" }, "x", false],
    ["null", { x: null }, "x", false],
    ["undefined", { x: undefined }, "x", false],
    ["missing key", {}, "x", false],
  ] as const)("%s → %s", (_label, data, path, expected) => {
    expect(hasValue(data as Record<string, unknown>, path)).toBe(expected);
  });

  it("resolves nested paths from the Set Example task", () => {
    expect(hasValue(initializeTask, "set.startEvent")).toBe(true);
  });

  it("returns false for a nested path that does not exist", () => {
    expect(hasValue(initializeTask, "output.as")).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// filterReadOnlyFields — helpers
// ---------------------------------------------------------------------------

function makeJson(path: string, format: "json" | "yaml" = "yaml"): FormFieldDescriptor {
  return { kind: "json", path, label: path, required: false, format };
}

function makeString(path: string): FormFieldDescriptor {
  return {
    kind: "string",
    path,
    label: path,
    required: false,
    multiline: false,
    isRuntimeExpression: false,
  };
}

function makeNumber(path: string): FormFieldDescriptor {
  return { kind: "number", path, label: path, required: false };
}

function makeObject(path: string, children: FormFieldDescriptor[]): FormFieldDescriptor {
  return { kind: "object", path, label: path, required: false, children };
}

function makeMap(path: string): FormFieldDescriptor {
  return { kind: "map", path, label: path, required: false };
}

function makeOneOf(path: string): FormFieldDescriptor {
  return {
    kind: "one-of",
    path,
    label: path,
    required: false,
    variants: [{ label: "v", fields: [], matchesData: () => true, constWrites: {} }],
  };
}

// ---------------------------------------------------------------------------
// filterReadOnlyFields — scalar fields
// ---------------------------------------------------------------------------

describe("filterReadOnlyFields — scalar fields", () => {
  it("includes a string field when the task has a value at its path", () => {
    const result = filterReadOnlyFields([makeString("set.startEvent")], initializeTask);
    expect(result).toHaveLength(1);
  });

  it("excludes a string field when the task has no value at its path", () => {
    const result = filterReadOnlyFields([makeString("output.as")], initializeTask);
    expect(result).toHaveLength(0);
  });

  it("excludes a required scalar field whose parent object is absent", () => {
    const requiredField: FormFieldDescriptor = {
      kind: "string",
      path: "output.as",
      label: "as",
      required: true,
      multiline: false,
      isRuntimeExpression: false,
    };
    const result = filterReadOnlyFields([requiredField], initializeTask);
    expect(result).toHaveLength(0);
  });

  it.each([
    ["empty string", { x: "" }],
    ["null", { x: null }],
    ["undefined (missing)", {}],
  ] as const)("excludes field for %s value", (_label, task) => {
    expect(filterReadOnlyFields([makeString("x")], task as Record<string, unknown>)).toHaveLength(
      0,
    );
  });

  it("includes a number field when it has value 0", () => {
    const result = filterReadOnlyFields([makeNumber("retries")], { retries: 0 });
    expect(result).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
// filterReadOnlyFields — object groups
// ---------------------------------------------------------------------------

describe("filterReadOnlyFields — object groups", () => {
  it("excludes the group when the parent key is absent from the task", () => {
    const result = filterReadOnlyFields(
      [makeObject("output", [makeString("output.as")])],
      initializeTask,
    );
    expect(result).toHaveLength(0);
  });

  it("includes the group whole when the parent key exists and a child has a value", () => {
    const task = { set: { startEvent: "${ $workflow.input[0] }", extra: "" } };
    const object = makeObject("set", [makeString("set.startEvent"), makeString("set.extra")]);
    // Whole, so its drill row can count its set children; the renderer filters the children.
    expect(filterReadOnlyFields([object], task)).toEqual([object]);
  });

  it("excludes the group when the parent key exists but all children are empty", () => {
    const task = { set: { startEvent: "" } };
    const result = filterReadOnlyFields([makeObject("set", [makeString("set.startEvent")])], task);
    expect(result).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// filterReadOnlyFields — map fields
// ---------------------------------------------------------------------------

describe("filterReadOnlyFields — map fields", () => {
  it("includes a map field when the task has an object at its path", () => {
    const result = filterReadOnlyFields([makeMap("set")], initializeTask);
    expect(result).toHaveLength(1);
  });

  it("excludes a map field when the path is absent", () => {
    const result = filterReadOnlyFields([makeMap("output.with")], initializeTask);
    expect(result).toHaveLength(0);
  });

  it("excludes a map field whose object has no entries", () => {
    const result = filterReadOnlyFields([makeMap("with.arguments")], { with: { arguments: {} } });
    expect(result).toHaveLength(0);
  });

  it("excludes a map field when the path holds an array (not an object)", () => {
    const result = filterReadOnlyFields([makeMap("items")], { items: [1, 2, 3] });
    expect(result).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// filterReadOnlyFields — json fields
// ---------------------------------------------------------------------------

describe("filterReadOnlyFields — json fields", () => {
  it("includes a json field when the path has a defined object value", () => {
    const result = filterReadOnlyFields([makeJson("data")], { data: { key: "val" } });
    expect(result).toHaveLength(1);
  });

  it("includes a json field when the value is null (null is valid JSON)", () => {
    const result = filterReadOnlyFields([makeJson("data")], { data: null });
    expect(result).toHaveLength(1);
  });

  it("includes a json field when the value is false (falsy but defined)", () => {
    const result = filterReadOnlyFields([makeJson("data")], { data: false });
    expect(result).toHaveLength(1);
  });

  it("includes a json field when the value is 0", () => {
    const result = filterReadOnlyFields([makeJson("data")], { data: 0 });
    expect(result).toHaveLength(1);
  });

  it("includes a json field when the value is an empty string", () => {
    // Unlike scalar fields, empty string is a valid JSON string worth displaying.
    const result = filterReadOnlyFields([makeJson("data")], { data: "" });
    expect(result).toHaveLength(1);
  });

  it("excludes a json field when the path is absent (value is undefined)", () => {
    const result = filterReadOnlyFields([makeJson("data")], {});
    expect(result).toHaveLength(0);
  });

  it("excludes a json field when an intermediate path segment is missing", () => {
    const result = filterReadOnlyFields([makeJson("emit.event.with.data")], {
      emit: { event: {} },
    });
    expect(result).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// filterReadOnlyFields — one-of fields
// ---------------------------------------------------------------------------

describe("filterReadOnlyFields — one-of fields", () => {
  it("always includes a root-level one-of (path === __root__)", () => {
    const result = filterReadOnlyFields([makeOneOf("__root__")], {});
    expect(result).toHaveLength(1);
  });

  it("includes a property-level one-of when the task has a value at that path", () => {
    const result = filterReadOnlyFields([makeOneOf("set.startEvent")], initializeTask);
    expect(result).toHaveLength(1);
  });

  it("excludes a property-level one-of when the task has no value at that path", () => {
    const result = filterReadOnlyFields([makeOneOf("output.as")], initializeTask);
    expect(result).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// selectedVariantIndexFromSentinels
// ---------------------------------------------------------------------------

describe("selectedVariantIndexFromSentinels", () => {
  const field: OneOfField = {
    kind: "one-of",
    path: "choice",
    label: "choice",
    required: false,
    variants: [
      { label: "A", fields: [], matchesData: () => false, constWrites: {} },
      { label: "B", fields: [], matchesData: () => false, constWrites: {} },
    ],
  };

  it.each([
    {
      name: "the variant named by the sentinel",
      sentinels: { [sentinelPath("choice")]: "B" },
      expected: 1,
    },
    {
      name: "the first variant when no sentinel is set and no data matches",
      sentinels: {},
      expected: 0,
    },
  ])("selects $name", ({ sentinels, expected }) => {
    expect(selectedVariantIndexFromSentinels(field, sentinels, {})).toBe(expected);
  });
});

// ---------------------------------------------------------------------------
// forEachField
// ---------------------------------------------------------------------------

describe("forEachField", () => {
  const tree: FormFieldDescriptor[] = [
    leaf("top"),
    {
      kind: "object",
      path: "obj",
      label: "Obj",
      required: false,
      children: [leaf("obj.child")],
    },
    {
      kind: "section",
      path: COMMON_FIELDS_PATH,
      label: "Common",
      required: false,
      children: [leaf("if")],
    },
    {
      kind: "one-of",
      path: "choice",
      label: "Choice",
      required: false,
      variants: [
        { label: "A", fields: [leaf("choice.a")], matchesData: () => true, constWrites: {} },
        { label: "B", fields: [leaf("choice.b")], matchesData: () => false, constWrites: {} },
      ],
    },
  ];

  it("visits parents before their children, entering objects, sections and every variant", () => {
    const visited: string[] = [];
    forEachField(tree, (field) => visited.push(field.path));
    expect(visited).toEqual([
      "top",
      "obj",
      "obj.child",
      COMMON_FIELDS_PATH,
      "if",
      "choice",
      "choice.a",
      "choice.b",
    ]);
  });

  it("does nothing for an empty list", () => {
    const visited: string[] = [];
    forEachField([], (field) => visited.push(field.path));
    expect(visited).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// collectFormListPaths
// ---------------------------------------------------------------------------

describe("collectFormListPaths", () => {
  it("collects paths for ordered-map and event-filter-list fields recursively", () => {
    const fields: FormFieldDescriptor[] = [
      {
        kind: "ordered-map",
        path: "switch.cases",
        label: "Cases",
        required: false,
        itemFields: [],
      },
      {
        kind: "object",
        path: "listen",
        label: "Listen",
        required: false,
        children: [
          {
            kind: "event-filter-list",
            path: "listen.to",
            label: "To",
            required: false,
            itemFields: [],
            itemLabel: "Event",
          },
        ],
      },
      {
        kind: "one-of",
        path: "choice",
        label: "Choice",
        required: false,
        variants: [
          {
            label: "Var1",
            matchesData: () => true,
            constWrites: {},
            fields: [
              {
                kind: "ordered-map",
                path: "choice.nested",
                label: "Nested Map",
                required: false,
                itemFields: [],
              },
            ],
          },
        ],
      },
      {
        kind: "string",
        path: "name",
        label: "Name",
        required: false,
        multiline: false,
        isRuntimeExpression: false,
      },
    ];

    const result = collectFormListPaths(fields);
    expect(result).toEqual(new Set(["switch.cases", "listen.to", "choice.nested"]));
  });

  it("returns empty set when no list fields are present", () => {
    const fields: FormFieldDescriptor[] = [
      {
        kind: "string",
        path: "name",
        label: "Name",
        required: false,
        multiline: false,
        isRuntimeExpression: false,
      },
    ];
    expect(collectFormListPaths(fields)).toEqual(new Set());
  });
});

// ---------------------------------------------------------------------------
// collectValueMapFields
// ---------------------------------------------------------------------------

describe("collectValueMapFields", () => {
  it("collects EnumFields that have valueMap defined across objects and oneOfs", () => {
    const backoffField: EnumField = {
      kind: "enum",
      path: "catch.retry.backoff",
      label: "Backoff",
      required: false,
      options: ["constant", "exponential"],
      valueMap: {
        constant: { constant: {} },
        exponential: { exponential: {} },
      },
    };
    const plainEnumField: EnumField = {
      kind: "enum",
      path: "method",
      label: "Method",
      required: false,
      options: ["get", "post"],
    };

    const fields: FormFieldDescriptor[] = [
      plainEnumField,
      {
        kind: "object",
        path: "catch",
        label: "Catch",
        required: false,
        children: [
          {
            kind: "one-of",
            path: "catch.retry",
            label: "Retry",
            required: false,
            variants: [
              {
                label: "Policy",
                matchesData: () => true,
                constWrites: {},
                fields: [backoffField],
              },
            ],
          },
        ],
      },
    ];

    const result = collectValueMapFields(fields);
    expect(result).toEqual([backoffField]);
  });

  it("returns empty array when no valueMap fields exist", () => {
    const fields: FormFieldDescriptor[] = [
      { kind: "enum", path: "mode", label: "Mode", required: false, options: ["a", "b"] },
    ];
    expect(collectValueMapFields(fields)).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// valueMapModelValue
// ---------------------------------------------------------------------------

describe("valueMapModelValue", () => {
  const withInner: EnumField = {
    kind: "enum",
    path: "catch.retry.backoff",
    label: "Backoff",
    required: false,
    options: ["constant"],
    valueMap: { constant: { constant: {} } },
    innerObjectFormat: "yaml",
  };
  const withoutInner: EnumField = {
    kind: "enum",
    path: "mode",
    label: "Mode",
    required: false,
    options: ["fast"],
    valueMap: { fast: { speed: "fast" } },
  };

  it.each([
    ["an empty key", withInner, "", {}, undefined],
    [
      "an inner object format",
      withInner,
      "constant",
      { delay: "PT1S" },
      { constant: { delay: "PT1S" } },
    ],
    ["no inner object format", withoutInner, "fast", {}, { speed: "fast" }],
    ["an unknown key without inner object format", withoutInner, "slow", {}, undefined],
  ])("handles %s", (_label, field, key, inner, expected) => {
    expect(valueMapModelValue(field, key, inner)).toEqual(expected);
  });
});

// ---------------------------------------------------------------------------
// collectWholeValuePaths
// ---------------------------------------------------------------------------

describe("collectWholeValuePaths", () => {
  it("collects paths for map and json fields", () => {
    const fields: FormFieldDescriptor[] = [
      { kind: "map", path: "set", label: "Set", required: false },
      {
        kind: "object",
        path: "with",
        label: "With",
        required: false,
        children: [
          { kind: "json", path: "with.data", label: "Data", required: false, format: "yaml" },
        ],
      },
    ];

    const result = collectWholeValuePaths(fields, {});
    expect(result).toEqual(new Set(["set", "with.data"]));
  });

  it("evaluates one-of variants using task data matching", () => {
    const fields: FormFieldDescriptor[] = [
      {
        kind: "one-of",
        path: "call",
        label: "Call",
        required: false,
        variants: [
          {
            label: "HTTP",
            matchesData: (data) => data === "http",
            constWrites: {},
            fields: [{ kind: "map", path: "with.headers", label: "Headers", required: false }],
          },
          {
            label: "MCP",
            matchesData: (data) => data === "mcp",
            constWrites: {},
            fields: [
              {
                kind: "json",
                path: "with.params",
                label: "Params",
                required: false,
                format: "json",
              },
            ],
          },
        ],
      },
    ];

    const resultHttp = collectWholeValuePaths(fields, { call: "http" });
    expect(resultHttp).toEqual(new Set(["with.headers"]));

    const resultMcp = collectWholeValuePaths(fields, { call: "mcp" });
    expect(resultMcp).toEqual(new Set(["with.params"]));
  });
});

describe("filterReadOnlyFields on a section", () => {
  const str = (path: string): FormFieldDescriptor => ({
    kind: "string",
    path,
    label: path,
    required: false,
    multiline: false,
    isRuntimeExpression: false,
  });
  const section: FormFieldDescriptor = {
    kind: "section",
    path: COMMON_FIELDS_PATH,
    label: "",
    required: false,
    children: [str("if"), str("other")],
  };

  // Kept whole, so the drill row can count its set children; the opened level filters its own children.
  it.each([
    ["keeps the whole section when any child is set", { if: "${ .ok }" }, [section]],
    ["drops the section when nothing in it is set", {}, []],
  ])("%s", (_name, task, expected) => {
    expect(filterReadOnlyFields([section], task)).toEqual(expected);
  });
});

const model = parseFixture(RAISE_BOTH_ERROR_SHAPES_WORKFLOW);
const raiseFields = getFormFieldsForNodeType("raise");
const taskAt = (nodeId: string) => nodeAt(model, nodeId).data.task as Record<string, unknown>;

// ---------------------------------------------------------------------------
// Variant sentinels
//
// `computeSentinelDefaults` records which variant each one-of has committed, so the
// footer can tell "the user moved the selector" apart from "the user edited a field".
// A raise task's error is a one-of whose variant holds fields at child paths, so a parent
// and its children compete for the same slot.
// ---------------------------------------------------------------------------

describe("computeSentinelDefaults", () => {
  // The error's type, instance, title and detail are single text fields, so they have no
  // picker and no sentinel of their own.
  it.each([
    ["/do/raiseInline", "Raise Error Definition"],
    ["/do/raiseByReference", "Raise Error Reference"],
  ])("records only the error's own selection for %s", (nodeId, selected) => {
    const sentinels = computeSentinelDefaults(raiseFields, taskAt(nodeId));

    expect(sentinels.raise).toEqual({ error: { [SENTINEL_SELF_KEY]: selected } });
  });

  describe("when several variants match the data", () => {
    const overlapping: OneOfField = {
      kind: "one-of",
      path: "with",
      label: "with",
      required: false,
      variants: [
        { label: "A", fields: [], matchesData: () => true, constWrites: {} },
        { label: "B", fields: [], matchesData: () => true, constWrites: {} },
        { label: "C", fields: [], matchesData: () => false, constWrites: {} },
      ],
    };
    const labelOf = (current: Record<string, string>) =>
      (computeSentinelDefaults([overlapping], {}, current).with as Record<string, string>)[
        SENTINEL_SELF_KEY
      ];

    it("keeps the saved selection when it is one of the matches", () => {
      expect(labelOf({ with: "B" })).toBe("B");
    });

    it("keeps the saved selection even when it matches no data", () => {
      expect(labelOf({ with: "C" })).toBe("C");
    });

    it("takes the first match when nothing is saved", () => {
      expect(labelOf({})).toBe("A");
    });
  });

  const oneOfAt = (path: string): OneOfField => ({
    kind: "one-of",
    path,
    label: "x",
    required: false,
    variants: [{ label: "A", fields: [], matchesData: () => true, constWrites: {} }],
  });

  it.each(["__proto__.polluted", "constructor.prototype.polluted", "a.prototype.polluted"])(
    "writes nothing for the unsafe path %s",
    (path) => {
      const sentinels = computeSentinelDefaults([oneOfAt(path)], {});

      expect(sentinels).toEqual({});
      expect(({} as Record<string, unknown>).polluted).toBeUndefined();
      expect((Object.prototype as Record<string, unknown>).polluted).toBeUndefined();
    },
  );

  // An inherited object, not a built-in like `toString`: a function is replaced with or without the own-key check.
  it("writes to an own branch when a safe path names an inherited object", () => {
    const inherited = {};
    Object.defineProperty(Object.prototype, "inheritedGroup", {
      value: inherited,
      configurable: true,
      writable: true,
    });
    try {
      const sentinels = computeSentinelDefaults([oneOfAt("inheritedGroup.child")], {});

      expect(Object.hasOwn(sentinels, "inheritedGroup")).toBe(true);
      expect(sentinels.inheritedGroup).toEqual({ child: { [SENTINEL_SELF_KEY]: "A" } });
      expect(inherited).toEqual({});
    } finally {
      delete (Object.prototype as Record<string, unknown>).inheritedGroup;
    }
  });
});

describe("computeSentinelDefaults with a live selection made against older data", () => {
  const tryFields = getFormFieldsForNodeType("try");
  const REFERENCE = "Retry Policy Reference";
  const DEFINITION = "Retry Policy Definition";
  const retryLabel = (retry: unknown, live: Record<string, string>): string =>
    (
      computeSentinelDefaults(
        tryFields,
        { try: [], catch: retry === undefined ? {} : { retry } },
        live,
      ).catch as Record<string, Record<string, string>>
    ).retry![SENTINEL_SELF_KEY]!;

  // The node's task before the diagram caught up with an Apply had `retry: default` (Reference);
  // the applied task has a definition: the data decides, not the stale selection.
  it.each([
    ["a definition under the reference option", { when: "${ .retryable }" }, REFERENCE, DEFINITION],
    [
      "a definition holding only a backoff key under the reference option",
      { backoff: { exponential: {} } },
      REFERENCE,
      DEFINITION,
    ],
    ["a reference under the definition option", "default", DEFINITION, REFERENCE],
    // An empty value still has a type: a string fits the reference, an object the definition
    ["an empty string under the definition option", "", DEFINITION, REFERENCE],
    ["an empty object under the reference option", {}, REFERENCE, DEFINITION],
    // A value no option matches opens on the first option, as when the task is loaded
    ["a value no option matches under the reference option", 42, REFERENCE, DEFINITION],
  ])("takes the option the task's value matches for %s", (_label, retry, live, expected) => {
    expect(retryLabel(retry, { "catch.retry": live })).toBe(expected);
  });

  // A field cleared on Apply has nothing to match: the chosen option stays.
  it.each([
    ["holds no value", undefined, DEFINITION],
    ["is null", null, DEFINITION],
    ["matches the live option", "default", REFERENCE],
  ])("keeps the live option when the task's value %s", (_label, retry, live) => {
    expect(retryLabel(retry, { "catch.retry": live })).toBe(live);
  });

  it("follows the data when there is no live selection", () => {
    expect(retryLabel({ when: "${ .retryable }" }, {})).toBe(DEFINITION);
    expect(retryLabel("default", { "catch.retry": "" })).toBe(REFERENCE);
  });
});

describe("computeSentinelDefaults with an option chosen by its presence key alone", () => {
  const runFields = getFormFieldsForNodeType("run");
  const runLabel = (run: unknown, live: Record<string, string>): string =>
    (computeSentinelDefaults(runFields, { run }, live).run as Record<string, string>)[
      SENTINEL_SELF_KEY
    ]!;

  it.each([
    ["Run Container", { container: {} }, "Run Shell", "Run Container"],
    ["Run Shell", { shell: {} }, "Run Container", "Run Shell"],
  ])(
    "takes the %s option when the task holds only its empty key",
    (_label, run, live, expected) => {
      expect(runLabel(run, { run: live })).toBe(expected);
    },
  );

  // `run: {}` holds no option's key (Apply writes the chosen one, `shell: {}`): like a task
  // loaded with it, it opens on the first option.
  it("opens an empty run on the first option", () => {
    expect(runLabel({}, { run: "Run Shell" })).toBe("Run Container");
  });
});

describe("computeSentinelDefaults inside event-filter lists", () => {
  it("seeds no option for an entry's source, which is one text field", () => {
    const task = {
      listen: { to: { all: [{ with: { source: "${ .s }" } }, { with: { source: "https://x" } }] } },
    };
    const fields = getFormFieldsForNodeType("listen");
    const flat = flattenSentinels({ [SENTINEL_KEY]: computeSentinelDefaults(fields, task) });
    expect(flat[sentinelPath("listen.to.all.0.with.source")]).toBeUndefined();
    expect(flat[sentinelPath("listen.to.all.1.with.source")]).toBeUndefined();
  });
});

describe("collectWholeValuePaths: keyed objects", () => {
  it("treats correlate as one whole value", () => {
    const task = {
      listen: { to: { one: { with: { type: "t" }, correlate: { k: { from: ".a" } } } } },
    };
    expect(collectWholeValuePaths(getFormFieldsForNodeType("listen"), task)).toContain(
      "listen.to.one.correlate",
    );
  });
});
