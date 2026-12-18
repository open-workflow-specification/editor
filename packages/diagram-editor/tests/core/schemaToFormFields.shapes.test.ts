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
import {
  CUSTOM_FIELDS_KEY,
  ROOT_ONE_OF_PATH,
  schemaToFormFields,
  type FormFieldDescriptor,
  type OneOfField,
  type OneOfVariant,
} from "../../src/core/schemaToFormFields";

type Schema = Record<string, unknown>;

/** Fields of an object schema holding the single property `v`. */
function fieldsOf(prop: Schema, defs?: Schema): FormFieldDescriptor[] {
  return schemaToFormFields({ type: "object", properties: { v: prop } }, defs);
}

function fieldAt(fields: readonly FormFieldDescriptor[], path: string): FormFieldDescriptor {
  const field = fields.find((f) => f.path === path);
  if (field === undefined) throw new Error(`no field at ${path}`);
  return field;
}

function oneOfAt(fields: readonly FormFieldDescriptor[], path: string): OneOfField {
  const field = fieldAt(fields, path);
  if (field.kind !== "one-of") throw new Error(`${path} is ${field.kind}, not one-of`);
  return field;
}

function variant(oneOf: OneOfField, label: string): OneOfVariant {
  const found = oneOf.variants.find((v) => v.label === label);
  if (found === undefined) throw new Error(`no variant ${label}`);
  return found;
}

const EXPRESSION: Schema = { type: "string", pattern: "^\\s*\\$\\{.+\\}\\s*$" };

describe("one-of options that are plain values", () => {
  const oneOf = oneOfAt(
    fieldsOf({
      oneOf: [{ type: "string", enum: ["a", "b"] }, { type: "integer" }, { type: "boolean" }],
    }),
    "v",
  );

  it("builds an enum, a number and a boolean option at the one-of's path", () => {
    expect(oneOf.variants.map((v) => [v.label, v.fields[0]?.kind, v.fields[0]?.path])).toEqual([
      ["string", "enum", "v"],
      ["integer", "number", "v"],
      ["boolean", "boolean", "v"],
    ]);
    expect(oneOf.variants[0]?.fields[0]).toMatchObject({ options: ["a", "b"] });
  });

  it("matches each option by the value's type", () => {
    const [enumOption, numberOption, booleanOption] = oneOf.variants;
    expect(enumOption?.matchesData("a")).toBe(true);
    expect(enumOption?.matchesData(1)).toBe(false);
    expect(numberOption?.matchesData(2)).toBe(true);
    expect(numberOption?.matchesData("2")).toBe(false);
    expect(booleanOption?.matchesData(false)).toBe(true);
    expect(booleanOption?.matchesData("false")).toBe(false);
  });
});

