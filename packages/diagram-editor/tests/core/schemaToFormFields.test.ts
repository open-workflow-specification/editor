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
import { workflowSchema } from "@openworkflowspec/sdk";
import {
  COMMON_FIELDS_PATH,
  CUSTOM_FIELDS_KEY,
  ROOT_ONE_OF_PATH,
  RUNTIME_EXPRESSION_PATTERN,
  findOwnPathField,
  forEachField,
  schemaToFormFields,
} from "../../src/core/schemaToFormFields";
import { getFormFieldsForNodeType } from "../../src/core/schemaWalker";
import { TASK_TYPE_KEYS } from "../../src/core/taskTypes";
import { ASYNCAPI_DOC } from "../fixtures/taskValidation";
import type {
  OneOfField,
  OneOfVariant,
  StringField,
  ObjectField,
  EventFilterListField,
  KeyedObjectsField,
  EnumField,
  JsonField,
  FormFieldDescriptor,
  OrderedMapField,
  SectionField,
  MapField,
} from "../../src/core/schemaToFormFields";

/** A task's taskBase fields, which the walker groups into one section at the end. */
function commonFields(nodeType: string): FormFieldDescriptor[] {
  const section = getFormFieldsForNodeType(nodeType).find(
    (f): f is SectionField => f.kind === "section",
  );
  return section?.children ?? [];
}
describe("schemaToFormFields endpoint and oneOf unwrapping", () => {
  it("generates clean endpoint options for setTask input.schema.resource.endpoint", () => {
    const inputField = commonFields("set").find((f) => f.path === "input") as
      | ObjectField
      | undefined;
    expect(inputField).toBeDefined();

    const schemaOneOf = inputField?.children.find((f) => f.path === "input.schema") as
      | OneOfField
      | undefined;
    expect(schemaOneOf).toBeDefined();

    const externalVariant = schemaOneOf?.variants.find((v) => v.label === "Schema External");
    expect(externalVariant).toBeDefined();

    const resourceField = externalVariant?.fields.find(
      (f) => f.path === "input.schema.resource",
    ) as ObjectField | undefined;
    expect(resourceField).toBeDefined();

    const endpointOneOf = resourceField?.children.find(
      (f) => f.path === "input.schema.resource.endpoint",
    ) as OneOfField | undefined;
    expect(endpointOneOf).toBeDefined();

    // A URI and an expression are one text option, next to the endpoint configuration.
    expect(endpointOneOf?.variants.map((v) => v.label)).toEqual([
      "URI / Expression",
      "Endpoint Configuration",
    ]);

    const textVariant = endpointOneOf?.variants.find((v) => v.label === "URI / Expression");
    const textField = textVariant?.fields[0] as StringField;
    expect(textField.kind).toBe("string");
    expect(textField.isRuntimeExpression).toBe(false);
    expect(textField.hasExpressionAlternative).toBe(true);
    expect(textField.placeholder).toBe("https://example.com/api/{id} / ${...}");
  });

  /**
   * Regression: CallHTTP's `with.endpoint` offers one text option for a URI template or a
   * runtime expression, next to "Endpoint Configuration".
   */
  it("CallHTTP with.endpoint has URI / Expression and Endpoint Configuration options", () => {
    const fields = getFormFieldsForNodeType("call");
    const callOneOf = fields.find((f) => f.kind === "one-of") as OneOfField | undefined;
    const httpVariant = callOneOf?.variants.find((v) => v.label === "CallHTTP");
    expect(httpVariant).toBeDefined();

    const withField = httpVariant?.fields.find((f) => f.path === "with") as ObjectField | undefined;
    const endpointOneOf = withField?.children.find((f) => f.path === "with.endpoint") as
      | OneOfField
      | undefined;
    expect(endpointOneOf?.kind).toBe("one-of");
    expect(endpointOneOf?.variants.map((v) => v.label)).toEqual([
      "URI / Expression",
      "Endpoint Configuration",
    ]);

    const textField = endpointOneOf?.variants[0]?.fields[0] as StringField | undefined;
    expect(textField?.kind).toBe("string");
    expect(textField?.isRuntimeExpression).toBe(false);
    expect(textField?.placeholder).toBe("https://example.com/api/{id} / ${...}");
    expect(textField?.description).toBeUndefined();
  });

  it("generates a key-value MapField for CallGRPC with.arguments", () => {
    const fields = getFormFieldsForNodeType("call");
    const callOneOf = fields.find((f) => f.kind === "one-of") as OneOfField | undefined;
    expect(callOneOf).toBeDefined();

    const grpcVariant = callOneOf?.variants.find((v) => v.label === "CallGRPC");
    expect(grpcVariant).toBeDefined();

    const withField = grpcVariant?.fields.find((f) => f.path === "with") as ObjectField | undefined;
    expect(withField).toBeDefined();

    const argumentsField = withField?.children.find((f) => f.path === "with.arguments");
    expect(argumentsField).toBeDefined();
    expect(argumentsField?.kind).toBe("map");
  });
});

describe("schemaToFormFields emitTask event.with field variants", () => {
  /** Navigate to the emit.event.with object inside emitTask fields.
   * The `emit.event` wrapper is transparent (single-child object) and is hoisted away,
   * so `emit.with` is a direct child of `emit`. */
  function getWithChildren(format: "json" | "yaml" = "yaml") {
    const fields = getFormFieldsForNodeType("emit", format);
    const emitField = fields.find((f) => f.path === "emit") as ObjectField | undefined;
    // emit.event is hoisted: emit's children contain emit.event.with directly
    const withField = emitField?.children.find((f) => f.path === "emit.event.with") as
      | ObjectField
      | undefined;
    return withField?.children ?? [];
  }

  it("`data` emits a one-of with Data and Expression variants", () => {
    const withChildren = getWithChildren();
    const dataField = withChildren.find((f) => f.path === "emit.event.with.data") as
      | OneOfField
      | undefined;
    expect(dataField?.kind).toBe("one-of");
    const labels = dataField?.variants.map((v) => v.label);
    expect(labels).toContain("Data");
    expect(labels).toContain("Expression");
    // No separate YAML / JSON picker — the textarea always uses YAML serialisation
    // and accepts JSON input because js-yaml's load() is a superset of JSON.
    expect(labels).not.toContain("YAML");
    expect(labels).not.toContain("JSON");
  });

  it("`data` Data variant carries format 'yaml' when workflow format is yaml (default)", () => {
    const withChildren = getWithChildren("yaml");
    const dataField = withChildren.find((f) => f.path === "emit.event.with.data") as
      | OneOfField
      | undefined;
    const dataVariant = dataField?.variants.find((v) => v.label === "Data");
    const jsonField = dataVariant?.fields.find((f) => f.kind === "json") as JsonField | undefined;
    expect(jsonField?.format).toBe("yaml");
  });

  it("`data` Data variant carries format 'json' when workflow format is json", () => {
    const withChildren = getWithChildren("json");
    const dataField = withChildren.find((f) => f.path === "emit.event.with.data") as
      | OneOfField
      | undefined;
    const dataVariant = dataField?.variants.find((v) => v.label === "Data");
    const jsonField = dataVariant?.fields.find((f) => f.kind === "json") as JsonField | undefined;
    expect(jsonField?.format).toBe("json");
  });

  it("`data` Expression variant carries isRuntimeExpression:true and the ${...} placeholder", () => {
    const withChildren = getWithChildren();
    const dataField = withChildren.find((f) => f.path === "emit.event.with.data") as
      | OneOfField
      | undefined;
    const exprVariant = dataField?.variants.find((v) => v.label === "Expression");
    const stringField = exprVariant?.fields.find((f) => f.kind === "string") as
      | StringField
      | undefined;
    expect(stringField?.isRuntimeExpression).toBe(true);
    expect(stringField?.placeholder).toBe("${...}");
  });

  it("`data` Data variant auto-selects for structured values and absent data; Expression variant auto-selects for ${...} strings", () => {
    const withChildren = getWithChildren();
    const dataField = withChildren.find((f) => f.path === "emit.event.with.data") as
      | OneOfField
      | undefined;
    const dataVariant = dataField?.variants.find((v) => v.label === "Data");
    const exprVariant = dataField?.variants.find((v) => v.label === "Expression");
    // Data matches any non-string value — including absent (undefined/null)
    expect(dataVariant?.matchesData({ key: "val" })).toBe(true);
    expect(dataVariant?.matchesData([])).toBe(true);
    expect(dataVariant?.matchesData(42)).toBe(true);
    expect(dataVariant?.matchesData(false)).toBe(true);
    expect(dataVariant?.matchesData(null)).toBe(true);
    // undefined (absent field) → Data, so re-opening a task with no data defaults to Data
    expect(dataVariant?.matchesData(undefined)).toBe(true);
    // Expression only matches ${...} strings; plain strings and undefined go to Data
    expect(exprVariant?.matchesData("${.payload}")).toBe(true);
    expect(exprVariant?.matchesData("plain string")).toBe(false);
    expect(exprVariant?.matchesData(undefined)).toBe(false);
    // Data does NOT match strings
    expect(dataVariant?.matchesData("expression")).toBe(false);
    expect(dataVariant?.matchesData("${.payload}")).toBe(false);
  });
});

describe("schemaToFormFields emitTask transparent-wrapper elimination", () => {
  it("emit.event wrapper is hoisted: emit.event.with is a direct child of emit", () => {
    const fields = getFormFieldsForNodeType("emit");
    const emitField = fields.find((f) => f.path === "emit") as ObjectField | undefined;
    expect(emitField).toBeDefined();

    // emit.event should NOT appear as a child — it is a transparent single-child wrapper
    const eventChild = emitField?.children.find((f) => f.path === "emit.event");
    expect(eventChild).toBeUndefined();

    // emit.event.with SHOULD be a direct child of emit
    const withChild = emitField?.children.find((f) => f.path === "emit.event.with");
    expect(withChild).toBeDefined();
    expect(withChild?.kind).toBe("object");
  });

  // With `event` gone, removing an optional `with` would drop the required `event` too
  it("the hoisted `with` takes the required flag of the `event` it replaces", () => {
    const emitField = getFormFieldsForNodeType("emit").find((f) => f.path === "emit") as
      | ObjectField
      | undefined;
    expect(emitField?.children.find((f) => f.path === "emit.event.with")?.required).toBe(true);
  });
});

/** Every "Custom fields" map among `fields`, at any depth (one-of variants and list items too). */
function collectCustomFieldsMaps(fields: FormFieldDescriptor[]): MapField[] {
  return fields.flatMap((f): MapField[] => {
    if (f.kind === "map") return f.customFieldsOf ? [f] : [];
    if (f.kind === "object" || f.kind === "section") return collectCustomFieldsMaps(f.children);
    if (f.kind === "one-of") return f.variants.flatMap((v) => collectCustomFieldsMaps(v.fields));
    if (f.kind === "event-filter-list" || f.kind === "ordered-map")
      return collectCustomFieldsMaps(f.itemFields);
    return [];
  });
}

