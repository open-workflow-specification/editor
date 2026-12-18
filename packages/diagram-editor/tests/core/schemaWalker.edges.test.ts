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

import { afterEach, describe, expect, it, vi } from "vitest";
import { GraphNodeType, workflowSchema } from "@openworkflowspec/sdk";
import {
  NODE_TYPE_TO_DEF,
  getFormFieldsForNodeType,
  getTaskDescriptionForNodeType,
  partitionTaskBaseFields,
} from "../../src/core/schemaWalker";
import * as schemaFilter from "../../src/core/schemaFilter";
import {
  ROOT_ONE_OF_PATH,
  type FormFieldDescriptor,
  type OneOfField,
} from "../../src/core/schemaToFormFields";

vi.mock("../../src/core/schemaFilter", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../src/core/schemaFilter")>();
  return { ...actual, getSchemaForDefinition: vi.fn(actual.getSchemaForDefinition) };
});

const str = (path: string): FormFieldDescriptor => ({
  kind: "string",
  path,
  label: path,
  required: false,
  multiline: false,
  isRuntimeExpression: false,
});

const root = (...variants: FormFieldDescriptor[][]): OneOfField => ({
  kind: "one-of",
  path: ROOT_ONE_OF_PATH,
  label: "Type",
  required: false,
  variants: variants.map((fields, index) => ({
    label: `V${index}`,
    fields,
    matchesData: () => false,
    constWrites: {},
  })),
});

describe("partitionTaskBaseFields edge cases", () => {
  it("leaves the variants alone when only some of them have a base field", () => {
    const oneOf = root([str("a"), str("if")], [str("b")]);

    expect(partitionTaskBaseFields([oneOf], new Set(["if"]))).toEqual([oneOf]);
  });

  it("leaves a root one-of with no variants alone", () => {
    const oneOf = root();

    expect(partitionTaskBaseFields([oneOf], new Set(["if"]))).toEqual([oneOf]);
  });
});

describe("getFormFieldsForNodeType edge cases", () => {
  it("returns no fields for a node type with no schema definition", () => {
    expect(getFormFieldsForNodeType("not-a-task")).toEqual([]);
  });

  it("returns no fields, and caches nothing, when the schema cannot be read", () => {
    vi.mocked(schemaFilter.getSchemaForDefinition).mockImplementationOnce(() => {
      throw new Error("schema changed");
    });

    expect(getFormFieldsForNodeType(GraphNodeType.Wait, "json")).toEqual([]);
    // The next call reads the schema again
    expect(getFormFieldsForNodeType(GraphNodeType.Wait, "json").length).toBeGreaterThan(0);
  });
});

describe("getTaskDescriptionForNodeType edge cases", () => {
  const schema = workflowSchema as Record<string, unknown>;
  const originalDefs = schema.$defs;

  afterEach(() => {
    schema.$defs = originalDefs;
  });

  it("returns undefined for a node type with no schema definition", () => {
    expect(getTaskDescriptionForNodeType("not-a-task")).toBeUndefined();
  });

  it("returns undefined when the schema has no definitions", () => {
    schema.$defs = undefined;

    expect(getTaskDescriptionForNodeType(GraphNodeType.Set)).toBeUndefined();
  });

  it("returns undefined when the definition has no description", () => {
    const defName = NODE_TYPE_TO_DEF[GraphNodeType.Set]!;
    schema.$defs = { ...(originalDefs as Record<string, unknown>), [defName]: { type: "object" } };

    expect(getTaskDescriptionForNodeType(GraphNodeType.Set)).toBeUndefined();
  });

  it("returns undefined when the definition is not an object", () => {
    const defName = NODE_TYPE_TO_DEF[GraphNodeType.Set]!;
    schema.$defs = { ...(originalDefs as Record<string, unknown>), [defName]: true };

    expect(getTaskDescriptionForNodeType(GraphNodeType.Set)).toBeUndefined();
  });

  it("reads the definition's description", () => {
    expect(typeof getTaskDescriptionForNodeType(GraphNodeType.Set)).toBe("string");
  });
});