describe("matchesData", () => {
  it("claims non-expression strings for a URI anyOf option", () => {
    const oneOf = oneOfAt(
      fieldsOf({
        oneOf: [
          {
            anyOf: [
              { type: "string", format: "uri" },
              { type: "string", format: "uri-template" },
            ],
          },
          { type: "object", properties: { a: { type: "string" } } },
        ],
      }),
      "v",
    );
    const uri = variant(oneOf, "URI");
    expect(uri.fields[0]).toMatchObject({ kind: "string", path: "v" });
    expect(uri.matchesData("https://example.com")).toBe(true);
    expect(uri.matchesData("${ .url }")).toBe(false);
    expect(uri.matchesData(1)).toBe(false);
  });

  it("matches a const-discriminated option only on that value", () => {
    const oneOf = oneOfAt(
      fieldsOf({
        oneOf: [
          {
            title: "A",
            type: "object",
            properties: { kind: { const: "a" }, x: { type: "string" } },
          },
          {
            title: "B",
            type: "object",
            properties: { kind: { const: "b" }, y: { type: "string" } },
          },
        ],
      }),
      "v",
    );
    const a = variant(oneOf, "A");
    expect(a.constWrites).toEqual({ kind: "a" });
    expect(a.matchesData({ kind: "a" })).toBe(true);
    expect(a.matchesData({ kind: "b" })).toBe(false);
    expect(a.matchesData("a")).toBe(false);
  });

  it("never matches an option with no type, properties or pattern", () => {
    const oneOf = oneOfAt(fieldsOf({ oneOf: [{ type: "number" }, { minLength: 1 }] }), "v");
    const untyped = variant(oneOf, "Option 2");
    expect(untyped.fields[0]?.kind).toBe("string");
    expect(untyped.matchesData("x")).toBe(false);
    expect(untyped.matchesData(1)).toBe(false);
  });

  it("labels an unconstrained option after its parent path, or 'Value' at the root", () => {
    const nested = oneOfAt(
      schemaToFormFields({ oneOf: [{}, { type: "number" }] }, undefined, undefined, "emit.data"),
      "emit.data",
    );
    expect(nested.variants[0]?.label).toBe("Data");

    const root = oneOfAt(schemaToFormFields({ oneOf: [{}, { type: "number" }] }), ROOT_ONE_OF_PATH);
    expect(root.label).toBe("Type");
    expect(root.variants[0]?.label).toBe("Value");
    expect(root.variants[0]?.matchesData(undefined)).toBe(true);
    expect(root.variants[0]?.matchesData("text")).toBe(false);
  });

  it("matches a structured-payload object option only on a present non-string value", () => {
    const fields = schemaToFormFields({
      type: "object",
      properties: { as: { oneOf: [{ type: "string" }, { type: "object" }] } },
    });
    const object = variant(oneOfAt(fields, "as"), "object");
    expect(object.fields[0]).toMatchObject({ kind: "json", isObject: true });
    expect(object.matchesData({})).toBe(true);
    expect(object.matchesData(undefined)).toBe(false);
    expect(object.matchesData("x")).toBe(false);
  });

  it("labels a titled map option with its title", () => {
    const oneOf = oneOfAt(
      fieldsOf({
        oneOf: [
          { type: "object", title: "HeaderMap", additionalProperties: { type: "string" } },
          EXPRESSION,
        ],
      }),
      "v",
    );
    expect(variant(oneOf, "Header Map").fields[0]).toMatchObject({
      kind: "map",
      stringValues: true,
    });
  });

  it("skips options that are not schema objects", () => {
    const oneOf = oneOfAt(
      fieldsOf({ oneOf: [true, { type: "number" }, { type: "boolean" }] }),
      "v",
    );
    expect(oneOf.variants.map((v) => v.label)).toEqual(["number", "boolean"]);
  });
});

describe("$ref handling", () => {
  it.each([
    ["a missing definition", "#/$defs/missing", { other: { type: "number" } }],
    ["a non-local reference", "https://example.com/schema.json", { other: { type: "number" } }],
    ["no $defs at all", "#/$defs/other", undefined],
    ["a definition that is not an object", "#/$defs/other", { other: true }],
  ])("leaves an unresolved reference as a plain string field (%s)", (_label, $ref, defs) => {
    expect(fieldsOf({ $ref }, defs)).toEqual([
      {
        kind: "string",
        path: "v",
        label: "v",
        required: false,
        multiline: false,
        isRuntimeExpression: false,
      },
    ]);
  });

  it("unions properties and required written beside a $ref", () => {
    const fields = fieldsOf(
      { $ref: "#/$defs/obj", properties: { b: { type: "string" } }, required: ["b"] },
      {
        obj: { type: "object", properties: { a: { type: "string" } }, required: ["a"] },
      },
    );
    const object = fieldAt(fields, "v");
    if (object.kind !== "object") throw new Error("expected an object");
    expect(object.children.map((c) => [c.path, c.required])).toEqual([
      ["v.a", true],
      ["v.b", true],
    ]);
  });
});