const EVENT_PROPERTY_KEYS = [
  "id",
  "source",
  "type",
  "time",
  "subject",
  "datacontenttype",
  "dataschema",
  "data",
];

describe("schemaToFormFields custom fields (properties beside additionalProperties)", () => {
  it("gives emit's event attributes an Custom fields map after its fixed fields", () => {
    const emitField = getFormFieldsForNodeType("emit").find((f) => f.path === "emit") as
      | ObjectField
      | undefined;
    const withField = emitField?.children.find((f) => f.path === "emit.event.with") as
      | ObjectField
      | undefined;

    expect(withField?.children.at(-1)).toEqual({
      kind: "map",
      path: `emit.event.with.${CUSTOM_FIELDS_KEY}`,
      label: "Custom fields",
      required: false,
      customFieldsOf: { objectPath: "emit.event.with", fixedKeys: EVENT_PROPERTY_KEYS },
    });
  });

  it("keeps emit.event hoisted: its own extra keys get no map", () => {
    const paths = collectCustomFieldsMaps(getFormFieldsForNodeType("emit")).map((f) => f.path);
    expect(paths).toEqual([`emit.event.with.${CUSTOM_FIELDS_KEY}`]);
  });

  // `until` (under Any) is a strategy of its own: all, any and one again.
  it("gives every listen strategy's event attributes one", () => {
    const paths = collectCustomFieldsMaps(getFormFieldsForNodeType("listen")).map((f) => f.path);
    expect(paths).toEqual([
      `with.${CUSTOM_FIELDS_KEY}`,
      `with.${CUSTOM_FIELDS_KEY}`,
      `with.${CUSTOM_FIELDS_KEY}`,
      `with.${CUSTOM_FIELDS_KEY}`,
      `listen.to.until.one.with.${CUSTOM_FIELDS_KEY}`,
      `listen.to.one.with.${CUSTOM_FIELDS_KEY}`,
    ]);
  });

  it.each(["set", "call", "run", "raise", "switch", "for", "fork", "try", "wait", "do"])(
    "gives %s none: no other schema has properties beside additionalProperties",
    (nodeType) => {
      expect(collectCustomFieldsMaps(getFormFieldsForNodeType(nodeType))).toEqual([]);
    },
  );
});

// ---------------------------------------------------------------------------
// Labels and placeholders
// ---------------------------------------------------------------------------

/** Every field as `path  kind  "label"  placeholder`, variants inlined, depth-first. */
function describeFields(fields: FormFieldDescriptor[], trail = ""): string[] {
  return fields.flatMap((f) => {
    const placeholder = f.kind === "string" && f.placeholder ? `  ph=${f.placeholder}` : "";
    const caption = f.kind === "string" && f.caption ? `  caption="${f.caption}"` : "";
    const line = `${trail}${f.path}  ${f.kind}  "${f.label}"${caption}${placeholder}`;
    if (f.kind === "object") return [line, ...describeFields(f.children, trail)];
    if (f.kind === "one-of")
      return [
        line,
        ...f.variants.flatMap((v) => [
          `${trail}  variant "${v.label}"`,
          ...describeFields(v.fields, `${trail}    `),
        ]),
      ];
    return [line];
  });
}

/** The task's own property, without the seven shared `taskBase` fields after it. */
function ownFields(nodeType: string): FormFieldDescriptor[] {
  const [own] = getFormFieldsForNodeType(nodeType);
  return own ? [own] : [];
}

/** Every field under `fields` whose path ends with `suffix`, through objects and variants. */
function fieldsEndingWith(fields: FormFieldDescriptor[], suffix: string): FormFieldDescriptor[] {
  return fields.flatMap((f) => {
    const own = f.path.endsWith(suffix) ? [f] : [];
    if (f.kind === "object" || f.kind === "section") {
      return [...own, ...fieldsEndingWith(f.children, suffix)];
    }
    if (f.kind === "one-of") {
      return [...own, ...f.variants.flatMap((v) => fieldsEndingWith(v.fields, suffix))];
    }
    return own;
  });
}

describe("schemaToFormFields string-only alternatives", () => {
  const ENDPOINT_EXAMPLE = "https://example.com/api/{id} / ${...}";
  // The date-time literal (schema `format: date-time`) shows an RFC 3339 example.
  const DATE_TIME_EXAMPLE = "2025-06-18T14:30:00Z / ${...}";

  // Each row: a node type, a path suffix, whether the schema has an expression alternative
  // and the placeholder the existing code already gave one of the alternatives. A URI literal
  // (by its schema `format`) merged with an expression shows the example URI.
  it.each<[string, string, boolean, string | undefined]>([
    ["call", ".endpoint.uri", true, ENDPOINT_EXAMPLE],
    ["emit", "event.with.source", true, ENDPOINT_EXAMPLE],
    ["listen", "with.source", true, ENDPOINT_EXAMPLE],
    ["emit", "event.with.dataschema", true, ENDPOINT_EXAMPLE],
    ["emit", "event.with.time", true, DATE_TIME_EXAMPLE],
    ["listen", "with.time", true, DATE_TIME_EXAMPLE],
    ["raise", "error.type", true, ENDPOINT_EXAMPLE],
    ["raise", "error.instance", true, "${...}"],
    ["raise", "error.title", true, "${...}"],
    ["raise", "error.detail", true, "${...}"],
    ["call", "oauth2.authority", false, undefined],
    ["call", "oidc.authority", false, undefined],
  ])("%s %s is one string field, no picker", (nodeType, suffix, hasExpression, placeholder) => {
    const matches = fieldsEndingWith(getFormFieldsForNodeType(nodeType), suffix);

    expect(matches.length).toBeGreaterThan(0);
    for (const field of matches) {
      expect(field.kind).toBe("string");
      const string = field as StringField;
      expect(string.isRuntimeExpression).toBe(false);
      expect(string.hasExpressionAlternative).toBe(hasExpression ? true : undefined);
      expect(string.placeholder).toBe(placeholder);
    }
  });
  // A merged field keeps its property's label, names the alternatives in its caption (the
  // literal options' names, then the expression's), and its tooltip holds the description of
  // the property and of each alternative.
  it.each<[string, string, string, string, string[]]>([
    [
      "call",
      ".endpoint.uri",
      "Uri",
      "URI / Expression",
      ["The endpoint's URI.", "The literal endpoint's URI.", "An expression based endpoint's URI."],
    ],
    [
      "emit",
      "event.with.source",
      "Source",
      "URI / Expression",
      [
        "Identifies the context in which an event happened. If not explicitly provided, runtime implementations generate it at emission time (e.g., from the workflow identity). If explicitly provided by the workflow author, the supplied value takes precedence.",
        "A runtime expression.",
      ],
    ],
    [
      "emit",
      "event.with.dataschema",
      "Dataschema",
      "URI / Expression",
      [
        "The schema describing the event format.",
        "The literal event data schema.",
        "An expression based event data schema.",
      ],
    ],
    [
      "raise",
      "error.type",
      "Type",
      "URI / Expression",
      [
        "A URI reference that identifies the error type.",
        "The literal error type.",
        "An expression based error type.",
      ],
    ],
    [
      "emit",
      "event.with.time",
      "Time",
      "Literal Time / Expression",
      ["When the event occured.", "A runtime expression."],
    ],
    [
      "call",
      "oauth2.authority",
      "Authority",
      "URI",
      ["The URI that references the OAuth2 authority to use."],
    ],
  ])(
    "%s %s is labelled %s, captioned %s, and describes every alternative",
    (nodeType, suffix, label, caption, parts) => {
      const matches = fieldsEndingWith(getFormFieldsForNodeType(nodeType), suffix);

      expect(matches.length).toBeGreaterThan(0);
      for (const field of matches) {
        expect(field.label).toBe(label);
        expect((field as StringField).caption).toBe(caption);
        expect(field.description).toBe(parts.join(" "));
      }
    },
  );

  it("names an option inside a picker after the alternatives, with no caption", () => {
    const [endpoint] = fieldsEndingWith(getFormFieldsForNodeType("call"), "with.endpoint");
    const option = (endpoint as OneOfField).variants.find((v) => v.label === "URI / Expression");
    expect(option?.fields[0]?.label).toBe("URI / Expression");
    expect((option?.fields[0] as StringField | undefined)?.caption).toBeUndefined();
  });

  // The string alternatives of an endpoint merge into one option; the object keeps its own.
  it.each(["call", "set", "run"])("every %s endpoint picker has two options", (nodeType) => {
    const pickers = fieldsEndingWith(getFormFieldsForNodeType(nodeType), "endpoint").filter(
      (f): f is OneOfField => f.kind === "one-of",
    );

    expect(pickers.length).toBeGreaterThan(0);
    for (const picker of pickers) {
      expect(picker.variants.map((v) => v.label)).toEqual([
        "URI / Expression",
        "Endpoint Configuration",
      ]);
    }
  });

  describe("string alternatives next to an object", () => {
    const EXPRESSION = {
      type: "string",
      title: "RuntimeExpression",
      pattern: "^\\s*\\$\\{.+\\}\\s*$",
    };
    const URI_TEMPLATE = { type: "string", title: "UriTemplate", format: "uri-template" };
    const CONFIG = { type: "object", title: "Config", properties: { a: { type: "string" } } };

    /** The one-of built for a property holding `oneOf`, as the form shows it. */
    function oneOfOf(options: unknown[]): OneOfField {
      const field = schemaToFormFields({
        type: "object",
        properties: { obj: { oneOf: options } },
      } as never).find((f) => f.path === "obj");
      return field as OneOfField;
    }

    // The merged option is named for what it takes only when the schema says it takes a URI.
    it.each<[string, unknown[], string[]]>([
      [
        "a URI template and an expression",
        [URI_TEMPLATE, EXPRESSION, CONFIG],
        ["URI / Expression", "Config"],
      ],
      ["an object first", [CONFIG, URI_TEMPLATE, EXPRESSION], ["Config", "URI / Expression"]],
      [
        "plain strings",
        [{ type: "string" }, { type: "string", minLength: 1 }, CONFIG],
        ["string", "Config"],
      ],
    ])("merges %s into one option", (_name, options, labels) => {
      expect(oneOfOf(options).variants.map((v) => v.label)).toEqual(labels);
    });

    it("selects the merged option for any string and the object for an object", () => {
      const [text, config] = oneOfOf([URI_TEMPLATE, EXPRESSION, CONFIG]).variants;

      expect(text?.matchesData("https://example.com")).toBe(true);
      expect(text?.matchesData("${ .url }")).toBe(true);
      expect(text?.matchesData({ uri: "https://example.com" })).toBe(false);
      expect(config?.matchesData({ uri: "https://example.com" })).toBe(true);
      expect(config?.matchesData("${ .url }")).toBe(false);
    });

    it("keeps a single string next to an object as its own option", () => {
      const variants = oneOfOf([{ type: "string" }, CONFIG]).variants;

      expect(variants).toHaveLength(2);
      expect((variants[0]!.fields[0] as StringField).hasExpressionAlternative).toBeUndefined();
    });

    it("labels a lone string alternative by its property, with no caption", () => {
      const field = schemaToFormFields({
        type: "object",
        properties: { obj: { description: "The object.", oneOf: [URI_TEMPLATE] } },
      } as never).find((f) => f.path === "obj") as StringField;

      expect(field.kind).toBe("string");
      expect(field.label).toBe("obj");
      expect(field.description).toBe("The object.");
      expect(field.caption).toBeUndefined();
    });

    it("unwraps string alternatives at the root of a schema into one field", () => {
      const fields = schemaToFormFields({ oneOf: [URI_TEMPLATE, EXPRESSION] } as never);

      expect(fields).toHaveLength(1);
      expect(fields[0]).toMatchObject({
        kind: "string",
        label: "URI / Expression",
        hasExpressionAlternative: true,
      });
    });
  });

  // An alternative that is an object holding a string property is a structural choice.
  it("keeps the picker of the authentication bearer choice", () => {
    const bearers = fieldsEndingWith(getFormFieldsForNodeType("call"), "authentication.bearer");

    expect(bearers.length).toBeGreaterThan(0);
    for (const field of bearers) expect(field.kind).toBe("one-of");
  });
});

