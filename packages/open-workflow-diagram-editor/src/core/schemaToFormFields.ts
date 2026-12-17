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

import { joinPath } from "./paths";
import { forbiddenKeys, type DereferencedSchema } from "./schemaFilter";
import { isObjectNotArray } from "./utils";
import type { ContentFormat } from "./workflowSdk";
export type { ContentFormat } from "./workflowSdk";

/**
 * A single form field descriptor produced by walking a task's JSON Schema.
 * Each descriptor drives one row in the form UI.
 *
 * The walker is fully generic — it understands JSON Schema structure but
 * carries no knowledge of any specific schema definition names or task types.
 * Domain-specific concerns (e.g. mapping graph node types to definition names)
 * live in `src/core/schemaWalker.ts`.
 */
export type FormFieldDescriptor =
  | StringField
  | NumberField
  | BooleanField
  | EnumField
  | DurationField
  | McpProtocolVersionField
  | ThenField
  | ChildTaskListField
  | StringListField
  | ObjectField
  | SectionField
  | EventFilterListField
  | KeyedObjectsField
  | MapField
  | JsonField
  | OrderedMapField
  | OneOfField;

interface FieldBase {
  /** Dot-notation path from the task root, e.g. "for.each" */
  path: string;
  /** Human-readable label (title from schema, or the last path segment) */
  label: string;
  /** Schema description shown as a tooltip when present */
  description?: string | undefined;
  /** Whether the field must have a value (required in schema) */
  required: boolean;
  /** The field is asked for (and required) only while its sibling `key` holds `value` */
  requiredWhen?: { key: string; value: unknown };
}

export interface StringField extends FieldBase {
  kind: "string";
  /** When true the field uses a Textarea rather than an Input */
  multiline: boolean;
  /** The runtime-expression pattern — field value must match `${...}` syntax */
  isRuntimeExpression: boolean;
  /**
   * True when this single text field merges a literal and a runtime-expression
   * alternative of the schema. The input is styled as an expression while its
   * live value looks like one.
   */
  hasExpressionAlternative?: boolean;
  /** The alternatives this one text field accepts, shown under its label. */
  caption?: string;
  /** Optional placeholder hint, e.g. "https://example.com/api/{id}" */
  placeholder?: string | undefined;
  /** Schema default = what the runtime assumes when the key is absent */
  defaultValue?: string;
  /** Values the schema forbids (`not: { enum }`): Call Function's name can't be a call type. */
  notOneOf?: string[];
}

export interface NumberField extends FieldBase {
  kind: "number";
}

export interface BooleanField extends FieldBase {
  kind: "boolean";
  /** Schema default = what the runtime assumes when the key is absent */
  defaultValue?: boolean;
}

export interface EnumField extends FieldBase {
  kind: "enum";
  options: string[];
  /** Schema default = what the runtime assumes when the key is absent */
  defaultValue?: string;
  valueMap?: Record<string, unknown>;
  innerObjectFormat?: ContentFormat;
}

/**
 * An ISO-8601 duration string field.
 * Identified structurally: a string property whose `pattern` starts with `^P`.
 */
export interface DurationField extends FieldBase {
  kind: "duration";
}

/**
 * An MCP protocol version field — a calendar date string in YYYY-MM-DD format.
 * Identified structurally: a string property whose `default` value matches the
 * date-based MCP version pattern (e.g. "2025-06-18").
 */
export interface McpProtocolVersionField extends FieldBase {
  kind: "mcp-protocol-version";
}

/**
 * The `then` transition field — a combobox driven by sibling task names
 * in the workflow. Identified structurally: any property named `then`, or
 * any property whose schema is an `anyOf` containing an enum variant and a
 * plain-string variant (the flowDirective pattern).
 */
export interface ThenField extends FieldBase {
  kind: "then";
}

// Custom fields

export interface ChildTaskListField extends FieldBase {
  kind: "child-task-list";
}

/**
 * Listen's `to.all` / `to.any`: an array of event filters (`{ with, correlate? }`), each entry
 * edited as its own level. Identified structurally (`isEventFilterItemSchema`); any other array of
 * objects is a `json` field.
 */
export interface EventFilterListField extends FieldBase {
  kind: "event-filter-list";
  /** The event filter's fields, paths relative to one entry. */
  itemFields: FormFieldDescriptor[];
  /** Singular noun for one entry: the items schema's title ("Event Filter"), else the list's label. */
  itemLabel: string;
}

/**
 * User-defined keys where each value is an object with known fields (e.g., listen's `correlate`
 * where each key has `{ from, expect? }`). Schema: `additionalProperties` with `properties`.
 */
export interface KeyedObjectsField extends FieldBase {
  kind: "keyed-objects";
  /** Fields of one entry's value, paths relative to that value. */
  itemFields: FormFieldDescriptor[];
}

/* A map where order is significant, written as array of single key objects with a user defined name e.g switch
 * In schema terms: an array whose `items` is an object with `minProperties: 1`,
 * `maxProperties: 1` and an `additionalProperties` sub-schema of its own.
 */
export interface OrderedMapField extends FieldBase {
  kind: "ordered-map";
  itemFields: FormFieldDescriptor[];
}
export interface ObjectField extends FieldBase {
  kind: "object";
  children: FormFieldDescriptor[];
  atLeastOne?: true;
  /** Set on an event-filter entry synthesized by the side panel: the list's path. */
  entryOf?: string;
}

/* Task base fields */
export interface SectionField extends FieldBase {
  kind: "section";
  children: FormFieldDescriptor[];
}

/* The path of a task whose root is itself a one-of (e.g call). Its variant stands for the whole task so it addresses the task root rather tahn the key its in */
export const ROOT_ONE_OF_PATH = "__root__";

/** Where a one-of's values sit: `""` (the task root) for the root one-of, else its own path. */
export function oneOfValuePath(oneOfPath: string): string {
  return oneOfPath === ROOT_ONE_OF_PATH ? "" : oneOfPath;
}

/* The path of a section that has the tasks 'taskBase' fields */
export const COMMON_FIELDS_PATH = "__common__";

export interface MapField extends FieldBase {
  kind: "map";
  /** The schema allows only string values (`headers`, `query`), so typed text is never read as a number, boolean or JSON. */
  stringValues?: true;
  /**
   * Marks a "Custom fields" map. Entries are stored in the parent object, not at this path.
   */
  customFieldsOf?: CustomFieldsOf;
}

export interface CustomFieldsOf {
  /** The object whose extra keys the map edits. */
  objectPath: string;
  /** The object's own properties, which have their own fields and are never map entries. */
  fixedKeys: readonly string[];
}

/** The last segment of a "Custom fields" map's identity path (see `MapField.customFieldsOf`). */
export const CUSTOM_FIELDS_KEY = "__custom__";

/** English fallback for a "Custom fields" map's label; the side panel translates it. */
export const CUSTOM_FIELDS_LABEL = "Custom fields";

/**
 * Calls `visit` for every descriptor in the tree, parents before their children. Enters the
 * children of `object` and `section` fields and the fields of every variant of a `one-of`.
 */
export function forEachField(
  fields: readonly FormFieldDescriptor[],
  visit: (field: FormFieldDescriptor) => void,
): void {
  for (const field of fields) {
    visit(field);
    if (field.kind === "object" || field.kind === "section") {
      forEachField(field.children, visit);
    } else if (field.kind === "one-of") {
      for (const variant of field.variants) forEachField(variant.fields, visit);
    }
  }
}

/** The field of `kind` that `variant` holds at its one-of's own path, if any. */
export function findOwnPathField<K extends FormFieldDescriptor["kind"]>(
  oneOf: OneOfField,
  variant: OneOfVariant | undefined,
  kind: K,
): Extract<FormFieldDescriptor, { kind: K }> | undefined {
  return variant?.fields.find(
    (field): field is Extract<FormFieldDescriptor, { kind: K }> =>
      field.kind === kind && field.path === oneOf.path,
  );
}

/**
 * An ordered list of strings — `type: "array"` with `items: { type: "string" }`.
 * Used for fields like `McpStdioTransportArguments` that model `argv`-style lists.
 */
export interface StringListField extends FieldBase {
  kind: "string-list";
}

export interface JsonField extends FieldBase {
  kind: "json";
  format: ContentFormat;
  /**
   * True when this data variant coexists in a oneOf with an expression variant. Only then is an
   * expression string a stale value from a variant switch; elsewhere it is the field's value.
   */
  hasExpressionSibling?: boolean;
  /** True when the value must be an array (`for.in`'s inline array); the panel shows its shape. */
  isArray?: boolean;
  /** True when the value must be an object; the form checks it (`collectJsonShapeErrors`). */
  isObject?: true;
  /** Schema of the one-of option this field stands for; the form validates the value against it alone. */
  variantSchema?: Record<string, unknown>;
}

export interface OneOfField extends FieldBase {
  kind: "one-of";
  variants: OneOfVariant[];
  /**
   * The options are one object's required-key combinations (AsyncAPI `with`: operation/channel ×
   * message/subscription), so the one-of is laid out like that object.
   */
  keyCombinations?: true;
}