describe("field kinds detected by shape", () => {
  it("detects a duration by its ^P pattern", () => {
    expect(fieldsOf({ type: "string", pattern: "^P(\\d+D)?$" })[0]?.kind).toBe("duration");
  });

  it("edits an array of non-objects, non-strings as JSON", () => {
    expect(fieldsOf({ type: "array", items: { type: "number" } })[0]).toMatchObject({
      kind: "json",
      format: "yaml",
    });
  });

  it("skips a property whose schema is not an object", () => {
    expect(
      schemaToFormFields({ type: "object", properties: { a: true, b: { type: "number" } } }),
    ).toEqual([{ kind: "number", path: "b", label: "b", required: false }]);
  });

  it("adds a custom-fields map carrying the additionalProperties description", () => {
    const object = fieldAt(
      fieldsOf({
        type: "object",
        properties: { id: { type: "string" } },
        additionalProperties: { type: "string", description: "Extension attributes" },
      }),
      "v",
    );
    if (object.kind !== "object") throw new Error("expected an object");
    expect(object.children.at(-1)).toEqual({
      kind: "map",
      path: `v.${CUSTOM_FIELDS_KEY}`,
      label: "Custom fields",
      description: "Extension attributes",
      required: false,
      customFieldsOf: { objectPath: "v", fixedKeys: ["id"] },
    });
  });

  it("detects keyed objects whose value schema is a $ref", () => {
    const field = fieldAt(
      fieldsOf(
        { type: "object", additionalProperties: { $ref: "#/$defs/entry" } },
        { entry: { type: "object", properties: { from: { type: "string" } }, required: ["from"] } },
      ),
      "v",
    );
    expect(field.kind).toBe("keyed-objects");
    if (field.kind !== "keyed-objects") return;
    expect(field.itemFields.map((f) => [f.path, f.required])).toEqual([["from", true]]);
  });

  it("falls back to a map when a keyed-object $ref does not resolve", () => {
    expect(
      fieldsOf({ type: "object", additionalProperties: { $ref: "#/$defs/missing" } }, {})[0]?.kind,
    ).toBe("map");
  });

  it("detects a task list by a task $ref outside the local $defs", () => {
    const fields = fieldsOf({
      type: "array",
      items: { type: "object", additionalProperties: { $ref: "other.json#/$defs/task" } },
    });
    expect(fields[0]?.kind).toBe("child-task-list");
  });

  it("does not treat single-key items without properties as an ordered map", () => {
    const fields = fieldsOf({
      type: "array",
      items: { type: "object", minProperties: 1, maxProperties: 1, additionalProperties: true },
    });
    expect(fields[0]?.kind).toBe("json");
  });

  it("detects event-filter items through a $ref and labels entries with their title", () => {
    const field = fieldAt(
      fieldsOf(
        { type: "array", items: { $ref: "#/$defs/filter" } },
        {
          filter: {
            title: "EventFilter",
            type: "object",
            properties: { with: { type: "object" }, correlate: { type: "object" } },
            required: ["with"],
          },
        },
      ),
      "v",
    );
    expect(field).toMatchObject({ kind: "event-filter-list", itemLabel: "Event Filter" });
  });

  it("returns a single root option's fields directly", () => {
    const fields = schemaToFormFields({
      oneOf: [{ type: "object", properties: { a: { type: "string" } } }, true],
    });
    expect(fields.map((f) => f.path)).toEqual(["a"]);
  });

  it("labels event-filter entries after the list when the items have no title", () => {
    const field = fieldAt(
      fieldsOf({
        type: "array",
        items: {
          type: "object",
          properties: { with: { type: "object" }, correlate: { type: "object" } },
          required: ["with"],
        },
      }),
      "v",
    );
    expect(field).toMatchObject({ kind: "event-filter-list", itemLabel: "v" });
  });

  it("ignores a not-enum with no string values", () => {
    expect(fieldsOf({ type: "string", not: { enum: [1, 2] } })[0]).not.toHaveProperty("notOneOf");
  });

  it("hands a required loose wrapper's flag to its only object child", () => {
    const fields = schemaToFormFields({
      type: "object",
      required: ["event"],
      properties: {
        event: {
          type: "object",
          additionalProperties: true,
          properties: { with: { type: "object", properties: { id: { type: "string" } } } },
        },
      },
    });
    expect(fields).toHaveLength(1);
    expect(fields[0]).toMatchObject({ kind: "object", path: "event.with", required: true });
  });

  it("unwraps a single object option into its own fields", () => {
    const fields = fieldsOf({
      oneOf: [{ type: "object", properties: { a: { type: "string" } }, required: ["a"] }],
    });
    expect(fields.map((f) => [f.kind, f.path])).toEqual([["string", "v.a"]]);
  });
});