describe("schemaToFormFields labels", () => {
  it.each([
    ["raise"],
    ["emit"],
    ["for"],
    ["fork"],
    ["listen"],
    ["run"],
    ["set"],
    ["switch"],
    ["try"],
    ["wait"],
  ])("labels the %s task's own property with its key, not its title", (nodeType) => {
    expect(getFormFieldsForNodeType(nodeType)[0]?.label).toBe(nodeType);
  });

  it("describes the raise task's error in full", () => {
    expect(describeFields(ownFields("raise"))).toMatchInlineSnapshot(`
      [
        "raise  object  "raise"",
        "raise.error  one-of  "Error"",
        "  variant "Raise Error Definition"",
        "    raise.error.type  string  "Type"  caption="URI / Expression"  ph=https://example.com/api/{id} / \${...}",
        "    raise.error.status  number  "Status"",
        "    raise.error.instance  string  "Instance"  caption="Literal Error Instance / Expression"  ph=\${...}",
        "    raise.error.title  string  "Title"  caption="Literal Error Title / Expression"  ph=\${...}",
        "    raise.error.detail  string  "Detail"  caption="Literal Error Details / Expression"  ph=\${...}",
        "  variant "Raise Error Reference"",
        "    raise.error  string  "Raise Error Reference"",
      ]
    `);
  });

  it("describes a task whose own property is a one-of", () => {
    expect(describeFields(ownFields("wait"))).toMatchInlineSnapshot(`
     [
       "wait  one-of  "wait"",
       "  variant "Duration Inline"",
       "    wait.days  number  "Days"",
       "    wait.hours  number  "Hours"",
       "    wait.minutes  number  "Minutes"",
       "    wait.seconds  number  "Seconds"",
       "    wait.milliseconds  number  "Milliseconds"",
       "  variant "Expression"",
       "    wait  string  "Expression"  ph=\${...}",
       "  variant "Duration Literal"",
       "    wait  duration  "Duration Literal"",
     ]
   `);
  });
});

describe("schemaToFormFields URI placeholders", () => {
  const API_ENDPOINT_EXAMPLE = "https://example.com/api/{id} / ${...}";

  /** Every placeholder in the task, so an absence assertion cannot pass vacuously. */
  const placeholdersIn = (fields: FormFieldDescriptor[]): string[] =>
    describeFields(fields)
      .filter((line) => line.includes("  ph="))
      .map((line) => line.slice(line.indexOf("  ph=") + 5));

  it("suggests an API endpoint where the path is one", () => {
    const endpoint = commonFields("set").find((f) => f.path === "input");
    expect(endpoint).toBeDefined();

    expect(placeholdersIn([endpoint!])).toContain(API_ENDPOINT_EXAMPLE);
  });

  // The schema marks a URI by its `format` (uri-template, uri-reference, ...), so the example
  // follows the schema, not the path.
  it.each<[string, string]>([
    ["raise", "error.type"],
    ["emit", "event.with.dataschema"],
    ["listen", "with.dataschema"],
  ])("suggests one for the URI literal of %s %s, merged with an expression", (nodeType, suffix) => {
    const matches = fieldsEndingWith(getFormFieldsForNodeType(nodeType), suffix);

    expect(matches.length).toBeGreaterThan(0);
    for (const field of matches) {
      expect((field as StringField).placeholder).toBe(API_ENDPOINT_EXAMPLE);
    }
  });

  it.each(["error.instance", "error.title", "error.detail"])(
    "does not suggest one for the plain-string literal of raise %s",
    (suffix) => {
      const [field] = fieldsEndingWith(ownFields("raise"), suffix);
      expect((field as StringField | undefined)?.placeholder).toBe("${...}");
    },
  );

  it("does not suggest one for a URI with no expression alternative (authority)", () => {
    const authorities = fieldsEndingWith(getFormFieldsForNodeType("call"), "oauth2.authority");

    expect(authorities.length).toBeGreaterThan(0);
    for (const field of authorities) expect((field as StringField).placeholder).toBeUndefined();
  });
});
describe("schemaToFormFields variant labels from the schema's structure", () => {
  const EXPRESSION = {
    type: "string",
    title: "RuntimeExpression",
    pattern: "^\\s*\\$\\{.+\\}\\s*$",
  };
  const CONFIG = { type: "object", title: "Config", properties: { a: { type: "string" } } };

  /** The one-of built for a property holding `oneOf`, as the form shows it. */
  function variantsOf(options: unknown[], defs?: Record<string, unknown>): OneOfVariant[] {
    const field = schemaToFormFields({
      ...(defs ? { $defs: defs } : {}),
      type: "object",
      properties: { obj: { oneOf: options } },
    } as never).find((f) => f.path === "obj");
    return (field as OneOfField).variants;
  }

  const labelsOf = (options: unknown[], defs?: Record<string, unknown>): string[] =>
    variantsOf(options, defs).map((v) => v.label);

  /** The text field of a variant, which the string alternatives merge into. */
  const textFieldOf = (variant: OneOfVariant | undefined): StringField | undefined =>
    variant?.fields[0] as StringField | undefined;

  it.each(["uri", "uri-reference", "uri-template", "iri", "iri-reference"])(
    "labels a string with format %s URI, whatever its title",
    (format) => {
      expect(labelsOf([{ type: "string", title: "LiteralFoo", format }, CONFIG])).toEqual([
        "URI",
        "Config",
      ]);
    },
  );

  it.each(["date-time", "json-pointer", "uuid", "uriFoo"])(
    "keeps the title of a string with format %s",
    (format) => {
      expect(labelsOf([{ type: "string", title: "LiteralFoo", format }, CONFIG])).toEqual([
        "Literal Foo",
        "Config",
      ]);
    },
  );

  it("labels an anyOf whose alternatives are all URIs URI, with no definition name", () => {
    const uris = {
      title: "Whatever",
      anyOf: [
        { type: "string", format: "uri-template" },
        { type: "string", format: "uri-reference" },
      ],
    };

    expect(labelsOf([uris, CONFIG])).toEqual(["URI", "Config"]);
    expect(textFieldOf(variantsOf([uris, CONFIG])[0])?.kind).toBe("string");
  });

  it("does not label an anyOf with a non-URI alternative URI", () => {
    const mixed = {
      title: "Mixed",
      anyOf: [{ type: "string", format: "uri-reference" }, { type: "string" }],
    };

    expect(labelsOf([mixed, CONFIG])).not.toContain("URI");
  });

  it("labels a runtime expression Expression, whatever title its property gives it", () => {
    const defs = { runtimeExpression: { type: "string", title: "RuntimeExpression" } };
    const expression = { $ref: "#/$defs/runtimeExpression", title: "ExpressionFoo" };

    expect(labelsOf([expression, CONFIG], defs)).toEqual(["Expression", "Config"]);
  });

  it("recognizes a dereferenced runtime expression by its pattern, with no $ref or known title", () => {
    const literal = { type: "string", title: "LiteralFoo", format: "uri-reference" };
    const expression = {
      type: "string",
      title: "ExpressionFoo",
      pattern: RUNTIME_EXPRESSION_PATTERN.source,
    };

    expect(labelsOf([expression, CONFIG])).toEqual(["Expression", "Config"]);

    const [text] = variantsOf([literal, expression, CONFIG]);

    expect(text?.label).toBe("URI / Expression");
    expect(textFieldOf(text)?.hasExpressionAlternative).toBe(true);
  });

  // A nested union has no discriminator of its own: left as one variant, the saved URI or
  // expression would match nothing and the form would select Config, hiding the value.
  it.each<[string, unknown, Record<string, unknown> | undefined]>([
    [
      "inline",
      { oneOf: [{ type: "string", title: "Uri", format: "uri-template" }, EXPRESSION] },
      undefined,
    ],
    [
      "by $ref",
      { $ref: "#/$defs/uriOrExpression" },
      {
        uriOrExpression: {
          oneOf: [{ type: "string", title: "Uri", format: "uri-template" }, EXPRESSION],
        },
      },
    ],
  ])("flattens a nested string union (%s) so its values select it", (_, nested, defs) => {
    const variants = variantsOf([CONFIG, nested], defs);

    expect(variants.map((v) => v.label)).toEqual(["Config", "URI / Expression"]);
    expect(textFieldOf(variants[1])?.hasExpressionAlternative).toBe(true);
    const selected = (data: unknown): string | undefined =>
      variants.find((v) => v.matchesData(data))?.label;
    expect(selected("https://example.com/api")).toBe("URI / Expression");
    expect(selected("${ .endpoint }")).toBe("URI / Expression");
    expect(selected({ a: "x" })).toBe("Config");
  });

  it("does not take a string with another pattern for a runtime expression", () => {
    const other = { type: "string", title: "LiteralFoo", pattern: "^[a-z]+$" };

    expect(labelsOf([other, CONFIG])).toEqual(["Literal Foo", "Config"]);
  });

  it("merges a URI literal and an expression under any titles into URI / Expression", () => {
    const defs = { runtimeExpression: { type: "string", title: "RuntimeExpression" } };
    const literal = { type: "string", title: "LiteralFoo", format: "uri-reference" };
    const expression = { $ref: "#/$defs/runtimeExpression", title: "ExpressionFoo" };

    const [text] = variantsOf([literal, expression, CONFIG], defs);

    expect(text?.label).toBe("URI / Expression");
    expect(textFieldOf(text)?.placeholder).toBe("https://example.com/api/{id} / ${...}");
  });

  it.each<[string, string]>([
    ["date-time", "2025-06-18T14:30:00Z / ${...}"],
    ["json-pointer", "${...}"],
  ])("gives a %s literal merged with an expression its own placeholder", (format, placeholder) => {
    const literal = { type: "string", title: "LiteralFoo", format };

    const [text] = variantsOf([literal, EXPRESSION, CONFIG]);

    expect(text?.label).toBe("Literal Foo / Expression");
    expect(textFieldOf(text)?.placeholder).toBe(placeholder);
  });
});

