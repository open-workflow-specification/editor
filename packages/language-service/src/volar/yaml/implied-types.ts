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

type Schema = { [keyword: string]: unknown };

const isSchema = (value: unknown): value is Schema =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Adds explicit `type` fields to properties like `with`, `endpoint`, and `for.in` so the
 * editor inserts them with colons. This lets users get proper value suggestions on the next
 * line instead of staying stuck on the key's line.
 */
export function withImpliedTypes<T extends object>(schema: T): T {
  const copy = structuredClone(schema) as T & Schema;
  const definitions = isSchema(copy.$defs) ? copy.$defs : {};
  const visit = (node: unknown): void => {
    if (Array.isArray(node)) return node.forEach(visit);
    if (!isSchema(node)) return;
    if (isSchema(node.properties)) {
      for (const property of Object.values(node.properties)) {
        if (!isSchema(property) || !insertsBareKey(property, definitions)) continue;
        const types = typesOf(property, definitions);
        if (types?.length) withType(property, types);
      }
    }
    Object.values(node).forEach(visit);
  };
  visit(copy);
  return copy;
}

/** Keywords that only describe (hover, completion details): the service leaves them beside a `$ref`. */
const DESCRIBING = new Set(["$ref", "title", "description", "markdownDescription"]);

/**
 * Checks if this property would be inserted as a bare key (without colon).
 * Properties with only a `$ref` follow that reference. Properties with a `$ref`
 * plus other fields are treated as having no type, so they insert without colons.
 */
function insertsBareKey(
  property: Schema,
  definitions: Schema,
  following = new Set<string>(),
): boolean {
  if (typeof property.$ref !== "string") return lacksType(property);
  if (Object.keys(property).some((keyword) => !DESCRIBING.has(keyword))) return true;
  const next = follow(property.$ref, definitions, following);
  return next ? insertsBareKey(next.target, definitions, next.following) : false;
}

/** Nothing the service reads a property's insert text from: no type, shape, choice or values. */
function lacksType(schema: Schema): boolean {
  return ["type", "properties", "items", "anyOf", "enum", "const"].every(
    (keyword) => !(keyword in schema),
  );
}

/**
 * `property` given `types`, in place. A `$ref` and what's beside it move into an `allOf` of their
 * own (which validates the same): beside the `$ref`, the service would move the type into its
 * `allOf` too, out of sight.
 */
function withType(property: Schema, types: string[]): void {
  if (typeof property.$ref === "string") {
    const inner: Schema = {};
    for (const [keyword, value] of Object.entries(property)) {
      if (keyword !== "$ref" && DESCRIBING.has(keyword)) continue;
      inner[keyword] = value;
      delete property[keyword];
    }
    property.allOf = [inner];
  }
  property.type = types;
}

/**
 * The JSON types `schema` allows, `string` first; `undefined` where a form says nothing. Read from
 * `type`, references and forms only: shape keywords (`properties`, `items`…) never restrict the
 * type, so inferring from them rejected valid values (`query: ${ … }`, beside `additionalProperties`).
 */
function typesOf(
  schema: Schema,
  definitions: Schema,
  following = new Set<string>(),
): string[] | undefined {
  if (typeof schema.type === "string") return [schema.type];
  if (Array.isArray(schema.type)) return stringFirst(schema.type as string[]);
  if (typeof schema.$ref === "string") {
    const next = follow(schema.$ref, definitions, following);
    return next && typesOf(next.target, definitions, next.following);
  }
  const forms = schema.oneOf ?? schema.anyOf;
  if (!Array.isArray(forms) || !forms.length) return undefined;
  const types = forms.map((form) =>
    isSchema(form) ? typesOf(form, definitions, following) : undefined,
  );
  if (types.some((type) => type === undefined)) return undefined;
  return stringFirst([...new Set(types.flat() as string[])]);
}

/** A local `$ref`'s target, unless the chain already passed through it (recursive schemas). */
function follow(ref: string, definitions: Schema, following: Set<string>) {
  const name = ref.replace("#/$defs/", "");
  const target = definitions[name];
  if (!isSchema(target) || following.has(name)) return undefined;
  return { target, following: new Set(following).add(name) };
}

const stringFirst = (types: string[]) =>
  types.includes("string") ? ["string", ...types.filter((type) => type !== "string")] : types;