describe("value-map enums (backoff shape)", () => {
  const defs: Schema = { empty: { type: "object" } };

  it("emits an enum with a value map, following a $ref to the empty value", () => {
    const field = fieldAt(
      fieldsOf(
        {
          oneOf: [
            { properties: { constant: {} } },
            { properties: { exponential: { $ref: "#/$defs/empty" } } },
            { properties: { linear: { $ref: "#/$defs/missing" } } },
          ],
        },
        defs,
      ),
      "v",
    );
    expect(field).toMatchObject({
      kind: "enum",
      options: ["constant", "exponential", "linear"],
      valueMap: { constant: { constant: {} }, exponential: { exponential: {} } },
      innerObjectFormat: "yaml",
    });
  });

  it.each([
    [
      "a value with properties",
      [
        { properties: { constant: { properties: { x: { type: "string" } } } } },
        { properties: { linear: {} } },
      ],
    ],
    [
      "a value with additionalProperties",
      [
        { properties: { constant: { additionalProperties: true } } },
        { properties: { linear: {} } },
      ],
    ],
    [
      "a value that is not a schema object",
      [{ properties: { constant: true } }, { properties: { linear: {} } }],
    ],
    [
      "several keys in one option",
      [{ properties: { a: {}, b: {} } }, { properties: { linear: {} } }],
    ],
    ["an option that is not an object", [true, { properties: { linear: {} } }]],
    ["an option without properties", [{ type: "string" }, { properties: { linear: {} } }]],
    ["a single option", [{ properties: { constant: {} } }]],
  ])("rejects %s", (_label, oneOf) => {
    const kinds = fieldsOf({ oneOf }).map((f) => f.kind);
    expect(kinds).not.toContain("enum");
  });
});

describe("conditional fields (if / then / else)", () => {
  const conditional = (extra: Schema): FormFieldDescriptor[] =>
    schemaToFormFields({
      type: "object",
      properties: {
        mode: { type: "string", enum: ["a", "b"] },
        extra: { type: "string" },
      },
      if: { properties: { mode: { const: "a" } } },
      then: { required: ["extra"] }, // oxlint-disable-line unicorn/no-thenable
      else: { not: { required: ["extra"] } },
      ...extra,
    });

  it("asks for the keys `then` requires only while the tested key holds the const", () => {
    expect(fieldAt(conditional({}), "extra")).toMatchObject({
      required: true,
      requiredWhen: { key: "mode", value: "a" },
    });
  });

  it.each([
    ["no else.not", { else: {} }],
    ["no else", { else: undefined }],
    [
      "several tested keys",
      { if: { properties: { mode: { const: "a" }, extra: { const: "x" } } } },
    ],
    ["no const in the test", { if: { properties: { mode: { enum: ["a"] } } } }],
    ["no tested properties", { if: { required: ["mode"] } }],
    ["keys `else` does not forbid", { else: { not: { required: ["mode"] } } }],
    ["nothing required by then", { then: {} }], // oxlint-disable-line unicorn/no-thenable
  ])("ignores a condition with %s", (_label, extra) => {
    const field = fieldAt(conditional(extra), "extra");
    expect(field.required).toBe(false);
    expect(field).not.toHaveProperty("requiredWhen");
  });
});

describe("union flattening", () => {
  it("flattens a nested oneOf without properties, also through a $ref", () => {
    const oneOf = oneOfAt(
      fieldsOf(
        {
          oneOf: [
            { $ref: "#/$defs/scalar" },
            { type: "object", properties: { a: { type: "string" } } },
          ],
        },
        { scalar: { oneOf: [{ type: "number" }, { type: "boolean" }] } },
      ),
      "v",
    );
    expect(oneOf.variants.map((v) => v.fields[0]?.kind)).toEqual(["number", "boolean", "string"]);
  });

  it("offers a forbidding union's options without the forbidden properties", () => {
    const oneOf = oneOfAt(
      fieldsOf({
        oneOf: [
          {
            properties: { until: false },
            oneOf: [
              {
                title: "Any",
                type: "object",
                properties: { any: { type: "array" }, until: { type: "string" } },
                required: ["any"],
              },
              { title: "Literal", type: "string" },
            ],
          },
          {
            title: "Full",
            type: "object",
            properties: { all: { type: "array" }, until: { type: "string" } },
            required: ["all"],
          },
        ],
      }),
      "v",
    );
    expect(oneOf.variants.map((v) => v.label)).toEqual(["Any", "Literal", "Full"]);
    expect(variant(oneOf, "Any").fields.map((f) => f.path)).toEqual(["v.any"]);
    expect(variant(oneOf, "Full").fields.map((f) => f.path)).toEqual(["v.all", "v.until"]);
  });

  it("keeps a union with real properties of its own as one option", () => {
    const oneOf = oneOfAt(
      fieldsOf({
        oneOf: [
          {
            title: "Mixed",
            type: "object",
            properties: { name: { type: "string" } },
            oneOf: [{ required: ["name"] }],
          },
          { type: "number" },
        ],
      }),
      "v",
    );
    expect(oneOf.variants.map((v) => v.label)).toEqual(["Mixed", "number"]);
  });
});