describe("schemaToFormFields CallMCP with.protocolVersion field", () => {
  /** Navigate to the CallMCP variant's `with` object field. */
  function getMcpWithChildren() {
    const fields = getFormFieldsForNodeType("call");
    const callOneOf = fields.find((f) => f.kind === "one-of") as OneOfField | undefined;
    const mcpVariant = callOneOf?.variants.find((v) => v.label === "CallMCP");
    const withField = mcpVariant?.fields.find((f) => f.path === "with") as ObjectField | undefined;
    return withField?.children ?? [];
  }

  it("protocolVersion generates a mcp-protocol-version field", () => {
    const children = getMcpWithChildren();
    const versionField = children.find((f) => f.path === "with.protocolVersion");
    expect(versionField).toBeDefined();
    expect(versionField?.kind).toBe("mcp-protocol-version");
  });

  it("protocolVersion field is not required", () => {
    const children = getMcpWithChildren();
    const versionField = children.find((f) => f.path === "with.protocolVersion");
    expect(versionField?.required).toBe(false);
  });

  it("method generates an enum field with the expected MCP method values", () => {
    const children = getMcpWithChildren();
    const methodField = children.find((f) => f.path === "with.method");
    expect(methodField?.kind).toBe("enum");
  });
});

describe("schemaToFormFields required-only oneOf combinations", () => {
  const ASYNCAPI_LABELS: string[] = [
    "Operation + Message",
    "Operation + Subscription",
    "Channel + Message",
    "Channel + Subscription",
  ];

  /** The Call AsyncAPI variant's `with` field. */
  function getAsyncApiWith(): OneOfField | undefined {
    const callOneOf = getFormFieldsForNodeType("call").find((f) => f.kind === "one-of") as
      | OneOfField
      | undefined;
    const variant = callOneOf?.variants.find((v) => v.label === "Call AsyncAPI");
    return variant?.fields.find((f) => f.path === "with") as OneOfField | undefined;
  }

  function getAsyncApiVariant(label: string): OneOfVariant | undefined {
    return getAsyncApiWith()?.variants.find((v) => v.label === label);
  }

  /** `path → required` of a variant's fields. */
  function requiredByPath(label: string): Record<string, boolean> {
    const variant = getAsyncApiVariant(label);
    return Object.fromEntries((variant?.fields ?? []).map((f) => [f.path, f.required]));
  }

  /** The field at `obj` of a schema whose `obj` property has the given constraints. */
  function objField(constraints: Record<string, unknown>): FormFieldDescriptor | undefined {
    return schemaToFormFields({ type: "object", properties: { obj: constraints } }).find(
      (f) => f.path === "obj",
    );
  }

  const OBJ_PROPERTIES: Record<string, unknown> = {
    a: { type: "string" },
    b: { type: "string" },
    c: { type: "string" },
  };

  it("Call AsyncAPI with is a required one-of with one variant per schema combination", () => {
    const withField = getAsyncApiWith();
    expect(withField?.kind).toBe("one-of");
    expect(withField?.required).toBe(true);
    expect(withField?.variants.map((v) => v.label)).toEqual(ASYNCAPI_LABELS);
    // Laid out like the object it stands for (Document, Server, Message drill)
    expect(withField?.keyCombinations).toBe(true);
  });

  it("each variant requires document and its own combination, and hides the others' keys", () => {
    expect(requiredByPath("Operation + Message")).toEqual({
      "with.document": true,
      "with.operation": true,
      "with.server": false,
      "with.protocol": false,
      "with.message": true,
      "with.authentication": false,
    });
    expect(requiredByPath("Channel + Subscription")).toEqual({
      "with.document": true,
      "with.channel": true,
      "with.server": false,
      "with.protocol": false,
      "with.subscription": true,
      "with.authentication": false,
    });
  });

  it("variants carry their combination as identifying keys and write no constants", () => {
    const variant = getAsyncApiVariant("Channel + Message");
    expect(variant?.identifyingKeys).toEqual(["channel", "message"]);
    expect(variant?.constWrites).toEqual({});
  });

  it.each<[string, Record<string, unknown>, string[]]>([
    ["operation and message", { operation: "op", message: {} }, ["Operation + Message"]],
    [
      "operation and subscription",
      { operation: "op", subscription: {} },
      ["Operation + Subscription"],
    ],
    ["channel and message", { channel: "ch", message: {} }, ["Channel + Message"]],
    ["channel and subscription", { channel: "ch", subscription: {} }, ["Channel + Subscription"]],
    [
      "only a subscription",
      { subscription: {} },
      ["Operation + Subscription", "Channel + Subscription"],
    ],
    ["both an operation and a channel", { operation: "op", channel: "ch", message: {} }, []],
  ])("matchesData with %s selects %j", (_name, data, expected) => {
    const matched: string[] = ASYNCAPI_LABELS.filter((label) =>
      getAsyncApiVariant(label)?.matchesData({ document: ASYNCAPI_DOC, ...data }),
    );
    expect(matched).toEqual(expected);
  });

  it("matchesData rejects data that is not an object", () => {
    expect(getAsyncApiVariant("Operation + Message")?.matchesData("text")).toBe(false);
  });

  it("builds one variant per combination of a generic schema", () => {
    const field = objField({
      type: "object",
      properties: OBJ_PROPERTIES,
      oneOf: [{ required: ["a", "b"] }, { required: ["a", "c"] }],
    }) as OneOfField | undefined;
    expect(field?.variants.map((v) => v.label)).toEqual(["B", "C"]);
    expect(field?.variants.map((v) => v.identifyingKeys)).toEqual([["b"], ["c"]]);
    expect(field?.keyCombinations).toBe(true);
    expect(field?.variants[0]?.fields.map((f) => [f.path, f.required])).toEqual([
      ["obj.a", true],
      ["obj.b", true],
    ]);
  });

  it.each<[string, Record<string, unknown>]>([
    [
      "names a key the object does not define",
      {
        properties: OBJ_PROPERTIES,
        oneOf: [{ required: ["a", "b"] }, { required: ["a", "missing"] }],
      },
    ],
    [
      "has combinations that cannot be told apart",
      {
        properties: OBJ_PROPERTIES,
        oneOf: [{ required: ["a", "b"] }, { required: ["b", "a"] }],
      },
    ],
    [
      "has a single combination",
      {
        properties: OBJ_PROPERTIES,
        oneOf: [{ required: ["a", "b"] }],
      },
    ],
    ["defines no properties", { oneOf: [{ required: ["a", "b"] }, { required: ["a", "c"] }] }],
    [
      "has oneOf combinations that are not provably exclusive",
      {
        properties: { ...OBJ_PROPERTIES, d: { type: "string" } },
        oneOf: [{ required: ["a", "b"] }, { required: ["c", "d"] }],
      },
    ],
    [
      "uses anyOf, which permits several complete combinations",
      {
        properties: OBJ_PROPERTIES,
        anyOf: [{ required: ["a", "b"] }, { required: ["a", "c"] }],
      },
    ],
  ])("falls back to a plain field when the schema %s", (_name, constraints) => {
    expect(objField({ type: "object", ...constraints })?.kind).not.toBe("one-of");
  });

  it.each<[string, "oneOf" | "anyOf", unknown[], Record<string, boolean>]>([
    [
      "anyOf",
      "anyOf",
      [{ required: ["a", "b"] }, { required: ["a"] }],
      { "obj.own": true, "obj.a": true, "obj.b": false },
    ],
    [
      "oneOf",
      "oneOf",
      [{ required: ["a", "b"] }, { required: ["a"] }],
      { "obj.own": true, "obj.a": true, "obj.b": false },
    ],
    ["no candidates", "oneOf", [], { "obj.own": true, "obj.a": false, "obj.b": false }],
  ])(
    "merges the shared keys of %s with the object's own required list",
    (_n, keyword, list, expected) => {
      const field = objField({
        type: "object",
        required: ["own"],
        properties: { own: { type: "string" }, a: { type: "string" }, b: { type: "string" } },
        [keyword]: list,
      }) as ObjectField | undefined;
      const required: Record<string, boolean> = Object.fromEntries(
        (field?.children ?? []).map((f) => [f.path, f.required]),
      );
      expect(required).toEqual(expected);
    },
  );

  it.each<[string, unknown[], boolean | undefined]>([
    ["required-only candidates", [{ required: ["a"] }, { required: ["a", "b"] }], true],
    [
      "a candidate with its own type",
      [{ required: ["a"] }, { type: "object", required: ["a"] }],
      false,
    ],
  ])("root oneOf with %s sets the shared required keys", (_name, oneOf, expected) => {
    const fields: FormFieldDescriptor[] = schemaToFormFields({
      type: "object",
      properties: { a: { type: "string" }, b: { type: "string" } },
      oneOf,
    });
    expect(fields.find((f) => f.path === "a")?.required).toBe(expected);
  });
});

describe("schemaToFormFields CallMCP with.transport oneOf variants", () => {
  /**
   * Navigate to the `transport` one-of field inside CallMCP > with.
   */
  function getTransportOneOf(): OneOfField | undefined {
    const fields = getFormFieldsForNodeType("call");
    const callOneOf = fields.find((f) => f.kind === "one-of") as OneOfField | undefined;
    const mcpVariant = callOneOf?.variants.find((v) => v.label === "CallMCP");
    const withField = mcpVariant?.fields.find((f) => f.path === "with") as ObjectField | undefined;
    return withField?.children.find((f) => f.path === "with.transport") as OneOfField | undefined;
  }

  it("transport is a one-of field with http and stdio variants", () => {
    const transportField = getTransportOneOf();
    expect(transportField?.kind).toBe("one-of");
    const labels = transportField?.variants.map((v) => v.label);
    // Labels are derived via formatVariantLabel from "McpHttpTransport" and "McpStdioTransport"
    expect(labels).toContain("Mcp Http Transport");
    expect(labels).toContain("Mcp Stdio Transport");
  });

  it("stdio variant wraps fields under with.transport.stdio", () => {
    const transportField = getTransportOneOf();
    const stdioVariant = transportField?.variants.find((v) => v.label === "Mcp Stdio Transport");
    // The variant's single field is an ObjectField rooted at "with.transport.stdio"
    const stdioObj = stdioVariant?.fields.find((f) => f.path === "with.transport.stdio") as
      | ObjectField
      | undefined;
    expect(stdioObj?.kind).toBe("object");
  });

  it("stdio variant arguments child is a string-list at with.transport.stdio.arguments", () => {
    const transportField = getTransportOneOf();
    const stdioVariant = transportField?.variants.find((v) => v.label === "Mcp Stdio Transport");
    const stdioObj = stdioVariant?.fields.find((f) => f.path === "with.transport.stdio") as
      | ObjectField
      | undefined;
    const argsField = stdioObj?.children.find((f) => f.path === "with.transport.stdio.arguments");
    expect(argsField).toBeDefined();
    expect(argsField?.kind).toBe("string-list");
    expect(argsField?.required).toBe(false);
  });

  it("stdio variant matchesData selects when transport has a stdio key", () => {
    const transportField = getTransportOneOf();
    const stdioVariant = transportField?.variants.find((v) => v.label === "Mcp Stdio Transport");
    const httpVariant = transportField?.variants.find((v) => v.label === "Mcp Http Transport");
    expect(stdioVariant?.matchesData({ stdio: { command: "npx" } })).toBe(true);
    expect(httpVariant?.matchesData({ stdio: { command: "npx" } })).toBe(false);
    expect(httpVariant?.matchesData({ http: { endpoint: "https://example.com" } })).toBe(true);
    expect(stdioVariant?.matchesData({ http: { endpoint: "https://example.com" } })).toBe(false);
  });

  it("options map is appended to both variants as a shared base field", () => {
    const transportField = getTransportOneOf();
    for (const variant of transportField?.variants ?? []) {
      const optionsField = variant.fields.find((f) => f.path === "with.transport.options");
      expect(optionsField?.kind).toBe("map");
    }
  });
});