export interface OneOfVariant {
  /** Label for the variant (from schema `title`, or a generated fallback) */
  label: string;
  fields: FormFieldDescriptor[];
  /**
   * Discriminator predicate: given the actual task value at this field's path,
   * returns true when this variant is the one that matches the current data.
   * Used in read-only mode to auto-select the correct variant.
   */
  matchesData: (data: unknown) => boolean;
  /**
   * Properties that must be written into the model whenever this variant is
   * selected and the form is applied.  Populated for schema variants whose
   * discriminator is a `const`-valued property (e.g. `call: "http"` for
   * CallHTTP).  These properties are hidden from the form but must be kept
   * in sync with the variant selection.
   *
   * The keys are dot-notation paths relative to the one-of field's own path.
   * For a top-level one-of (`path === ROOT_ONE_OF_PATH`) the paths are at root level,
   * e.g. `{ call: "http" }`.
   */
  constWrites: Record<string, unknown>;
  /** Key whose presence selects this variant (e.g., run.container). */
  presenceKey?: string;
  /**
   * The presence key holds a list (listen's `all` / `any`), so an empty selection is written as
   * `[]`, not `{}`.
   */
  presenceKeyHoldsList?: true;
  /**
   * The index of the variant's branch in the schema's `oneOf`, as Ajv's `schemaPath` names it.
   * Recorded for a task's root one-of only, whose options are that `oneOf`'s items one for one.
   */
  schemaBranch?: number;
  /** Required keys that tell this variant's branch apart from the others; read by validation. */
  identifyingKeys?: string[];
  /**
   * None of the fields are required, but at least one must be set (`minProperties`, e.g. an
   * inline duration's days, hours, …).
   */
  atLeastOne?: true;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

export const RUNTIME_EXPRESSION_PATTERN = /^\s*\$\{.+\}\s*$/;

/** JSON Schema primitive type names that are too generic to use as variant labels. */
const GENERIC_TYPE_LABELS = new Set(["string", "object", "number", "integer", "boolean", "array"]);

/** Schema keys that are purely descriptive and carry no structural meaning. */
const SCHEMA_META_KEYS = new Set(["title", "description", "$comment", "examples"]);

/**
 * Property keys whose value is an arbitrary structured document (JSON/YAML)
 * rather than a flat string map. When the schema for these properties has no
 * fixed sub-properties (i.e. would normally fall through to MapField or the
 * string fallback), render a YAML/JSON textarea instead.
 */
const STRUCTURED_PAYLOAD_KEYS = new Set([
  "payload",
  "body",
  "data",
  // `input.from`, `output.as` and `export.as` accept any JSON/YAML value (not just a
  // flat key-value map), so render them as a YAML/JSON textarea like payload/body.
  "as",
  "from",
]);

/**
 * Structured payloads matched by full path. The schema cannot tell these apart from a
 * flat map: `run.workflow.input` is `{ type: object, additionalProperties: true }`, the
 * same shape as the `environment` maps beside it. A task's `metadata` is the same shape too,
 * and holds anything the author keeps, so it is edited as text.
 *
 * Safe to hardcode: moving or renaming the field would be a breaking change to
 * the DSL, so it is unlikely within 1.x, and if an SDK bump does move it the
 * "edits run.workflow.input as json" / do task tests in schemaToFormFields.test.ts fail.
 *
 * TODO: re-evaluate once node editing is complete
 */

const STRUCTURED_PAYLOAD_PATHS = new Set(["run.workflow.input", "metadata"]);

function isStructuredPayload(key: string, fieldPath: string): boolean {
  return STRUCTURED_PAYLOAD_KEYS.has(key) || STRUCTURED_PAYLOAD_PATHS.has(fieldPath);
}

/** True when a string schema is a URI: its `format`, or that of every alternative, is a URI one. */
function isUriSchema(schema: Record<string, unknown>): boolean {
  // `uri`, `uri-reference`, `uri-template`, `iri`, `iri-reference`
  if (typeof schema.format === "string") return /^[ui]ri(-|$)/.test(schema.format);
  const alternatives = (schema.anyOf ?? schema.oneOf) as unknown[] | undefined;
  return (
    Array.isArray(alternatives) &&
    alternatives.length > 0 &&
    alternatives.every((a) => isObjectNotArray(a) && isUriSchema(a as Record<string, unknown>))
  );
}

/* Returns true when a oneOf/anyOf candidate is the runtime expression schema */
function isRuntimeExpressionSchema(
  candidate: Record<string, unknown>,
  resolved: Record<string, unknown>,
): boolean {
  return (
    (typeof candidate.$ref === "string" && candidate.$ref.includes("runtimeExpression")) ||
    resolved.title === "RuntimeExpression" ||
    // A dereferenced runtime expression keeps only its pattern: compare it to ours.
    resolved.pattern === RUNTIME_EXPRESSION_PATTERN.source
  );
}

/** Resolve a `$ref` string like `"#/$defs/taskList"` against the local `$defs` block. */
function resolveRef(
  ref: string,
  defs: Record<string, unknown> | undefined,
): Record<string, unknown> | null {
  if (!ref.startsWith("#/$defs/") || !defs) return null;
  const name = ref.slice("#/$defs/".length);
  const def = defs[name];
  return isObjectNotArray(def) ? def : null;
}

/**
 * Combines a resolved `$ref` target with the keywords written beside the `$ref`. Both apply, so
 * `properties` and `required` are unioned rather than overwritten
 */
function mergeRef(
  target: Record<string, unknown>,
  local: Record<string, unknown>,
): Record<string, unknown> {
  const merged: Record<string, unknown> = { ...target, ...local, $ref: undefined };
  if (isObjectNotArray(target.properties) && isObjectNotArray(local.properties)) {
    merged.properties = { ...target.properties, ...local.properties };
  }
  if (Array.isArray(target.required) && Array.isArray(local.required)) {
    merged.required = [...new Set([...target.required, ...local.required])];
  }
  return merged;
}

/** True when a schema carries only descriptive keywords, so it accepts any JSON value. */
function isUnconstrainedSchema(schema: Record<string, unknown>): boolean {
  return Object.entries(schema).every(
    ([key, value]) => value === undefined || SCHEMA_META_KEYS.has(key),
  );
}

/** The schema's `required` list, or an empty list when it has none. */
function requiredList(schema: Record<string, unknown>): string[] {
  return Array.isArray(schema.required) ? (schema.required as string[]) : [];
}

/** True when a `oneOf`/`anyOf` candidate is only `{ required: [...] }`, with no own shape. */
function isRequiredOnlyCandidate(candidate: unknown): candidate is Record<string, unknown> {
  return (
    isObjectNotArray(candidate) &&
    candidate.required !== undefined &&
    !candidate.properties &&
    !candidate.type &&
    !candidate.$ref
  );
}

/**
 * The property names an object schema requires: its own `required` plus the keys every
 * required-only `oneOf`/`anyOf` candidate names. Keys only some candidates name stay optional.
 */
function requiredKeys(schema: Record<string, unknown>): Set<string> {
  const keys: Set<string> = new Set(requiredList(schema));
  const candidates: unknown[] | undefined = (schema.oneOf ?? schema.anyOf) as unknown[] | undefined;
  if (!Array.isArray(candidates) || candidates.length === 0) return keys;
  if (!candidates.every(isRequiredOnlyCandidate)) return keys;
  const [first, ...rest]: Set<string>[] = candidates.map((c) => new Set(requiredList(c)));
  for (const key of first ?? []) {
    if (rest.every((set) => set.has(key))) keys.add(key);
  }
  return keys;
}

/** `{ atLeastOne: true }` when an object schema needs one of its properties but requires none. */
function atLeastOneOf(schema: Record<string, unknown>): { atLeastOne?: true } {
  const required = Array.isArray(schema.required) ? schema.required : [];
  return typeof schema.minProperties === "number" &&
    schema.minProperties >= 1 &&
    required.length === 0 &&
    isObjectNotArray(schema.properties)
    ? { atLeastOne: true }
    : {};
}

/** `{ stringValues: true }` when a map schema allows only string values, else nothing to spread. */
function mapValueType(schema: Record<string, unknown>): { stringValues?: true } {
  const values = schema.additionalProperties;
  return isObjectNotArray(values) && values.type === "string" ? { stringValues: true } : {};
}

/**
 * Returns true if the schema represents an open-ended key-value map: a plain
 * object with `additionalProperties` set (to `true` or to a sub-schema) and
 * no fixed `properties` block.
 *
 * Detection is purely structural — no schema definition name is referenced —
 * so it captures every place the workflow schema uses this pattern: `set`,
 * `with` (custom function call), `headers`, `query`, `environment`, etc.
 */
function isMapSchema(schema: Record<string, unknown>): boolean {
  if (schema.type !== "object" || !!schema.properties) return false;

  if (schema.additionalProperties !== undefined && schema.additionalProperties !== false)
    return true;
  // Bare { type: "object" } with no structural constraints — treat as an open key-value map.
  if (schema.additionalProperties === undefined && !schema.oneOf && !schema.anyOf) return true;
  return false;
}

/**
 * The value schema of an object whose keys are free and whose values are objects of known fields
 * (see `KeyedObjectsField`), following one `$ref`; undefined for any other schema.
 */
function keyedObjectSchema(
  schema: Record<string, unknown>,
  defs: Record<string, unknown> | undefined,
): Record<string, unknown> | undefined {
  if (schema.type !== "object" || schema.properties !== undefined) return undefined;
  let value = schema.additionalProperties;
  if (isObjectNotArray(value) && typeof value.$ref === "string") {
    value = resolveRef(value.$ref, defs) ?? value;
  }
  return isObjectNotArray(value) && value.type === "object" && isObjectNotArray(value.properties)
    ? value
    : undefined;
}

/**
 * Returns custom fields map for schemas allowing extra keys (e.g. event extension attributes).
 */
function customFieldsMap(
  schema: Record<string, unknown>,
  objectPath: string,
): MapField | undefined {
  const extra = schema.additionalProperties;
  if (extra === undefined || extra === false || !isObjectNotArray(schema.properties)) {
    return undefined;
  }
  return {
    kind: "map",
    path: joinPath(objectPath, CUSTOM_FIELDS_KEY),
    label: CUSTOM_FIELDS_LABEL,
    ...withDesc(
      isObjectNotArray(extra) && typeof extra.description === "string"
        ? extra.description
        : undefined,
    ),
    required: false,
    customFieldsOf: { objectPath, fixedKeys: Object.keys(schema.properties) },
  };
}

/**
 * Returns the ordered variant keys if every oneOf candidate has exactly one
 * property whose value schema is an empty-object marker.
 */
function isBackoffSchema(
  schema: Record<string, unknown>,
  defs: Record<string, unknown> | undefined,
): string[] | undefined {
  if (!Array.isArray(schema.oneOf) || schema.properties) return undefined;
  const candidates = schema.oneOf as unknown[];
  if (candidates.length < 2) return undefined;

  const keys: string[] = [];
  for (const candidate of candidates) {
    if (!isObjectNotArray(candidate)) return undefined;
    const c = candidate as Record<string, unknown>;

    const props = c.properties as Record<string, unknown> | undefined;
    if (!props || !isObjectNotArray(props)) return undefined;
    const propKeys = Object.keys(props);
    if (propKeys.length !== 1) return undefined;
    const key = propKeys[0]!;

    let valueProp = props[key] as unknown;
    if (
      isObjectNotArray(valueProp) &&
      typeof (valueProp as Record<string, unknown>).$ref === "string"
    ) {
      const ref = resolveRef((valueProp as Record<string, unknown>).$ref as string, defs);
      if (ref) valueProp = ref;
    }
    if (!isObjectNotArray(valueProp)) return undefined;
    const valueObj = valueProp as Record<string, unknown>;
    // Reject if the value schema has any structural constraints.
    const hasStructure =
      valueObj.properties !== undefined ||
      valueObj.oneOf !== undefined ||
      valueObj.anyOf !== undefined ||
      valueObj.allOf !== undefined ||
      (valueObj.additionalProperties !== undefined && valueObj.additionalProperties !== false);
    if (hasStructure) return undefined;

    keys.push(key);
  }
  return keys;
}

/**
 * Returns the items schema for an array, following one $ref if present.
 * Used by both task lists and ordered maps to get the array's item structure.
 */
function arrayItemsSchema(
  schema: Record<string, unknown>,
  defs: Record<string, unknown> | undefined,
): Record<string, unknown> | undefined {
  const node = typeof schema.$ref === "string" ? resolveRef(schema.$ref, defs) : schema;
  return node?.type === "array" && isObjectNotArray(node.items) ? node.items : undefined;
}

/**
 * Returns true if the schema node (or any `$ref` it resolves to) represents
 * a task-list — an array whose `items.additionalProperties.$ref` points to
 * the task union.
 */
function isTaskListSchema(
  schema: Record<string, unknown>,
  defs: Record<string, unknown> | undefined,
): boolean {
  const entry = arrayItemsSchema(schema, defs)?.additionalProperties;
  const ref = isObjectNotArray(entry) ? entry.$ref : undefined;
  return typeof ref === "string" && (ref === "#/$defs/task" || ref.endsWith("/task"));
}

/*
 * Checks if this is an ordered map (e.g. switch cases).
 * An ordered map is an array where each item is a single-key object
 * with user-defined names (e.g. { "electronicOrder": {...} }).
 * Returns the schema for one entry, or undefined if not an ordered map.
 */
function orderedMapEntrySchema(
  schema: Record<string, unknown>,
  defs: Record<string, unknown> | undefined,
): Record<string, unknown> | undefined {
  const items = arrayItemsSchema(schema, defs);
  if (items?.minProperties !== 1 || items?.maxProperties !== 1) {
    return undefined;
  }
  const entry = items.additionalProperties;
  return isObjectNotArray(entry) && isObjectNotArray(entry.properties) ? entry : undefined;
}

/**
 * Returns true if the items schema matches the EventFilter shape:
 * `with` is required AND both `with` and `correlate` are in properties.
 */
function isEventFilterItemSchema(items: Record<string, unknown>): boolean {
  const required = items.required;
  const props = items.properties;
  return (
    isObjectNotArray(props) &&
    Array.isArray(required) &&
    (required as string[]).includes("with") &&
    "with" in (props as Record<string, unknown>) &&
    "correlate" in (props as Record<string, unknown>)
  );
}

/**
 * Returns true if the schema represents a flow-directive field — a combobox
 * that combines a set of named flow directives with a free-text task reference.
 *
 * Detection is structural: an `anyOf` that contains at least one variant with
 * an `enum` array and at least one plain-string variant (no enum). This
 * matches the `flowDirective` definition without referring to its name.
 */
function isFlowDirectiveSchema(
  schema: Record<string, unknown>,
  defs: Record<string, unknown> | undefined,
): boolean {
  // Recurse through a single level of $ref first
  if (typeof schema.$ref === "string") {
    const resolved = resolveRef(schema.$ref, defs);
    if (resolved) return isFlowDirectiveSchema(resolved, defs);
  }

  if (!Array.isArray(schema.anyOf)) return false;
  const anyOf = schema.anyOf as unknown[];

  const hasEnum = anyOf.some(
    (v) => isObjectNotArray(v) && Array.isArray((v as Record<string, unknown>).enum),
  );
  const hasPlainString = anyOf.some(
    (v) =>
      isObjectNotArray(v) &&
      (v as Record<string, unknown>).type === "string" &&
      !Array.isArray((v as Record<string, unknown>).enum),
  );
  return hasEnum && hasPlainString;
}

/** Derive a human-readable label from a schema node and the property key. */
function deriveLabel(schema: Record<string, unknown>, key: string): string {
  if (typeof schema.title === "string") {
    const words = schema.title
      .replace(/([A-Z])/g, " $1")
      .trim()
      .split(" ");
    const lastWord = words[words.length - 1];
    // Use the last word only if it matches the property key (case-insensitive).
    if (lastWord !== undefined && lastWord.toLowerCase() === key.toLowerCase()) {
      return lastWord;
    }
  }
  return key;
}

/** "EventFilter" → "Event Filter". */
function titleToWords(title: string): string {
  return title.replace(/([a-z])([A-Z])/g, "$1 $2");
}

/** The text with its first character upper-cased. */
function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Formats a schema title or camelCase identifier into a user-friendly label. */
function formatVariantLabel(title: string): string {
  // Split camelCase into words (e.g. "EndpointConfiguration" -> "Endpoint Configuration")
  return title
    .replace(/([A-Z][a-z]+)/g, " $1")
    .replace(/([A-Z]+)(?=[A-Z][a-z])/g, " $1")
    .trim();
}

const API_ENDPOINT_PLACEHOLDER = "https://example.com/api/{id}";

const DATE_TIME_PLACEHOLDER = "2025-06-18T14:30:00Z";

const MERGED_VALUE_SEPARATOR = " / ";

const ADDRESS_PATH_SUFFIXES = ["endpoint", "uri", "source"] as const;

/* Whether a path holds the address of a service in workflow calls - and should get the API-endpoint example */
function isApiEndpointPath(path: string): boolean {
  const lower = path.toLowerCase();
  return ADDRESS_PATH_SUFFIXES.some((suffix) => lower.endsWith(suffix));
}

/** The `description` of a schema, when it is a string. */
function descriptionOf(schema: Record<string, unknown>): string | undefined {
  return typeof schema.description === "string" ? schema.description : undefined;
}

/**
 * The option's position in the task's root `oneOf` schema. Only numbered for the task's
 * top-level options (e.g. Call HTTP vs Call gRPC), not nested schemas.
 */
function withSchemaBranch(
  parentPath: string,
  candidates: readonly unknown[],
  candidate: unknown,
): { schemaBranch?: number } {
  const index = parentPath === "" ? candidates.indexOf(candidate) : -1;
  return index === -1 ? {} : { schemaBranch: index };
}

/** The strings a schema forbids with `not: { enum: [...] }`, when it does. */
function withNotOneOf(schema: Record<string, unknown>): { notOneOf?: string[] } {
  const not = schema.not;
  if (!isObjectNotArray(not) || !Array.isArray(not.enum)) return {};
  const values = not.enum.filter((value): value is string => typeof value === "string");
  return values.length > 0 ? { notOneOf: values } : {};
}

/** Only include the `description` key when it has a value (exactOptionalPropertyTypes). */
function withDesc(description: string | undefined): { description?: string } {
  return description !== undefined ? { description } : {};
}

/**
 * The schema `default` of an optional field, when it has the expected type.
 * Display only: controls show it for an absent key, and it is never written
 * into the task
 */
function withDefault<T extends "string" | "boolean">(
  resolved: Record<string, unknown>,
  type: T,
  isRequired: boolean,
): { defaultValue?: T extends "string" ? string : boolean } {
  const value = resolved.default;
  return !isRequired && typeof value === type ? { defaultValue: value as never } : {};
}

/** Separator between the key names of a combination variant's label. */
const COMBINATION_LABEL_SEPARATOR = " + ";

/** A property-level one-of field built from its variants. */
function buildOneOfField(
  path: string,
  prop: Record<string, unknown>,
  key: string,
  description: string | undefined,
  required: boolean,
  variants: OneOfVariant[],
): OneOfField {
  return {
    kind: "one-of",
    path,
    label: deriveLabel(prop, key),
    ...withDesc(description),
    required,
    variants,
  };
}

// ---------------------------------------------------------------------------
// Core walker
// ---------------------------------------------------------------------------

/** True when every key outside a combination completes another combination, so a picker never hides valid data. */
function areExclusiveCombinations(combinations: string[][]): boolean {
  const allKeys: Set<string> = new Set(combinations.flat());
  return combinations.every((own, i) =>
    [...allKeys]
      .filter((k) => !own.includes(k))
      .every((k) =>
        combinations.some(
          (other, j) => j !== i && other.every((key) => key === k || own.includes(key)),
        ),
      ),
  );
}

/**
 * The fields of one item of a repeated value (an ordered-map entry, an event filter, a keyed
 * object's value), walked from the item's root with the item's own required keys.
 */
function itemFieldsOf(
  itemSchema: Record<string, unknown>,
  defs: Record<string, unknown> | undefined,
  format: ContentFormat,
): FormFieldDescriptor[] {
  return schemaToFormFields(
    itemSchema as DereferencedSchema,
    defs,
    new Set(requiredList(itemSchema)),
    "",
    format,
  );
}

/**
 * One variant per required-only `oneOf` candidate, each requiring its own key combination.
 * Returns none when the combinations are not distinguishable or not provably exclusive.
 */
function buildCombinationVariants(
  resolved: Record<string, unknown>,
  candidates: Record<string, unknown>[],
  defs: Record<string, unknown> | undefined,
  path: string,
  format: ContentFormat,
): OneOfVariant[] {
  const properties = resolved.properties as Record<string, unknown> | undefined;
  if (!properties) return [];
  const combinations: string[][] = candidates.map((c) => requiredList(c).map(String));
  if (combinations.some((keys) => keys.some((k) => !(k in properties)))) return [];
  if (!areExclusiveCombinations(combinations)) return [];

  const shared: Set<string> = requiredKeys(resolved);
  const identifying: string[][] = combinations.map((keys) => keys.filter((k) => !shared.has(k)));
  if (identifying.some((keys) => keys.length === 0)) return [];
  const allIdentifying: Set<string> = new Set(identifying.flat());

  const baseFields: FormFieldDescriptor[] = schemaToFormFields(
    resolved as DereferencedSchema,
    defs,
    shared,
    path,
    format,
  );
  /** The property a field belongs to: the first path segment below `path`. */
  const propertyOf = (field: FormFieldDescriptor): string =>
    field.path.slice(path.length + 1).split(".")[0] ?? "";

  return identifying.map((own): OneOfVariant => {
    const ownSet: Set<string> = new Set(own);
    const fields: FormFieldDescriptor[] = baseFields
      .filter((f) => !allIdentifying.has(propertyOf(f)) || ownSet.has(propertyOf(f)))
      .map((f) => (ownSet.has(propertyOf(f)) ? { ...f, required: true } : f));
    const label: string = own
      .map((k) => capitalize(deriveLabel(properties[k] as Record<string, unknown>, k)))
      .join(COMBINATION_LABEL_SEPARATOR);
    return {
      label,
      fields,
      // The data holds no key that only other combinations name.
      matchesData: (data: unknown): boolean =>
        isObjectNotArray(data) &&
        Object.keys(data).every((k) => !allIdentifying.has(k) || ownSet.has(k)),
      constWrites: {},
      identifyingKeys: own,
    };
  });
}

/**
 * Walks a resolved JSON Schema and produces an ordered list of
 * `FormFieldDescriptor`s that drive the task form UI.
 *
 * The walker understands JSON Schema structure (properties, oneOf, anyOf,
 * $ref, type) and maps schema shapes to form field kinds. It is intentionally
 * schema-agnostic: no specific definition names are referenced, so it works
 * with any conforming JSON Schema regardless of which workflow DSL version
 * produced it.
 *
 * @param schema     - The merged schema node (a `properties` block owner).
 * @param defs       - The `$defs` bundle accompanying the top-level schema.
 * @param requiredSet - Set of required property names at this level.
 * @param path       - Dot-notation prefix (empty string at root).
 */
export function schemaToFormFields(
  schema: DereferencedSchema,
  defs?: Record<string, unknown>,
  requiredSet?: Set<string>,
  path = "",
  format: ContentFormat = "yaml",
): FormFieldDescriptor[] {
  const fields: FormFieldDescriptor[] = [];

  // Tasks like callTask have a top-level `oneOf` with no own `properties`.
  if (Array.isArray(schema.oneOf) && !schema.properties) {
    const variants = buildOneOfVariants(schema.oneOf as unknown[], defs, path, format);
    if (variants.length > 1) {
      fields.push({
        kind: "one-of",
        path: path || ROOT_ONE_OF_PATH,
        label: typeof schema.title === "string" ? schema.title : "Type",
        ...withDesc(descriptionOf(schema)),
        required: false,
        variants,
      });
    } else if (variants.length === 1 && variants[0]) {
      return variants[0].fields;
    }
    return fields;
  }

  const properties = schema.properties as Record<string, unknown> | undefined;
  if (!properties) return fields;

  const localDefs = (schema.$defs as Record<string, unknown> | undefined) ?? defs;
  const req = requiredSet ?? requiredKeys(schema);

  for (const [key, rawProp] of Object.entries(properties)) {
    if (!isObjectNotArray(rawProp)) continue;

    const prop = rawProp as Record<string, unknown>;
    const fieldPath = joinPath(path, key);
    const isRequired = req.has(key);
    const description = descriptionOf(prop);

    if (key === "then" || isFlowDirectiveSchema(prop, localDefs)) {
      fields.push({
        kind: "then",
        path: fieldPath,
        label: deriveLabel(prop, key),
        ...withDesc(description),
        required: isRequired,
      });
      continue;
    }

    // ── Resolve $ref ───────────────────────────────────────────────────────
    let resolved: Record<string, unknown> = prop;
    if (typeof prop.$ref === "string") {
      const ref = resolveRef(prop.$ref, localDefs);
      if (ref) {
        resolved = mergeRef(ref, prop);
      }
    }

    // ── Skip const-locked discriminator properties ─────────────────────────
    // Const-locked discriminator properties are not user-editable.
    if (resolved.const !== undefined) {
      continue;
    }

    // ── Child task list ────────────────────────────────────────────────────
    if (isTaskListSchema(resolved, localDefs)) {
      fields.push({
        kind: "child-task-list",
        path: fieldPath,
        label: deriveLabel(prop, key),
        ...withDesc(description),
        required: isRequired,
      });
      continue;
    }

    // ── Ordered map list ────────────────────────────────────────────────────
    const orderedMapSchema = orderedMapEntrySchema(resolved, localDefs);
    if (orderedMapSchema) {
      fields.push({
        kind: "ordered-map",
        path: fieldPath,
        label: deriveLabel(prop, key),
        ...withDesc(description),
        required: isRequired,
        itemFields: itemFieldsOf(orderedMapSchema, localDefs, format),
      });
      continue;
    }

    // ── Event-filter list (any other array of objects is json) ─────────────
    const rawItems = arrayItemsSchema(resolved, localDefs);
    if (rawItems) {
      // Follow one level of $ref so the checks work on the concrete schema.
      let itemsResolved: Record<string, unknown> = rawItems;
      if (typeof rawItems.$ref === "string") {
        const r = resolveRef(rawItems.$ref, localDefs);
        if (r) itemsResolved = r;
      }

      if (itemsResolved.type === "object" && itemsResolved.properties) {
        const listLabel = deriveLabel(prop, key);
        if (isEventFilterItemSchema(itemsResolved)) {
          fields.push({
            kind: "event-filter-list",
            path: fieldPath,
            label: listLabel,
            ...withDesc(description),
            required: isRequired,
            itemFields: itemFieldsOf(itemsResolved, localDefs, format),
            itemLabel:
              typeof itemsResolved.title === "string"
                ? titleToWords(itemsResolved.title)
                : listLabel,
          });
        } else {
          fields.push({
            kind: "json",
            path: fieldPath,
            label: listLabel,
            ...withDesc(description),
            required: isRequired,
            format,
          });
        }
        continue;
      }
    }

    // ── Backoff type selector ───────────────────────────────────────────────
    // Emits an EnumField with valueMap so EnumControl and sets innerObjectFormat
    // so EnumControl renders a textarea for the inner object payload beneath the combobox.
    const backoffOptions = isBackoffSchema(resolved, localDefs);
    if (backoffOptions) {
      const valueMap: Record<string, unknown> = {};
      for (const opt of backoffOptions) {
        valueMap[opt] = { [opt]: {} };
      }
      fields.push({
        kind: "enum",
        path: fieldPath,
        label: deriveLabel(prop, key),
        ...withDesc(description),
        required: isRequired,
        options: backoffOptions,
        valueMap,
        innerObjectFormat: format,
      });
      continue;
    }

    // ── oneOf / anyOf at property level ────────────────────────────────────
    const candidates = (resolved.oneOf ?? resolved.anyOf) as unknown[] | undefined;
    if (Array.isArray(candidates)) {
      // Required-only candidates name key combinations and have no shape of their own.
      const isRequiredOnly = candidates.every(isRequiredOnlyCandidate);
      if (isRequiredOnly) {
        // Each candidate names a single key from the parent properties — a structural
        // choice between named sub-objects. Build a one-of selector from those sub-schemas
        // and append the remaining base properties to each variant.
        const resolvedProps = resolved.properties as Record<string, unknown> | undefined;
        const singleKeyPerCandidate =
          resolvedProps !== undefined &&
          candidates.every((c) => {
            if (!isObjectNotArray(c)) return false;
            const req = (c as Record<string, unknown>).required;
            return (
              Array.isArray(req) &&
              req.length === 1 &&
              typeof req[0] === "string" &&
              req[0] in resolvedProps
            );
          });

        if (singleKeyPerCandidate && resolvedProps) {
          // Keys named as the sole required key in each candidate.
          const discriminatorKeys = candidates.map((c) => {
            const req = (c as Record<string, unknown>).required as string[];
            return req[0]!;
          });
          const discriminatorKeySet = new Set(discriminatorKeys);

          // Build one variant per discriminator key using its sub-schema.
          // Child fields are rooted at fieldPath.dk (e.g. "with.transport.stdio")
          // so that form paths match the actual data structure in the schema:
          //   transport: { stdio: { command: "...", arguments: [...] } }
          const structuralVariants: OneOfVariant[] = discriminatorKeys.map((dk) => {
            const subSchema = resolvedProps[dk] as Record<string, unknown>;
            let subResolved: Record<string, unknown> = subSchema;
            if (typeof subSchema.$ref === "string") {
              const ref = resolveRef(subSchema.$ref, localDefs);
              if (ref) subResolved = mergeRef(ref, subSchema);
            }
            const rawTitle = typeof subResolved.title === "string" ? subResolved.title : undefined;
            const label =
              rawTitle && !GENERIC_TYPE_LABELS.has(rawTitle)
                ? formatVariantLabel(rawTitle)
                : formatVariantLabel(dk);

            const subPath = `${fieldPath}.${dk}`;
            const childRequired = new Set<string>(requiredList(subResolved));
            const childFields = schemaToFormFields(
              subResolved as DereferencedSchema,
              localDefs,
              childRequired,
              subPath,
              format,
            );

            const variantObjectField: ObjectField = {
              kind: "object",
              path: subPath,
              label,
              required: true,
              children: childFields,
            };

            return {
              label,
              fields: [variantObjectField],
              matchesData: (data: unknown): boolean =>
                isObjectNotArray(data) && (data as Record<string, unknown>)[dk] !== undefined,
              constWrites: {},
              // The key is the choice (MCP's `transport.stdio`): kept as `{}` when its fields
              // are emptied, so Apply doesn't lose which transport was chosen.
              presenceKey: dk,
            };
          });

          // Collect fields for base properties (those NOT named as a discriminator key).
          const baseFields = schemaToFormFields(
            resolved as DereferencedSchema,
            localDefs,
            new Set<string>(requiredList(resolved)),
            fieldPath,
            format,
          ).filter((f) => {
            const seg = f.path.split(".").pop() ?? f.path;
            return !discriminatorKeySet.has(seg);
          });

          if (baseFields.length > 0) {
            for (const v of structuralVariants) {
              v.fields = [...v.fields, ...baseFields];
            }
          }

          if (structuralVariants.length > 1) {
            fields.push(
              buildOneOfField(fieldPath, prop, key, description, isRequired, structuralVariants),
            );
            continue;
          }
          // Single structural variant — fall through to the plain object branch.
        } else if (resolved.oneOf !== undefined) {
          // `anyOf` permits several complete combinations at once, so it never gets a picker.
          const combinationVariants = buildCombinationVariants(
            resolved,
            candidates,
            localDefs,
            fieldPath,
            format,
          );
          if (combinationVariants.length > 1) {
            fields.push({
              ...buildOneOfField(
                fieldPath,
                prop,
                key,
                description,
                isRequired,
                combinationVariants,
              ),
              keyCombinations: true,
            });
            continue;
          }
        }
      } else {
        const variants = buildOneOfVariants(candidates, localDefs, fieldPath, format, {
          label: deriveLabel(prop, key),
          description,
        });

        // Base-property injection: when the schema has its own `properties` alongside
        // a `oneOf`, prepend those shared fields to every variant.
        if (resolved.properties && variants.length > 0) {
          // Collect all keys that appear in any variant to identify base-only keys.
          const variantOwnKeys = new Set<string>(
            candidates.flatMap((c) => {
              if (!isObjectNotArray(c)) return [];
              const cp = (c as Record<string, unknown>).properties;
              return isObjectNotArray(cp) ? Object.keys(cp as Record<string, unknown>) : [];
            }),
          );
          const baseFields = schemaToFormFields(
            resolved as DereferencedSchema,
            localDefs,
            new Set<string>(requiredList(resolved)),
            fieldPath,
            format,
          ).filter((f) => {
            // Keep only fields whose last path segment is not variant-specific.
            const seg = f.path.split(".").pop() ?? f.path;
            return !variantOwnKeys.has(seg);
          });
          if (baseFields.length > 0) {
            for (const v of variants) {
              v.fields = [...baseFields, ...v.fields];
            }
          }
        }

        if (variants.length > 1) {
          fields.push(buildOneOfField(fieldPath, prop, key, description, isRequired, variants));
          continue;
        } else if (variants.length === 1 && variants[0]) {
          // Single variant: unwrap its fields directly instead of a 1-option dropdown.
          const singleVariant = variants[0];
          for (const childField of singleVariant.fields) {
            if (childField.path === fieldPath || childField.path === `${fieldPath}.__leaf__`) {
              // Several string alternatives merged into this field, which names itself.
              const isMergedString = childField.kind === "string" && candidates.length > 1;
              fields.push({
                ...childField,
                path: fieldPath,
                ...(isMergedString
                  ? {}
                  : { label: deriveLabel(prop, key), ...withDesc(description) }),
                required: isRequired,
              });
            } else {
              fields.push(childField);
            }
          }
          continue;
        }
      }
    }

    // ── Keyed objects (every value an object of known fields) ───────────────
    const keyedValue = keyedObjectSchema(resolved, localDefs);
    if (keyedValue) {
      fields.push({
        kind: "keyed-objects",
        path: fieldPath,
        label: deriveLabel(prop, key),
        ...withDesc(description),
        required: isRequired,
        itemFields: itemFieldsOf(keyedValue, localDefs, format),
      });
      continue;
    }

    // ── Open-ended key-value map (additionalProperties, no fixed properties) ─
    // Structured-payload keys use a JSON/YAML textarea instead of a key-value editor.
    if (isMapSchema(resolved)) {
      if (isStructuredPayload(key, fieldPath)) {
        fields.push({
          kind: "json",
          format,
          path: fieldPath,
          label: deriveLabel(prop, key),
          ...withDesc(description),
          required: isRequired,
        });
      } else {
        fields.push({
          kind: "map",
          path: fieldPath,
          label: deriveLabel(prop, key),
          ...withDesc(description),
          required: isRequired,
          ...mapValueType(resolved),
        });
      }
      continue;
    }

    // ── Array of strings (e.g. McpStdioTransportArguments — argv-style lists) ─
    if (
      resolved.type === "array" &&
      isObjectNotArray(resolved.items) &&
      (resolved.items as Record<string, unknown>).type === "string"
    ) {
      fields.push({
        kind: "string-list",
        path: fieldPath,
        label: deriveLabel(prop, key),
        ...withDesc(description),
        required: isRequired,
      });
      continue;
    }

    // ── Object with known sub-properties ───────────────────────────────────
    if (resolved.type === "object" && resolved.properties) {
      const childRequired = requiredKeys(resolved);
      const children = schemaToFormFields(
        resolved as DereferencedSchema,
        localDefs,
        childRequired,
        fieldPath,
        format,
      );

      // Transparent-wrapper elimination: if this object is a loose container
      // (additionalProperties: true) with exactly one child that is itself an object
      // group, skip the intermediate wrapper and push the sole child directly.
      // A required wrapper hands its child the flag (emit's `event` → `with`): with the wrapper
      // gone, removing the child would also drop the wrapper Apply has no field left to keep.
      const onlyChild = children.length === 1 ? children[0] : undefined;
      if (onlyChild?.kind === "object" && resolved.additionalProperties === true) {
        fields.push(isRequired ? { ...onlyChild, required: true } : onlyChild);
        continue;
      }
      const customFields = customFieldsMap(resolved, fieldPath);
      fields.push({
        kind: "object",
        path: fieldPath,
        label: deriveLabel(prop, key),
        ...withDesc(description),
        required: isRequired,
        children: customFields ? [...children, customFields] : children,
        ...atLeastOneOf(resolved),
      });
      continue;
    }

    // ── Boolean ────────────────────────────────────────────────────────────
    if (resolved.type === "boolean") {
      fields.push({
        kind: "boolean",
        path: fieldPath,
        label: deriveLabel(prop, key),
        ...withDesc(description),
        required: isRequired,
        ...withDefault(resolved, "boolean", isRequired),
      });
      continue;
    }

    // ── Enum (string with enum array) ──────────────────────────────────────
    if (resolved.type === "string" && Array.isArray(resolved.enum)) {
      fields.push({
        kind: "enum",
        path: fieldPath,
        label: deriveLabel(prop, key),
        ...withDesc(description),
        required: isRequired,
        options: resolved.enum as string[],
        ...withDefault(resolved, "string", isRequired),
      });
      continue;
    }

    // ── Duration (string whose pattern describes an ISO 8601 duration) ─────
    if (
      resolved.type === "string" &&
      typeof resolved.pattern === "string" &&
      resolved.pattern.startsWith("^P")
    ) {
      fields.push({
        kind: "duration",
        path: fieldPath,
        label: deriveLabel(prop, key),
        ...withDesc(description),
        required: isRequired,
      });
      continue;
    }

    // ── MCP protocol version (string with a YYYY-MM-DD default) ───────────
    // Detected by a calendar-date default value pattern.
    if (
      resolved.type === "string" &&
      typeof resolved.default === "string" &&
      /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(resolved.default)
    ) {
      fields.push({
        kind: "mcp-protocol-version",
        path: fieldPath,
        label: deriveLabel(prop, key),
        ...withDesc(description),
        required: isRequired,
      });
      continue;
    }

    // ── Number / integer ───────────────────────────────────────────────────
    if (resolved.type === "number" || resolved.type === "integer") {
      fields.push({
        kind: "number",
        path: fieldPath,
        label: deriveLabel(prop, key),
        ...withDesc(description),
        required: isRequired,
      });
      continue;
    }

    // ── String ─────────────────────────────────────────────────────────────
    if (resolved.type === "string") {
      const isRe = isRuntimeExpressionSchema(prop, resolved);
      // Multi-line heuristic: keys that conventionally hold large text blocks
      const multiline = key === "command" || key === "code" || key === "script";
      fields.push({
        kind: "string",
        path: fieldPath,
        label: deriveLabel(prop, key),
        ...withDesc(description),
        required: isRequired,
        multiline,
        isRuntimeExpression: isRe,
        ...withDefault(resolved, "string", isRequired),
        ...withNotOneOf(resolved),
      });
      continue;
    }

    // ── Any other array ───────────────────────────────────────────────────
    // Fallback for other arrays — rendered as a JSON/YAML textarea.
    if (resolved.type === "array") {
      fields.push({
        kind: "json",
        format,
        path: fieldPath,
        label: deriveLabel(prop, key),
        ...withDesc(description),
        required: isRequired,
      });
      continue;
    }

    // ── Fallback: structured payload or untyped value > JSON/YAML textarea ─
    // An untyped property accepts any value — `schema.document` is usually an object.
    if (isStructuredPayload(key, fieldPath) || isUnconstrainedSchema(resolved)) {
      fields.push({
        kind: "json",
        format,
        path: fieldPath,
        label: deriveLabel(prop, key),
        ...withDesc(description),
        required: isRequired,
      });
      continue;
    }
    fields.push({
      kind: "string",
      path: fieldPath,
      label: deriveLabel(prop, key),
      ...withDesc(description),
      required: isRequired,
      multiline: false,
      isRuntimeExpression: false,
    });
  }

  return withRequiredWhen(schema, path, fields);
}

/**
 * `if: { properties: { k: { const: v } } }, then: { required }, else: { not: { required } }`:
 * the keys `then` requires are asked for only while `k` holds `v` (`requiredWhen`), and are
 * required then. Any other `if` shape is left to validation.
 */
function withRequiredWhen(
  schema: Record<string, unknown>,
  path: string,
  fields: FormFieldDescriptor[],
): FormFieldDescriptor[] {
  const { if: condition, then: whenTrue, else: whenFalse } = schema;
  if (!isObjectNotArray(condition) || !isObjectNotArray(whenTrue)) return fields;
  if (!isObjectNotArray(whenFalse) || !isObjectNotArray(whenFalse.not)) return fields;
  const tested = isObjectNotArray(condition.properties) ? Object.entries(condition.properties) : [];
  const [key, test] = tested.length === 1 ? tested[0]! : [];
  if (key === undefined || !isObjectNotArray(test) || !("const" in test)) return fields;
  const keys = requiredList(whenTrue);
  const forbidden = requiredList(whenFalse.not);
  if (keys.length === 0 || keys.some((k) => !forbidden.includes(k))) return fields;
  const paths = keys.map((k) => joinPath(path, k));
  return fields.map((field) =>
    paths.includes(field.path)
      ? { ...field, required: true, requiredWhen: { key, value: test.const } }
      : field,
  );
}

// ---------------------------------------------------------------------------
// Discriminator helpers
// ---------------------------------------------------------------------------

/**
 * Builds a `matchesData` predicate for a resolved schema variant.
 *
 * Strategy (in order):
 * 1. Property with `const` value → data must have that property equal to the
 *    const (e.g. `call: { const: "http" }`).
 * 2. Single unique required property → data must have that key present.
 * 3. Scalar type → check `typeof data`.
 * 4. Object type (no const discriminator) → data must be a non-array object.
 * 5. Fallback → always returns false (last variant wins at the call site).
 */
/**
 * Extracts the `{ key: constValue }` pairs that act as write-once discriminators
 * on a resolved schema variant (Strategy-1 const properties, e.g. `call: "http"`).
 * Returns an empty object when the variant has no such discriminators.
 */
function buildConstWrites(resolved: Record<string, unknown>): Record<string, unknown> {
  const properties = resolved.properties as Record<string, unknown> | undefined;
  if (!properties) return {};
  const writes: Record<string, unknown> = {};
  for (const [key, propSchema] of Object.entries(properties)) {
    if (isObjectNotArray(propSchema)) {
      const constVal = (propSchema as Record<string, unknown>).const;
      if (constVal !== undefined) {
        writes[key] = constVal;
      }
    }
  }
  return writes;
}

/**
 * The key that identifies a variant: its only required property (optional ones may
 * sit beside it, e.g. listen's `any` + `until`). Shared by `buildDiscriminator`, which
 * reads the selection, and `withPresenceKey`, which writes it — they must agree, or
 * an empty switch to the variant loses the selection.
 */
function singleRequiredKey(resolved: Record<string, unknown>): string | undefined {
  const properties = resolved.properties as Record<string, unknown> | undefined;
  const required = requiredList(resolved);
  const key = required.length === 1 ? required[0] : undefined;
  return properties && key !== undefined && key in properties ? key : undefined;
}

/** The variant's single required property as its identifying key, when no `const` identifies it. */
function withRequiredKey(resolved: Record<string, unknown>): { identifyingKeys?: string[] } {
  if (Object.keys(buildConstWrites(resolved)).length > 0) return {};
  const key = singleRequiredKey(resolved);
  return key === undefined ? {} : { identifyingKeys: [key] };
}

/**
 * Returns presence key for variants identified by a single required object or list property
 * (listen's `one` vs `all` / `any`).
 */
function withPresenceKey(
  resolved: Record<string, unknown>,
  defs: Record<string, unknown> | undefined,
): { presenceKey?: string; presenceKeyHoldsList?: true } {
  if (Object.keys(buildConstWrites(resolved)).length > 0) return {};
  const key = singleRequiredKey(resolved);
  if (key === undefined) return {};

  const prop = (resolved.properties as Record<string, unknown>)[key];
  if (!isObjectNotArray(prop)) return {};
  const target = typeof prop.$ref === "string" ? { ...resolveRef(prop.$ref, defs), ...prop } : prop;
  if (target.type === "array") return { presenceKey: key, presenceKeyHoldsList: true };
  return target.type === "object" ? { presenceKey: key } : {};
}

function buildDiscriminator(resolved: Record<string, unknown>): (data: unknown) => boolean {
  const properties = resolved.properties as Record<string, unknown> | undefined;

  // Strategy 1: property with `const`
  if (properties) {
    for (const [key, propSchema] of Object.entries(properties)) {
      if (isObjectNotArray(propSchema)) {
        const constVal = (propSchema as Record<string, unknown>).const;
        if (constVal !== undefined) {
          return (data: unknown) =>
            isObjectNotArray(data) && (data as Record<string, unknown>)[key] === constVal;
        }
      }
    }
  }

  // Strategy 2: single required property key (variant may have optional properties too).
  const uniqueKey = singleRequiredKey(resolved);
  if (uniqueKey !== undefined) {
    return (data: unknown) => isObjectNotArray(data) && data[uniqueKey] !== undefined;
  }

  // Strategy 3: pattern-refined string discriminator.
  if (typeof resolved.pattern === "string") {
    // Exact-match: use the schema's own pattern as the discriminator.
    const rx = new RegExp(resolved.pattern);
    return (data: unknown) => typeof data === "string" && rx.test(data);
  }
  if (resolved.type === "string") {
    return (data: unknown) => typeof data === "string";
  }
  if (Array.isArray(resolved.anyOf)) {
    // anyOf string schema (e.g. uriTemplate) — matches any string that is NOT
    // a runtime expression, so expression values are never claimed by this branch.
    return (data: unknown) => typeof data === "string" && !RUNTIME_EXPRESSION_PATTERN.test(data);
  }
  if (resolved.type === "number" || resolved.type === "integer") {
    return (data: unknown) => typeof data === "number";
  }
  if (resolved.type === "boolean") {
    return (data: unknown) => typeof data === "boolean";
  }
  if (resolved.type === "array") {
    return Array.isArray;
  }

  // Strategy 4: object type
  if (resolved.type === "object" || properties) {
    return (data: unknown) => isObjectNotArray(data);
  }

  // Fallback
  return () => false;
}

// ---------------------------------------------------------------------------

/** Intermediate representation for a resolved oneOf/anyOf candidate before collapsing. */
type ResolvedVariant = {
  kind: "string" | "number" | "boolean" | "enum" | "map" | "json" | "object" | "duration";
  label: string;
  matchesData: (data: unknown) => boolean;
  fields: FormFieldDescriptor[];
  resolved: Record<string, unknown>;
  c: Record<string, unknown>;
};

/**
 * Generic object options (without identifying properties like `const` or required keys)
 * match any object. To prevent them from incorrectly claiming data meant for more specific
 * options, they are listed last in the schema
 */
function leaveIdentifiedDataToSiblings(items: ResolvedVariant[]): void {
  const identifyingKeys = (item: ResolvedVariant): string[] =>
    withRequiredKey(item.resolved).identifyingKeys ?? [];
  for (const item of items) {
    const hasConst = Object.keys(buildConstWrites(item.resolved)).length > 0;
    if (item.kind !== "object" || hasConst || identifyingKeys(item).length > 0) continue;
    const siblingKeys = items.filter((other) => other !== item).flatMap(identifyingKeys);
    const matchAnyObject = item.matchesData;
    item.matchesData = (data: unknown) =>
      matchAnyObject(data) &&
      !siblingKeys.some((key) => (data as Record<string, unknown>)[key] !== undefined);
  }
}

/** The label and the description of the property that owns a `oneOf`/`anyOf`. */
type OneOfOwner = { label: string; description: string | undefined };

function buildOneOfVariants(
  candidates: unknown[],
  defs: Record<string, unknown> | undefined,
  parentPath: string,
  format: ContentFormat = "yaml",
  owner?: OneOfOwner,
): OneOfVariant[] {
  const leafPath = parentPath || "__leaf__";
  const isApiEndpoint = isApiEndpointPath(parentPath);

  // First pass: resolve candidate refs and build raw variant list
  const resolvedList = flattenNestedUnions(candidates, defs).flatMap(
    (candidate, idx): ResolvedVariant[] => {
      if (!isObjectNotArray(candidate)) return [];
      const c = candidate as Record<string, unknown>;

      let resolved: Record<string, unknown> = c;
      if (typeof c.$ref === "string") {
        const ref = resolveRef(c.$ref, defs);
        if (ref) resolved = mergeRef(ref, c);
      }

      const titleCandidate =
        typeof c.title === "string"
          ? c.title
          : typeof resolved.title === "string"
            ? resolved.title
            : typeof resolved.type === "string"
              ? resolved.type
              : undefined;

      const isRe = isRuntimeExpressionSchema(c, resolved);
      // The schema says what a string alternative is, whatever title the property gives it.
      const rawLabel = isRe
        ? "Expression"
        : isUriSchema(resolved)
          ? "URI"
          : titleCandidate
            ? formatVariantLabel(titleCandidate)
            : `Option ${idx + 1}`;
      const matchesData = buildDiscriminator(resolved);

      // Variants with no fixed properties and no nested oneOf/anyOf are either maps or scalars.
      // An anyOf whose alternatives are all URIs (e.g. a URI template) is a string scalar.
      const isUriAnyOf =
        Array.isArray(resolved.anyOf) &&
        !resolved.properties &&
        !Array.isArray(resolved.oneOf) &&
        isUriSchema(resolved);
      if (
        (!resolved.properties &&
          !Array.isArray(resolved.oneOf) &&
          !Array.isArray(resolved.anyOf)) ||
        isUriAnyOf
      ) {
        // ── Truly-empty schema {} — treat as unconstrained JSON value ─────────
        if (isUnconstrainedSchema(resolved)) {
          // Use the schema title when available, otherwise derive from the last
          // segment of the parent path (e.g. "emit.event.with.data" → "data"),
          // capitalised. Generic fallback labels like "Option N" are replaced.
          const isFallbackLabel = /^Option \d+$/.test(rawLabel);
          const pathSegment = parentPath.split(".").pop() ?? "";
          const valueLabel = isFallbackLabel
            ? pathSegment
              ? capitalize(pathSegment)
              : "Value"
            : rawLabel;
          const jsonField: JsonField = {
            kind: "json",
            format,
            path: leafPath,
            label: valueLabel,
            required: false,
          };
          return [
            {
              kind: "json" as const,
              label: valueLabel,
              // Match any non-string value, including undefined and null.
              matchesData: (d) => typeof d !== "string",
              fields: [jsonField],
              resolved,
              c,
            },
          ];
        }

        // ── Key-value map variant ────────────────────────────────────────────
        if (isMapSchema(resolved)) {
          // Exception: keys that hold arbitrary structured documents (e.g. `as`
          // in output/export) must use a JSON/YAML textarea even when the schema
          // is an unconstrained object — a flat key-value editor cannot represent
          // nested structures or arrays.
          const lastSegment = parentPath.split(".").pop() ?? parentPath;
          if (isStructuredPayload(lastSegment, parentPath)) {
            const jsonField: JsonField = {
              kind: "json",
              format,
              path: leafPath,
              label: "object",
              required: false,
              isObject: true,
            };
            return [
              {
                kind: "json" as const,
                label: "object",
                // Any present non-string value: an absent one (a field just added) opens on the
                // string option.
                matchesData: (d) => d !== undefined && typeof d !== "string",
                fields: [jsonField],
                resolved,
                c,
              },
            ];
          }
          const isGenericTypeLabel = GENERIC_TYPE_LABELS.has(titleCandidate ?? "");
          const label =
            titleCandidate && !isGenericTypeLabel
              ? formatVariantLabel(titleCandidate)
              : "key-value";
          const mapField: MapField = {
            kind: "map",
            path: leafPath,
            label,
            required: false,
            ...mapValueType(resolved),
          };
          return [{ kind: "map" as const, label, matchesData, fields: [mapField], resolved, c }];
        }

        // ── Pure scalar variants ─────────────────────────────────────────────
        let leafField: FormFieldDescriptor;

        if (resolved.type === "string" && Array.isArray(resolved.enum)) {
          leafField = {
            kind: "enum",
            path: leafPath,
            label: rawLabel,
            required: false,
            options: resolved.enum as string[],
          };
          return [
            {
              kind: "enum" as const,
              label: rawLabel,
              matchesData,
              fields: [leafField],
              resolved,
              c,
            },
          ];
        } else if (resolved.type === "number" || resolved.type === "integer") {
          leafField = { kind: "number", path: leafPath, label: rawLabel, required: false };
          return [
            {
              kind: "number" as const,
              label: rawLabel,
              matchesData,
              fields: [leafField],
              resolved,
              c,
            },
          ];
        } else if (resolved.type === "boolean") {
          leafField = { kind: "boolean", path: leafPath, label: rawLabel, required: false };
          return [
            {
              kind: "boolean" as const,
              label: rawLabel,
              matchesData,
              fields: [leafField],
              resolved,
              c,
            },
          ];
        } else if (resolved.type === "array") {
          // An inline array (`for.in`): its items are unconstrained, so it is edited as text.
          leafField = {
            kind: "json",
            format,
            path: leafPath,
            label: rawLabel,
            required: false,
            isArray: true,
            variantSchema: resolved,
          };
          return [
            {
              kind: "json" as const,
              label: rawLabel,
              matchesData,
              fields: [leafField],
              resolved,
              c,
            },
          ];
        } else if (
          resolved.type === "string" &&
          typeof resolved.pattern === "string" &&
          resolved.pattern.startsWith("^P")
        ) {
          // ISO 8601 duration literal — emit as kind:"duration" so it stays
          // separate from plain strings in the collapse pass.
          leafField = { kind: "duration", path: leafPath, label: rawLabel, required: false };
          return [
            {
              kind: "duration" as const,
              label: rawLabel,
              matchesData,
              fields: [leafField],
              resolved,
              c,
            },
          ];
        } else {
          // plain string (or a URI anyOf or runtimeExpression)
          const placeholder = isRe
            ? "${...}"
            : isApiEndpoint
              ? API_ENDPOINT_PLACEHOLDER
              : resolved.format === "date-time"
                ? DATE_TIME_PLACEHOLDER
                : undefined;

          leafField = {
            kind: "string",
            path: leafPath,
            label: rawLabel,
            required: false,
            multiline: false,
            isRuntimeExpression: isRe,
            ...(placeholder ? { placeholder } : {}),
          };
          return [
            {
              kind: "string" as const,
              label: rawLabel,
              matchesData,
              fields: [leafField],
              resolved,
              c,
            },
          ];
        }
      }

      const req = new Set<string>(requiredList(resolved));
      const children = schemaToFormFields(
        resolved as DereferencedSchema,
        defs,
        req,
        parentPath,
        format,
      );

      return [
        { kind: "object" as const, label: rawLabel, matchesData, fields: children, resolved, c },
      ];
    },
  );

  const isExpression = (item: ResolvedVariant): boolean =>
    isRuntimeExpressionSchema(item.c, item.resolved);

  if (resolvedList.some(isExpression)) {
    for (const item of resolvedList) {
      if (item.kind !== "string" || isExpression(item)) {
        continue;
      }
      const matchLiteral = item.matchesData;
      item.matchesData = (data: unknown) =>
        matchLiteral(data) && !RUNTIME_EXPRESSION_PATTERN.test(String(data));
    }
  }

  leaveIdentifiedDataToSiblings(resolvedList);

  // Second pass: every string alternative (a literal and a runtime expression) is one text
  // input, so they merge into a single option, wherever they sit among the other options.
  // The content decides which alternative applies, and the schema validation reports errors.
  const stringItems: ResolvedVariant[] = resolvedList.filter((item) => item.kind === "string");
  let mergedStringVariant: OneOfVariant | undefined;
  if (stringItems.length > 1) {
    // Literals first, then expressions. The label and the placeholder are the values the
    // schema and the existing code already give the alternatives, joined as they are.
    const orderedItems: ResolvedVariant[] = [
      ...stringItems.filter((item) => !isExpression(item)),
      ...stringItems.filter(isExpression),
    ];
    const joinUnique = (values: (string | undefined)[], separator: string): string =>
      [...new Set(values.filter((v): v is string => v !== undefined))].join(separator);
    // The alternatives' names, literals first, then the expression (`URI / Expression`).
    const mergedName: string = joinUnique(
      orderedItems.map((item) => item.label),
      MERGED_VALUE_SEPARATOR,
    );
    const hasExpressionAlternative: boolean = stringItems.some(isExpression);
    // A URI literal merged with an expression shows the example URI, wherever its path is, as
    // the endpoint URIs do: the schema marks it a URI by its `format`.
    const placeholderOf = (item: ResolvedVariant): string | undefined =>
      (item.fields[0] as StringField).placeholder ??
      (hasExpressionAlternative && !isExpression(item) && isUriSchema(item.resolved)
        ? API_ENDPOINT_PLACEHOLDER
        : undefined);
    const placeholders: string = joinUnique(
      orderedItems.map(placeholderOf),
      MERGED_VALUE_SEPARATOR,
    );
    const placeholder: string | undefined = placeholders === "" ? undefined : placeholders;
    const onlyStrings: boolean = stringItems.length === resolvedList.length;
    // A field that stands alone keeps its property's label and names the alternatives in a
    // caption. The label is capitalized like the alternatives' names, as a property whose title
    // does not end with its key is labelled by the raw key. An option inside a picker is named
    // after the alternatives.
    const standingOwner: OneOfOwner | undefined = onlyStrings ? owner : undefined;
    const fieldLabel: string = standingOwner ? capitalize(standingOwner.label) : mergedName;
    // A field that stands alone has a tooltip: its property's description and each
    // alternative's. An option inside a picker has none.
    const fieldDescription: string = standingOwner
      ? joinUnique(
          [standingOwner.description, ...orderedItems.map((i) => descriptionOf(i.resolved))],
          " ",
        )
      : "";
    const mergedField: StringField = {
      kind: "string",
      path: leafPath,
      label: fieldLabel,
      ...(standingOwner ? { caption: mergedName } : {}),
      ...(fieldDescription !== "" ? { description: fieldDescription } : {}),
      required: false,
      multiline: false,
      isRuntimeExpression: false,
      ...(hasExpressionAlternative ? { hasExpressionAlternative: true } : {}),
      ...(placeholder !== undefined ? { placeholder } : {}),
    };
    mergedStringVariant = {
      label: mergedName,
      fields: [mergedField],
      matchesData: buildStringMatchesData(stringItems.map((item) => item.matchesData)),
      constWrites: {},
    };
    // Only strings: a single variant, which the callers unwrap into a plain field.
    if (onlyStrings) return [mergedStringVariant];
  }

  const collapsed: OneOfVariant[] = [];

  for (const item of resolvedList) {
    if (item.kind === "string" && mergedStringVariant !== undefined) {
      if (item === stringItems[0]) collapsed.push(mergedStringVariant);
    } else {
      collapsed.push({
        label: item.label,
        fields: item.fields,
        matchesData: item.matchesData,
        constWrites: buildConstWrites(item.resolved),
        ...withSchemaBranch(parentPath, candidates, item.c),
        ...withPresenceKey(item.resolved, defs),
        ...withRequiredKey(item.resolved),
        ...atLeastOneOf(item.resolved),
      });
    }
  }

  // Mark data fields whose sibling variants include an expression variant.
  const hasExpVariantInCollapsed = collapsed.some(
    (v) => v.fields[0]?.kind === "string" && (v.fields[0] as StringField).isRuntimeExpression,
  );
  if (hasExpVariantInCollapsed) {
    for (const v of collapsed) {
      const f = v.fields[0];
      if (f?.kind === "json") f.hasExpressionSibling = true;
    }
  }

  return collapsed.flatMap((variant) => {
    const nested = samePathOneOf(variant, parentPath);
    return nested === undefined ? [variant] : nested.variants;
  });
}

/**
 * Replaces each candidate that is only a `oneOf` (no properties of its own) with its
 * alternatives, recursively. Its string alternatives then merge with their siblings, and
 * each alternative keeps its own `matchesData`: a nested union has no discriminator of its
 * own, so it would never match the saved value.
 */
function flattenNestedUnions(
  candidates: unknown[],
  defs: Record<string, unknown> | undefined,
): unknown[] {
  return candidates.flatMap((candidate): unknown[] => {
    if (!isObjectNotArray(candidate)) return [candidate];
    const c = candidate as Record<string, unknown>;
    const ref = typeof c.$ref === "string" ? resolveRef(c.$ref, defs) : undefined;
    const resolved = ref ? mergeRef(ref, c) : c;
    if (!Array.isArray(resolved.oneOf)) return [candidate];
    if (!resolved.properties) return flattenNestedUnions(resolved.oneOf as unknown[], defs);
    // A union that only forbids some of its options' properties (listen's `until`: a strategy
    // without an `until` of its own) offers those options without them.
    const forbidden = forbiddenKeys(resolved.properties);
    if (forbidden === undefined) return [candidate];
    return flattenNestedUnions(resolved.oneOf as unknown[], defs).map((option) =>
      withoutProperties(option, forbidden),
    );
  });
}

/** The option with the given properties removed. */
function withoutProperties(option: unknown, keys: string[]): unknown {
  if (!isObjectNotArray(option) || !isObjectNotArray(option.properties)) return option;
  const properties = { ...option.properties };
  for (const key of keys) delete properties[key];
  return { ...option, properties };
}

/**
 * Nested one-ofs at same path are flattened (would share sentinel, causing conflicts).
 */
function samePathOneOf(variant: OneOfVariant, path: string): OneOfField | undefined {
  const [only, ...rest] = variant.fields;
  if (only?.kind !== "one-of" || only.path !== path || rest.length > 0) return undefined;
  if (Object.keys(variant.constWrites).length > 0 || variant.presenceKey !== undefined) {
    return undefined;
  }
  return only;
}

/**
 * Builds the `matchesData` predicate for a collapsed/merged string variant.
 */
function buildStringMatchesData(preds: ((data: unknown) => boolean)[]): (data: unknown) => boolean {
  return (data: unknown) => preds.some((p) => p(data));
}