describe("base properties beside a oneOf", () => {
  it("prepends shared properties to every option, skipping non-object options", () => {
    const oneOf = oneOfAt(
      fieldsOf({
        type: "object",
        properties: { shared: { type: "string" } },
        oneOf: [
          { title: "A", type: "object", properties: { a: { type: "string" } }, required: ["a"] },
          { title: "B", type: "object", required: ["b"], properties: { b: { type: "number" } } },
          { title: "C", type: "object", properties: {} },
          true,
        ],
      }),
      "v",
    );
    expect(variant(oneOf, "A").fields.map((f) => f.path)).toEqual(["v.shared", "v.a"]);
    expect(variant(oneOf, "C").fields.map((f) => f.path)).toEqual(["v.shared"]);
  });
});

describe("structural one-of variants and presence keys", () => {
  const defs: Schema = {
    stdio: {
      type: "object",
      title: "StdioTransport",
      properties: { command: { type: "string" } },
      required: ["command"],
    },
    list: { type: "array", items: { type: "string" } },
    obj: { type: "object", properties: { x: { type: "string" } } },
  };

  it("builds one option per required key, following $refs and appending base fields", () => {
    const oneOf = oneOfAt(
      fieldsOf(
        {
          type: "object",
          properties: {
            stdio: { $ref: "#/$defs/stdio" },
            http: { type: "object", title: "object", properties: { url: { type: "string" } } },
            timeout: { type: "number" },
          },
          oneOf: [{ required: ["stdio"] }, { required: ["http"] }],
        },
        defs,
      ),
      "v",
    );
    expect(oneOf.variants.map((v) => [v.label, v.presenceKey])).toEqual([
      ["Stdio Transport", "stdio"],
      ["http", "http"],
    ]);
    const stdio = variant(oneOf, "Stdio Transport");
    expect(stdio.fields.map((f) => f.path)).toEqual(["v.stdio", "v.timeout"]);
    expect(stdio.fields[0]).toMatchObject({
      kind: "object",
      children: [{ path: "v.stdio.command", required: true }],
    });
    expect(stdio.matchesData({ stdio: {} })).toBe(true);
    expect(stdio.matchesData({ http: {} })).toBe(false);
  });

  it("falls back to a plain object for a single structural option", () => {
    const fields = fieldsOf(
      {
        type: "object",
        properties: { stdio: { $ref: "#/$defs/stdio" } },
        oneOf: [{ required: ["stdio"] }],
      },
      defs,
    );
    expect(fieldAt(fields, "v").kind).toBe("object");
  });

  it("marks a presence key that is a $ref to an array as holding a list", () => {
    const oneOf = oneOfAt(
      fieldsOf(
        {
          oneOf: [
            {
              title: "All",
              type: "object",
              properties: { all: { $ref: "#/$defs/list" } },
              required: ["all"],
            },
            {
              title: "One",
              type: "object",
              properties: { one: { $ref: "#/$defs/obj" } },
              required: ["one"],
            },
            { title: "Flag", type: "object", properties: { flag: true }, required: ["flag"] },
          ],
        },
        defs,
      ),
      "v",
    );
    expect(variant(oneOf, "All")).toMatchObject({ presenceKey: "all", presenceKeyHoldsList: true });
    expect(variant(oneOf, "One")).toMatchObject({ presenceKey: "one" });
    expect(variant(oneOf, "One")).not.toHaveProperty("presenceKeyHoldsList");
    expect(variant(oneOf, "Flag")).not.toHaveProperty("presenceKey");
    expect(variant(oneOf, "Flag").identifyingKeys).toEqual(["flag"]);
  });
});