describe("OneOfVariant constWrites — call discriminator", () => {
  it("CallHTTP variant carries constWrites { call: 'http' }", () => {
    const fields = getFormFieldsForNodeType("call");
    const callOneOf = fields.find((f) => f.kind === "one-of") as OneOfField | undefined;
    const httpVariant = callOneOf?.variants.find((v) => v.label === "CallHTTP");
    expect(httpVariant?.constWrites).toEqual({ call: "http" });
  });

  it("CallMCP variant carries constWrites { call: 'mcp' }", () => {
    const fields = getFormFieldsForNodeType("call");
    const callOneOf = fields.find((f) => f.kind === "one-of") as OneOfField | undefined;
    const mcpVariant = callOneOf?.variants.find((v) => v.label === "CallMCP");
    expect(mcpVariant?.constWrites).toEqual({ call: "mcp" });
  });

  it("CallGRPC variant carries constWrites { call: 'grpc' }", () => {
    const fields = getFormFieldsForNodeType("call");
    const callOneOf = fields.find((f) => f.kind === "one-of") as OneOfField | undefined;
    const grpcVariant = callOneOf?.variants.find((v) => v.label === "CallGRPC");
    expect(grpcVariant?.constWrites).toEqual({ call: "grpc" });
  });

  it("all call variants except 'Call Function' have constWrites with a 'call' key", () => {
    // CallFunction uses a `not` constraint discriminator instead of a `const` value,
    // so buildConstWrites returns {} for it.  All other call variants use `const`.
    const fields = getFormFieldsForNodeType("call");
    const callOneOf = fields.find((f) => f.kind === "one-of") as OneOfField | undefined;
    expect(callOneOf).toBeDefined();
    for (const variant of callOneOf!.variants) {
      if (variant.label === "Call Function") {
        expect(variant.constWrites).toEqual({});
      } else {
        expect(variant.constWrites).toHaveProperty("call");
      }
    }
  });

  it("endpoint variants (no const discriminator) have empty constWrites", () => {
    const fields = getFormFieldsForNodeType("call");
    const callOneOf = fields.find((f) => f.kind === "one-of") as OneOfField | undefined;
    const httpVariant = callOneOf?.variants.find((v) => v.label === "CallHTTP");
    const withField = httpVariant?.fields.find((f) => f.path === "with") as ObjectField | undefined;
    const endpointOneOf = withField?.children.find((f) => f.path === "with.endpoint") as
      | OneOfField
      | undefined;
    for (const variant of endpointOneOf?.variants ?? []) {
      expect(variant.constWrites).toEqual({});
    }
  });
});
// ---------------------------------------------------------------------------
// Arrays
// ---------------------------------------------------------------------------

/** Every field's kind by path, variants flattened in. */
function kindsByPath(
  fields: FormFieldDescriptor[],
  out = new Map<string, string>(),
): Map<string, string> {
  for (const f of fields) {
    out.set(f.path, f.kind);
    if (f.kind === "object") kindsByPath(f.children, out);
    if (f.kind === "one-of") for (const v of f.variants) kindsByPath(v.fields, out);
  }
  return out;
}

describe("schemaToFormFields arrays", () => {
  it("describes a switch task's cases as an ordered map", () => {
    const [own] = getFormFieldsForNodeType("switch");

    expect(own?.kind).toBe("ordered-map");
    expect(own?.path).toBe("switch");
  });

  it("carries the case's own fields with item-relative paths", () => {
    const [own] = getFormFieldsForNodeType("switch");
    const cases = own as OrderedMapField;

    expect(describeFields(cases.itemFields)).toEqual([
      `when  string  "when"`,
      `then  then  "then"`,
    ]);
  });

  // A free-text control bound to an array writes a plain string over the whole
  // array on Apply. Every array must therefore resolve to a kind that parses
  // what it is given back into a value — never the string fallback.
  it.each([
    ["run", "run.container.arguments", "string-list"],
    ["run", "run.shell.arguments", "string-list"],
    ["listen", "listen.to.all", "event-filter-list"],
    ["listen", "listen.to.any", "event-filter-list"],
  ])("edits the array at %s %s as a structured value", (nodeType, path, kind) => {
    expect(kindsByPath(getFormFieldsForNodeType(nodeType)).get(path)).toBe(kind);
  });

  it.each([
    ["do", "do"],
    ["for", "do"],
    ["fork", "fork.branches"],
    ["try", "try"],
  ])("still describes the task list at %s %s as a child task list", (nodeType, path) => {
    expect(kindsByPath(getFormFieldsForNodeType(nodeType)).get(path)).toBe("child-task-list");
  });
});

/**
 * Helper: get the fields for listenTask and navigate into the `listen.to`
 * one-of. Returns the OneOfField at `listen.to` and a helper to pick a variant.
 */
function getListenToOneOf() {
  const fields = getFormFieldsForNodeType("listen");
  const listenGroup = fields.find((f) => f.path === "listen") as ObjectField | undefined;
  expect(listenGroup?.kind).toBe("object");

  const toField = listenGroup?.children.find((f) => f.path === "listen.to") as
    | OneOfField
    | undefined;
  expect(toField?.kind).toBe("one-of");
  return toField!;
}

/**
 * Recursively collects all field paths from a descriptor tree.
 */
function collectPaths(fields: FormFieldDescriptor[]): string[] {
  return fields.flatMap((f) => {
    if (f.kind === "object") return [f.path, ...collectPaths(f.children)];
    if (f.kind === "one-of") return [f.path, ...f.variants.flatMap((v) => collectPaths(v.fields))];
    return [f.path];
  });
}

/**
 * Recursively collects all EventFilterListField nodes from a descriptor tree.
 */
function collectEventFilterListFields(fields: FormFieldDescriptor[]): EventFilterListField[] {
  return fields.flatMap((f) => {
    if (f.kind === "event-filter-list") return [f as EventFilterListField];
    if (f.kind === "object") return collectEventFilterListFields(f.children);
    if (f.kind === "one-of")
      return f.variants.flatMap((v) => collectEventFilterListFields(v.fields));
    return [];
  });
}

describe("schemaToFormFields listenTask — event filter list structure", () => {
  it("listenTask generates an object group for `listen` with `listen.to` and `listen.read`", () => {
    const fields = getFormFieldsForNodeType("listen");
    const listenGroup = fields.find((f) => f.path === "listen") as ObjectField | undefined;
    expect(listenGroup?.kind).toBe("object");

    const toField = listenGroup?.children.find((f) => f.path === "listen.to");
    expect(toField).toBeDefined();

    const readField = listenGroup?.children.find((f) => f.path === "listen.read");
    expect(readField?.kind).toBe("enum");
  });

  it("`listen.read` is an enum field with options data/envelope/raw", () => {
    const fields = getFormFieldsForNodeType("listen");
    const listenGroup = fields.find((f) => f.path === "listen") as ObjectField | undefined;
    const readField = listenGroup?.children.find((f) => f.path === "listen.read") as
      | EnumField
      | undefined;
    expect(readField?.kind).toBe("enum");
    expect(readField?.options).toEqual(["data", "envelope", "raw"]);
  });

  it("`listen.to` is a one-of with All/Any/One variants", () => {
    const toField = getListenToOneOf();
    const labels = toField.variants.map((v) => v.label);
    expect(labels).toContain("All Event Consumption Strategy");
    expect(labels).toContain("Any Event Consumption Strategy");
    expect(labels).toContain("One Event Consumption Strategy");
  });

  it("All variant contains an `event-filter-list` field for `listen.to.all`", () => {
    const toField = getListenToOneOf();
    const allVariant = toField.variants.find((v) => v.label === "All Event Consumption Strategy");
    expect(allVariant).toBeDefined();

    const allListField = allVariant?.fields.find((f) => f.path === "listen.to.all") as
      | EventFilterListField
      | undefined;
    expect(allListField?.kind).toBe("event-filter-list");
    expect(allListField?.required).toBe(true);
  });

  it("Any variant exposes fields that include `listen.to.any` path (array of event filters)", () => {
    const toField = getListenToOneOf();
    const anyVariant = toField.variants.find((v) => v.label === "Any Event Consumption Strategy");
    expect(anyVariant).toBeDefined();
    // AnyEventConsumptionStrategy has `any` (required array) + optional `until`.
    // The schema walker may represent these as a structural one-of or as direct fields.
    // Verify that a field touching the "any" path is present somewhere in the variant's fields.
    const paths = collectPaths(anyVariant?.fields ?? []);
    expect(paths.some((p) => p.includes("any"))).toBe(true);
  });

  it("`event-filter-list` itemFields for eventFilter (All variant) contain a `with` field and a `correlate` field", () => {
    const toField = getListenToOneOf();
    const allVariant = toField.variants.find((v) => v.label === "All Event Consumption Strategy");
    const allListField = allVariant?.fields.find(
      (f) => f.kind === "event-filter-list" && f.path === "listen.to.all",
    ) as EventFilterListField | undefined;
    expect(allListField).toBeDefined();

    const withField = allListField?.itemFields.find((f) => f.path === "with");
    expect(withField).toBeDefined();
    expect(withField?.required).toBe(true);

    const correlateField = allListField?.itemFields.find((f) => f.path === "correlate");
    expect(correlateField).toBeDefined();
  });

  it("`with` itemField in the All variant is an object with eventProperties children", () => {
    const toField = getListenToOneOf();
    const allVariant = toField.variants.find((v) => v.label === "All Event Consumption Strategy");
    const allListField = allVariant?.fields.find(
      (f) => f.kind === "event-filter-list" && f.path === "listen.to.all",
    ) as EventFilterListField | undefined;
    expect(allListField).toBeDefined();

    const withField = allListField?.itemFields.find((f) => f.path === "with") as
      | ObjectField
      | undefined;
    expect(withField?.kind).toBe("object");

    const childPaths = withField?.children.map((c) => c.path) ?? [];
    expect(childPaths).toContain("with.type");
    expect(childPaths).toContain("with.source");
    expect(childPaths).toContain("with.data");
  });

  it("All variant matchesData returns true when data has `all` key", () => {
    const toField = getListenToOneOf();
    const allVariant = toField.variants.find((v) => v.label === "All Event Consumption Strategy");
    expect(allVariant?.matchesData({ all: [] })).toBe(true);
    expect(allVariant?.matchesData({ any: [] })).toBe(false);
    expect(allVariant?.matchesData({ one: {} })).toBe(false);
  });

  it("listenTask `foreach` generates an object group with item/at/do fields", () => {
    const fields = getFormFieldsForNodeType("listen");
    const foreachField = fields.find((f) => f.path === "foreach") as ObjectField | undefined;
    expect(foreachField?.kind).toBe("object");

    const childPaths = foreachField?.children.map((c) => c.path) ?? [];
    expect(childPaths).toContain("foreach.item");
    expect(childPaths).toContain("foreach.at");
    expect(childPaths).toContain("foreach.do");
  });
});

describe("schemaToFormFields listenTask — One variant and Any+until fields", () => {
  it("One variant contains a field touching the `listen.to.one` path", () => {
    const toField = getListenToOneOf();
    const oneVariant = toField.variants.find((v) => v.label === "One Event Consumption Strategy");
    expect(oneVariant).toBeDefined();
    // The `one` property is a single eventFilter object — the schema walker should
    // produce at least one field within this variant.
    expect(oneVariant?.fields.length).toBeGreaterThan(0);

    const paths = collectPaths(oneVariant?.fields ?? []);
    expect(paths.some((p) => p.includes("one"))).toBe(true);
  });

  it("One variant matchesData returns true when data has `one` key", () => {
    const toField = getListenToOneOf();
    const oneVariant = toField.variants.find((v) => v.label === "One Event Consumption Strategy");
    expect(oneVariant?.matchesData({ one: {} })).toBe(true);
    expect(oneVariant?.matchesData({ all: [] })).toBe(false);
    expect(oneVariant?.matchesData({ any: [] })).toBe(false);
  });

  it("Any variant matchesData returns true when data has `any` key", () => {
    // NOTE: AnyEventConsumptionStrategy has structural oneOf (`any` + `until`), so its
    // matchesData discriminator may be broader than ideal. The test checks that `{ any: [] }`
    // matches but does NOT assert exclusivity (known limitation).
    const toField = getListenToOneOf();
    const anyVariant = toField.variants.find((v) => v.label === "Any Event Consumption Strategy");
    expect(anyVariant?.matchesData({ any: [] })).toBe(true);
    expect(anyVariant?.matchesData({ all: [] })).toBe(false);
    expect(anyVariant?.matchesData({ one: {} })).toBe(false);
  });

  it("Any variant exposes an event-filter-list field for the `any` array", () => {
    const toField = getListenToOneOf();
    const anyVariant = toField.variants.find((v) => v.label === "Any Event Consumption Strategy");
    expect(anyVariant).toBeDefined();

    const listFields = collectEventFilterListFields(anyVariant?.fields ?? []);
    const anyListField = listFields.find((f) => f.path.includes("any"));
    expect(anyListField).toBeDefined();
    expect(anyListField?.kind).toBe("event-filter-list");
  });

  it("All and One variants have exclusive matchesData discriminators", () => {
    // All and One variants have clean `required` discriminators — matchesData is exclusive.
    // Any variant is known to have a broader discriminator (structural oneOf limitation).
    const toField = getListenToOneOf();
    const allVariant = toField.variants.find((v) => v.label === "All Event Consumption Strategy");
    const oneVariant = toField.variants.find((v) => v.label === "One Event Consumption Strategy");

    // All matches { all } but not { one } or { any }
    expect(allVariant?.matchesData({ all: [] })).toBe(true);
    expect(allVariant?.matchesData({ one: {} })).toBe(false);
    expect(allVariant?.matchesData({ any: [] })).toBe(false);

    // One matches { one } but not { all } or { any }
    expect(oneVariant?.matchesData({ one: {} })).toBe(true);
    expect(oneVariant?.matchesData({ all: [] })).toBe(false);
    expect(oneVariant?.matchesData({ any: [] })).toBe(false);
  });

  it("handles items with $ref when resolving non-event-filter object array as json field", () => {
    const rawSchema = {
      type: "object",
      properties: {
        filters: {
          type: "array",
          items: {
            $ref: "#/$defs/customFilter",
          },
        },
      },
    };
    const localDefs = {
      customFilter: {
        type: "object",
        properties: {
          name: { type: "string" },
        },
      },
    };

    const fields = schemaToFormFields(
      rawSchema as unknown as import("../../src/core/schemaFilter").DereferencedSchema,
      localDefs,
      new Set(["filters"]),
      "",
      "yaml",
    );

    const listField = fields.find((f) => f.path === "filters") as JsonField | undefined;
    expect(listField?.kind).toBe("json");
    expect(listField?.format).toBe("yaml");
  });
});

// ---------------------------------------------------------------------------
// Run task
// ---------------------------------------------------------------------------

// Every field by path, variants flattened in — the first descriptor wins.
function fieldsByPath(
  fields: FormFieldDescriptor[],
  out = new Map<string, FormFieldDescriptor>(),
): Map<string, FormFieldDescriptor> {
  for (const f of fields) {
    if (!out.has(f.path)) out.set(f.path, f);
    if (f.kind === "object" || f.kind === "section") fieldsByPath(f.children, out);
    if (f.kind === "one-of") for (const v of f.variants) fieldsByPath(v.fields, out);
  }
  return out;
}

describe("schemaToFormFields run task", () => {
  const run = getFormFieldsForNodeType("run")[0] as OneOfField;
  const variant = (label: string) => run.variants.find((v) => v.label === label)!;

  it("offers one variant per process type", () => {
    expect(run.path).toBe("run");
    expect(run.variants.map((v) => v.label)).toEqual([
      "Run Container",
      "Run Script",
      "Run Shell",
      "Run Workflow",
    ]);
  });

  // `await` and `return` sit beside the process key in `properties` while the
  // process types are a `oneOf`, so every variant must carry both.
  it.each(["Run Container", "Run Script", "Run Shell", "Run Workflow"])(
    "leads %s with the keys every process type shares",
    (label) => {
      expect(
        variant(label)
          .fields.slice(0, 2)
          .map((f) => f.path),
      ).toEqual(["run.await", "run.return"]);
    },
  );

  // `run.script` is the same shape one level down: `language`, `stdin`,
  // `arguments` and `environment` beside an Inline/External `oneOf`.
  it.each(["Inline Script", "External Script"])("carries the shared script keys on %s", (label) => {
    const script = variant("Run Script").fields.find((f) => f.path === "run.script") as OneOfField;
    const paths = script.variants.find((v) => v.label === label)!.fields.map((f) => f.path);

    expect(paths).toEqual(
      expect.arrayContaining([
        "run.script.language",
        "run.script.stdin",
        "run.script.arguments",
        "run.script.environment",
      ]),
    );
  });

  // The subflow's input is arbitrary data, nested freely; the environment
  // variables beside it are a flat map.
  it.each([
    ["run.workflow.input", "json"],
    ["run.container.environment", "map"],
    ["run.shell.environment", "map"],
    ["run.script.environment", "map"],
  ])("edits %s as %s", (path, kind) => {
    expect(fieldsByPath([run]).get(path)?.kind).toBe(kind);
  });

  it("leaves the task-level input as a group of its own fields", () => {
    expect(fieldsByPath(getFormFieldsForNodeType("run")).get("input")?.kind).toBe("object");
  });
});

describe("schemaToFormFields schema defaults", () => {
  it.each([
    ["run", "run.await", true],
    ["run", "run.return", "stdout"],
    ["fork", "fork.compete", false],
    ["for", "for.each", "item"],
    ["for", "for.at", "index"],
    ["listen", "listen.read", "data"],
    ["set", "input.schema.format", "json"],
  ])("carries the %s default of %s", (nodeType, path, expected) => {
    const field = fieldsByPath(getFormFieldsForNodeType(nodeType)).get(path);

    expect(field && "defaultValue" in field ? field.defaultValue : undefined).toBe(expected);
  });

  // Both declare a default yet are required, so validation rejects their absence.
  it.each(["run.workflow.version", "run.container.lifetime.cleanup"])(
    "carries no default for the required %s",
    (path) => {
      const field = fieldsByPath(getFormFieldsForNodeType("run")).get(path);

      expect(field?.required).toBe(true);
      expect(field).not.toHaveProperty("defaultValue");
    },
  );

  // containerLifetime: `if cleanup = eventually then required [after] else not required [after]`.
  it("asks for lifetime's after only while cleanup is eventually", () => {
    const fields = fieldsByPath(getFormFieldsForNodeType("run"));

    expect(fields.get("run.container.lifetime.after")).toMatchObject({
      required: true,
      requiredWhen: { key: "cleanup", value: "eventually" },
    });
    expect(fields.get("run.container.lifetime.cleanup")).not.toHaveProperty("requiredWhen");
  });

  it("carries no default for a field whose schema declares none", () => {
    const image = fieldsByPath(getFormFieldsForNodeType("run")).get("run.container.image");

    expect(image).toBeDefined();
    expect(image).not.toHaveProperty("defaultValue");
  });
});

describe("schemaToFormFields presence keys", () => {
  // Every one-of's options as `label→presenceKey`, keyed by the one-of's path.
  function presenceKeysAt(nodeType: string, path: string): string[] {
    const oneOfs: OneOfField[] = [];
    const walk = (fields: FormFieldDescriptor[]) =>
      fields.forEach((f) => {
        if (f.kind === "object" || f.kind === "section") walk(f.children);
        if (f.kind === "one-of") {
          if (f.path === path) oneOfs.push(f);
          f.variants.forEach((v) => walk(v.fields));
        }
      });
    walk(getFormFieldsForNodeType(nodeType));
    return oneOfs.flatMap((f) => f.variants.map((v) => `${v.label}→${v.presenceKey ?? "-"}`));
  }

  // An option told apart by a single required object key carries that key, so an
  // empty switch to it can be committed as `{ key: {} }`. Options told apart by a
  // value's shape, or by a `const` (call's `call: "http"`), carry none.
  it.each([
    [
      "run",
      "run",
      ["Run Container→container", "Run Script→script", "Run Shell→shell", "Run Workflow→workflow"],
    ],
    ["run", "run.script", ["Inline Script→-", "External Script→source"]],
    [
      "listen",
      "listen.to",
      [
        "All Event Consumption Strategy→all",
        "Any Event Consumption Strategy→any",
        "One Event Consumption Strategy→one",
      ],
    ],
    ["set", "input.schema", ["Schema Inline→-", "Schema External→resource"]],
  ])("on %s %s", (nodeType, path, expected) => {
    expect(presenceKeysAt(nodeType, path)).toEqual(expected);
  });

  it("carries none on a const-discriminated option", () => {
    const entries = presenceKeysAt("call", ROOT_ONE_OF_PATH);

    expect(entries.length).toBeGreaterThan(0);
    expect(entries.every((entry) => entry.endsWith("→-"))).toBe(true);
  });
});

describe("schemaToFormFields do task", () => {
  const fields = getFormFieldsForNodeType("do");

  it("describes its task list followed by every task base field, and nothing else", () => {
    expect(fields.map((f) => [f.path, f.kind, f.required])).toEqual([
      ["do", "child-task-list", true],
      ["then", "then", false],
      [`${COMMON_FIELDS_PATH}`, "section", false],
    ]);

    expect(commonFields("do").map((f) => [f.path, f.kind, f.required])).toEqual([
      ["if", "string", false],
      ["input", "object", false],
      ["output", "object", false],
      ["export", "object", false],
      ["timeout", "one-of", false],
      ["metadata", "json", false],
    ]);
  });
});

// ---------------------------------------------------------------------------
// Backoff enum detection (catch.retry.backoff in tryTask)
// ---------------------------------------------------------------------------

/** Recursively find the first field matching a predicate in the descriptor tree. */
function findFieldDeep(
  fields: FormFieldDescriptor[],
  predicate: (f: FormFieldDescriptor) => boolean,
): FormFieldDescriptor | undefined {
  for (const f of fields) {
    if (predicate(f)) return f;
    if (f.kind === "object") {
      const found = findFieldDeep(f.children, predicate);
      if (found) return found;
    }
    if (f.kind === "one-of") {
      for (const v of f.variants) {
        const found = findFieldDeep(v.fields, predicate);
        if (found) return found;
      }
    }
  }
  return undefined;
}

describe("backoff enum detection in tryTask", () => {
  it("emits an EnumField (not a OneOfField) for catch.retry.backoff", () => {
    const fields = getFormFieldsForNodeType("try");

    const backoffField = findFieldDeep(fields, (f) => f.path === "catch.retry.backoff") as
      | EnumField
      | undefined;

    expect(backoffField).toBeDefined();
    expect(backoffField?.kind).toBe("enum");
  });

  it("catch.retry.backoff EnumField includes the three standard option keys", () => {
    const fields = getFormFieldsForNodeType("try");

    const backoffField = findFieldDeep(fields, (f) => f.path === "catch.retry.backoff") as
      | EnumField
      | undefined;

    expect(backoffField?.options).toEqual(
      expect.arrayContaining(["constant", "exponential", "linear"]),
    );
    expect(backoffField?.options).toHaveLength(3);
  });

  it("catch.retry.backoff EnumField carries a valueMap that maps each key to its discriminator object", () => {
    const fields = getFormFieldsForNodeType("try");

    const backoffField = findFieldDeep(fields, (f) => f.path === "catch.retry.backoff") as
      | EnumField
      | undefined;

    expect(backoffField?.valueMap).toEqual({
      constant: { constant: {} },
      exponential: { exponential: {} },
      linear: { linear: {} },
    });
  });

  it("catch.retry.backoff EnumField carries innerObjectFormat so the inner object textarea is enabled", () => {
    const fields = getFormFieldsForNodeType("try");

    const backoffField = findFieldDeep(fields, (f) => f.path === "catch.retry.backoff") as
      | EnumField
      | undefined;

    expect(backoffField?.innerObjectFormat).toBeDefined();
  });

  it("no other task type gains an unintended backoff EnumField with a valueMap", () => {
    const taskTypes = [
      "set",
      "call",
      "do",
      "for",
      "fork",
      "wait",
      "raise",
      "emit",
      "listen",
      "run",
      "switch",
    ];
    for (const type of taskTypes) {
      const fields = getFormFieldsForNodeType(type);
      const backoff = findFieldDeep(
        fields,
        (f) => f.kind === "enum" && (f as EnumField).valueMap !== undefined,
      );
      expect(backoff, `unexpected enum with valueMap in ${type} task`).toBeUndefined();
    }
  });
});

describe("schemaToFormFields fork task", () => {
  it("describes the fork's branches and compete flag", () => {
    expect(describeFields(ownFields("fork"))).toMatchInlineSnapshot(`
     [
       "fork  object  "fork"",
       "fork.branches  child-task-list  "Branches"",
       "fork.compete  boolean  "Compete"",
     ]
   `);
  });

  it("lists the fork's own property before the shared task fields", () => {
    expect(getFormFieldsForNodeType("fork").map((f) => f.path)).toMatchInlineSnapshot(`
     [
       "fork",
       "then",
       "__common__",
     ]
   `);
  });
});

describe("schemaToFormFields same-path one-ofs", () => {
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
    "try-catch",
    "wait",
  ];

  /** Every one-of in a descriptor tree, through sections, objects and every variant. */
  function allOneOfs(fields: FormFieldDescriptor[]): OneOfField[] {
    return fields.flatMap((field): OneOfField[] => {
      if (field.kind === "section" || field.kind === "object") return allOneOfs(field.children);
      if (field.kind !== "one-of") return [];
      return [field, ...field.variants.flatMap((variant) => allOneOfs(variant.fields))];
    });
  }

  function authenticationOneOf(): OneOfField {
    const found = allOneOfs(getFormFieldsForNodeType("call")).find(
      (field) => field.path === "with.endpoint.authentication",
    );
    if (found === undefined) throw new Error("no with.endpoint.authentication one-of");
    return found;
  }

  // Two one-ofs at one path would share one sentinel, so picking in the inner one changes the
  // outer one's selection too.
  it.each(TASK_TYPES)("%s has no one-of nested at its own path", (nodeType) => {
    const nested = allOneOfs(getFormFieldsForNodeType(nodeType)).filter((field) =>
      field.variants.some((variant) =>
        variant.fields.some((child) => child.kind === "one-of" && child.path === field.path),
      ),
    );
    expect(nested.map((field) => field.path)).toEqual([]);
  });

  it("offers every authentication policy as one choice", () => {
    expect(authenticationOneOf().variants.map((variant) => variant.label)).toEqual([
      "Authentication Policy Reference",
      "Basic Authentication Policy",
      "Bearer Authentication Policy",
      "Digest Authentication Policy",
      "O Auth2 Authentication Policy",
      "Open Id Connect Authentication Policy",
    ]);
  });

  it.each([
    ["Authentication Policy Reference", { use: "petStoreAuth" }, undefined],
    ["Basic Authentication Policy", { basic: { username: "u" } }, "basic"],
    ["Bearer Authentication Policy", { bearer: { token: "t" } }, "bearer"],
    ["Digest Authentication Policy", { digest: { username: "u" } }, "digest"],
    ["O Auth2 Authentication Policy", { oauth2: { authority: "a" } }, "oauth2"],
    ["Open Id Connect Authentication Policy", { oidc: { authority: "a" } }, "oidc"],
  ])("keeps how %s is recognised and written", (label, data, presenceKey) => {
    const { variants } = authenticationOneOf();
    expect(variants.filter((variant) => variant.matchesData(data)).map((v) => v.label)).toEqual([
      label,
    ]);
    expect(variants.find((variant) => variant.label === label)?.presenceKey).toBe(presenceKey);
  });

  // A policy's inline properties option requires two keys, so nothing of its own identifies it;
  // it must still leave a secret (`use`) to the secret option, else a saved secret opens on the
  // properties with `use` hidden (#602). Bearer's single `token` always identified it.
  describe("a policy's properties vs its secret", () => {
    function policyOneOf(key: string): OneOfField {
      const path = `with.endpoint.authentication.${key}`;
      const found = allOneOfs(getFormFieldsForNodeType("call")).find(
        (field) => field.path === path,
      );
      if (found === undefined) throw new Error(`no ${path} one-of`);
      return found;
    }

    it.each([
      ["basic", { username: "u" }],
      ["bearer", { token: "t" }],
      ["digest", { username: "u" }],
      ["oauth2", { authority: "a" }],
      ["oidc", { authority: "a" }],
    ])("%s recognises a secret, its properties and an empty value", (key, properties) => {
      const [inline, secret] = policyOneOf(key).variants;
      expect(policyOneOf(key).variants).toHaveLength(2);
      expect([inline?.matchesData({ use: "s" }), secret?.matchesData({ use: "s" })]).toEqual([
        false,
        true,
      ]);
      expect([inline?.matchesData(properties), secret?.matchesData(properties)]).toEqual([
        true,
        false,
      ]);
      // An empty policy (an empty switch to it) opens on the properties, as before.
      expect(policyOneOf(key).variants.findIndex((v) => v.matchesData({}))).toBe(
        key === "bearer" ? -1 : 0,
      );
    });
  });

  // `until` is a condition or a strategy of its own (one without an `until`), so its picker
  // offers the condition beside every strategy.
  describe("listen's until", () => {
    function untilOneOf(): OneOfField {
      const found = allOneOfs(getFormFieldsForNodeType("listen")).find(
        (field) => field.path === "listen.to.until",
      );
      if (found === undefined) throw new Error("no listen.to.until one-of");
      return found;
    }
    const variantOf = (label: string) => untilOneOf().variants.find((v) => v.label === label)!;

    it("offers the condition and each strategy", () => {
      expect(untilOneOf().variants.map((variant) => variant.label)).toEqual([
        "Any Event Until Condition",
        "All Event Consumption Strategy",
        "Any Event Consumption Strategy",
        "One Event Consumption Strategy",
      ]);
    });

    it.each([
      ["Any Event Until Condition", "${ .done }"],
      ["All Event Consumption Strategy", { all: [] }],
      ["Any Event Consumption Strategy", { any: [{ with: { type: "stop" } }] }],
      ["One Event Consumption Strategy", { one: { with: { type: "stop" } } }],
    ])("recognises %s", (label, data) => {
      const { variants } = untilOneOf();
      expect(variants.filter((variant) => variant.matchesData(data)).map((v) => v.label)).toEqual([
        label,
      ]);
    });

    it("edits each strategy's events under until", () => {
      expect(
        variantOf("All Event Consumption Strategy").fields.map((f) => [f.kind, f.path]),
      ).toEqual([["event-filter-list", "listen.to.until.all"]]);
      expect(
        variantOf("One Event Consumption Strategy").fields.map((f) => [f.kind, f.path]),
      ).toEqual([["object", "listen.to.until.one"]]);
    });

    it("gives a strategy under until no until of its own", () => {
      expect(variantOf("Any Event Consumption Strategy").fields.map((field) => field.path)).toEqual(
        ["listen.to.until.any"],
      );
    });

    it.each([
      ["All Event Consumption Strategy", "all", true],
      ["Any Event Consumption Strategy", "any", true],
      ["One Event Consumption Strategy", "one", undefined],
    ])("writes %s's key when chosen empty", (label, presenceKey, holdsList) => {
      expect(variantOf(label).presenceKey).toBe(presenceKey);
      expect(variantOf(label).presenceKeyHoldsList).toBe(holdsList);
    });
  });
});

// ---------------------------------------------------------------------------
// Common fields — structured values
// ---------------------------------------------------------------------------

describe("schemaToFormFields structured common fields", () => {
  // An untyped schema accepts any value; a string control would show an object as blank.
  it.each(["input.schema.document", "output.schema.document", "export.schema.document"])(
    "edits the untyped %s as json",
    (path) => {
      expect(kindsByPath(commonFields("set")).get(path)).toBe("json");
    },
  );

  // Same `oneOf [string, object]` schema, so the same editors.
  it.each(["input.from", "output.as", "export.as"])("offers %s as a string or json", (path) => {
    const field = commonFields("set")
      .flatMap((f) => (f.kind === "object" ? f.children : []))
      .find((f) => f.path === path) as OneOfField;

    expect(field.variants.map((v) => [v.label, v.fields.map((f) => f.kind)])).toEqual([
      ["string", ["string"]],
      ["object", ["json"]],
    ]);
  });
});

describe("schemaToFormFields $ref with sibling properties", () => {
  // The OAuth2 inline variant declares only `endpoints` beside its `$ref`; both apply.
  it("keeps the referenced OAuth2 properties beside the variant's own", () => {
    const oauth2 = findFieldDeep(
      getFormFieldsForNodeType("call"),
      (f) => f.kind === "one-of" && f.path === "with.authentication.oauth2",
    ) as OneOfField;
    const defs = workflowSchema.$defs as Record<string, { properties: object }>;
    const expected = [
      ...Object.keys(defs["oauth2AuthenticationProperties"]!.properties),
      "endpoints",
    ];

    expect(oauth2.variants[0]!.fields.map((f) => f.path.split(".").pop())).toEqual(
      expect.arrayContaining(expected),
    );
  });
});

describe("schemaToFormFields json expression siblings", () => {
  // Only a Data variant beside an Expression variant can hold a stale expression string; any
  // other json field shows an expression string as its value.
  const jsonAt = (fields: FormFieldDescriptor[], path: string) =>
    findFieldDeep(fields, (f) => f.kind === "json" && f.path === path) as JsonField | undefined;

  it.each([
    ["emit", "emit.event.with.data", true],
    ["call", "with.body", undefined],
  ])("marks %s %s hasExpressionSibling: %s", (nodeType, path, expected) => {
    const field = jsonAt(getFormFieldsForNodeType(nodeType), path);

    expect(field).toBeDefined();
    expect(field?.hasExpressionSibling).toBe(expected);
  });

  it("does not mark the untyped schema.document", () => {
    const field = jsonAt(commonFields("set"), "input.schema.document");

    expect(field).toBeDefined();
    expect(field?.hasExpressionSibling).toBeUndefined();
  });
});

/** Paths of every `kind` descriptor, entering children, item fields and variants. */
function collectKindPaths(
  fields: FormFieldDescriptor[],
  kind: FormFieldDescriptor["kind"],
): string[] {
  return fields.flatMap((f): string[] => {
    const own = f.kind === kind ? [f.path] : [];
    if (f.kind === "object" || f.kind === "section")
      return [...own, ...collectKindPaths(f.children, kind)];
    if (f.kind === "one-of")
      return [...own, ...f.variants.flatMap((v) => collectKindPaths(v.fields, kind))];
    if (f.kind === "event-filter-list" || f.kind === "ordered-map" || f.kind === "keyed-objects")
      return [...own, ...collectKindPaths(f.itemFields, kind)];
    return own;
  });
}

/** Every one-of among `fields`, at any depth. */
function collectOneOfs(fields: FormFieldDescriptor[]): OneOfField[] {
  return fields.flatMap((f): OneOfField[] => {
    if (f.kind === "one-of") return [f, ...f.variants.flatMap((v) => collectOneOfs(v.fields))];
    if (f.kind === "object" || f.kind === "section") return collectOneOfs(f.children);
    if (f.kind === "event-filter-list" || f.kind === "ordered-map")
      return collectOneOfs(f.itemFields);
    return [];
  });
}

function listenEventFilterLists(): EventFilterListField[] {
  return getListenToOneOf().variants.flatMap((v) =>
    v.fields.filter((f): f is EventFilterListField => f.kind === "event-filter-list"),
  );
}

describe("event-filter lists", () => {
  it.each(["All Event Consumption Strategy", "Any Event Consumption Strategy"])(
    "listen.to %s is a list of event filters",
    (option) => {
      const list = getListenToOneOf()
        .variants.find((v) => v.label === option)!
        .fields.find((f) => f.kind === "event-filter-list") as EventFilterListField;
      expect(list.itemFields.map((f) => f.path)).toEqual(["with", "correlate"]);
      expect(list.itemLabel).not.toBe("");
    },
  );

  it("survey: listen.s two lists, and until's, are the only event-filter lists", () => {
    const found = [...TASK_TYPE_KEYS].flatMap((t) =>
      collectKindPaths(getFormFieldsForNodeType(t), "event-filter-list").map((p) => `${t}:${p}`),
    );
    expect(found).toEqual([
      "listen:listen.to.all",
      "listen:listen.to.any",
      "listen:listen.to.until.all",
      "listen:listen.to.until.any",
    ]);
  });

  // Apply writes a list whole, so there is no per-entry stale-path logic: a one-of inside an
  // entry must keep every option at its own path, with no const writes or presence keys.
  it("event-filter-list items contain no one-of whose options write elsewhere", () => {
    const oneOfs = listenEventFilterLists().flatMap((l) => collectOneOfs(l.itemFields));
    expect(oneOfs.length).toBeGreaterThan(0);
    for (const oneOf of oneOfs) {
      for (const variant of oneOf.variants) {
        expect(variant.constWrites ?? {}, `${oneOf.path} ${variant.label}`).toEqual({});
        expect(variant.presenceKey, `${oneOf.path} ${variant.label}`).toBeUndefined();
        expect(
          variant.fields.every((f) => f.path === oneOf.path),
          `${oneOf.path} ${variant.label}`,
        ).toBe(true);
      }
    }
  });
});

describe("keyed objects (correlate)", () => {
  const listenFields = () => getFormFieldsForNodeType("listen");

  it("correlate is keyed-objects with From required and Expect optional, in list items and under one", () => {
    const keyed = collectKindPaths(listenFields(), "keyed-objects");
    expect(keyed).toEqual([
      "correlate",
      "correlate",
      "correlate",
      "correlate",
      "listen.to.until.one.correlate",
      "listen.to.one.correlate",
    ]);
    const one = getListenToOneOf()
      .variants.find((v) => v.label === "One Event Consumption Strategy")!
      .fields.flatMap((f) => (f.kind === "object" ? f.children : [f]))
      .find((f) => f.path === "listen.to.one.correlate") as KeyedObjectsField;
    expect(one.itemFields.map((f) => [f.path, f.required])).toEqual([
      ["from", true],
      ["expect", false],
    ]);
  });

  it("survey: correlate is the only keyed-objects", () => {
    const found = [...TASK_TYPE_KEYS].flatMap((t) =>
      collectKindPaths(getFormFieldsForNodeType(t), "keyed-objects").map((p) => `${t}:${p}`),
    );
    expect(found).toEqual([
      "listen:correlate",
      "listen:correlate",
      "listen:correlate",
      "listen:correlate",
      "listen:listen.to.until.one.correlate",
      "listen:listen.to.one.correlate",
    ]);
  });
});

describe("schemaToFormFields for.in", () => {
  const forIn = () => fieldsByPath(getFormFieldsForNodeType("for")).get("for.in") as OneOfField;
  const arrayOption = () => forIn().variants.find((v) => v !== forIn().variants[0])!;

  it("edits the inline array option as a structured value", () => {
    expect(arrayOption().fields.map((f) => f.kind)).toEqual(["json"]);
  });

  it("marks the inline array option's value as an array", () => {
    expect(arrayOption().fields[0]).toMatchObject({ isArray: true });
  });

  it("gives the inline array option its own schema to validate against", () => {
    expect(arrayOption().fields[0]).toMatchObject({ variantSchema: { type: "array" } });
  });

  it("gives no other option a schema of its own", () => {
    const [expression] = forIn().variants;
    expect(expression!.fields[0]).not.toHaveProperty("variantSchema");
  });

  it.each([
    [[1, 2, 3], 1],
    ["${ .items }", 0],
  ])("opens %j on option %i", (value, expected) => {
    expect(forIn().variants.findIndex((v) => v.matchesData(value))).toBe(expected);
  });
});

describe("findOwnPathField", () => {
  const forIn = () => fieldsByPath(getFormFieldsForNodeType("for")).get("for.in") as OneOfField;

  it.each([
    ["json", 1],
    ["string", 0],
  ] as const)("finds the %s field of option %i at the one-of's own path", (kind, index) => {
    const found = findOwnPathField(forIn(), forIn().variants[index], kind);

    expect(found).toMatchObject({ kind, path: "for.in" });
  });

  it.each([
    ["another kind", "map", 1],
    ["no variant", "json", undefined],
  ] as const)("finds nothing for %s", (_name, kind, index) => {
    const variant = index === undefined ? undefined : forIn().variants[index];

    expect(findOwnPathField(forIn(), variant, kind)).toBeUndefined();
  });
});

describe("schemaToFormFields OneOfVariant.schemaBranch", () => {
  const branchedOneOfs = (nodeType: string): string[] => {
    const paths: string[] = [];
    forEachField(getFormFieldsForNodeType(nodeType), (field) => {
      if (field.kind === "one-of" && field.variants.some((v) => v.schemaBranch !== undefined)) {
        paths.push(field.path);
      }
    });
    return paths;
  };

  it("numbers call's options by their branch in the task's own oneOf", () => {
    const root = getFormFieldsForNodeType("call").find((f) => f.path === "__root__") as OneOfField;
    expect(root.variants.map((v) => [v.label, v.schemaBranch])).toEqual(
      root.variants.map((v, index) => [v.label, index]),
    );
  });

  // Authentication's policies come from a nested schema's top-level oneOf, which shares its path
  // with the outer Reference | Policy one: its indexes would name the wrong branches there.
  it.each(["call", "run", "set"])("%s: only the task's own one-of", (nodeType) => {
    expect(branchedOneOfs(nodeType).filter((path) => path !== "__root__")).toEqual([]);
  });
});
