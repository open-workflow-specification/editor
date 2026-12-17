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

type SchemaFilter = typeof import("../../src/core/schemaFilter");

/** The module read against a stand-in for the SDK's bundled schema. */
async function withDefs($defs: Record<string, unknown>): Promise<SchemaFilter> {
  vi.resetModules();
  vi.doMock("@openworkflowspec/sdk", () => ({ workflowSchema: { $defs } }));
  return import("../../src/core/schemaFilter");
}

afterEach(() => {
  vi.doUnmock("@openworkflowspec/sdk");
  vi.resetModules();
});

describe("schemaFilter without taskBase", () => {
  it("has no base keys and keeps titles and property order", async () => {
    const { getSchemaForDefinition, getTaskBaseKeys } = await withDefs({
      thing: { title: "Thing", type: "object", properties: { b: {}, a: { title: "A" } } },
    });
    expect(getTaskBaseKeys().size).toBe(0);
    const schema = getSchemaForDefinition("thing");
    expect(schema).toEqual({
      title: "Thing",
      type: "object",
      properties: { b: {}, a: { title: "A" } },
    });
    expect(schema).not.toHaveProperty("$defs");
  });
});

describe("schemaFilter with a taskBase", () => {
  it("strips inherited titles and moves base properties after the task's own", async () => {
    const { getSchemaForDefinition } = await withDefs({
      taskBase: {
        type: "object",
        properties: {
          if: { title: "TaskIf" },
          next: { oneOf: [{ title: "FlowDirective" }, { type: "string" }] },
          input: { title: 1 },
        },
      },
      myTask: {
        type: "object",
        properties: {
          if: { title: "TaskIf" },
          next: { title: "FlowDirective" },
          own: { title: "Own" },
        },
      },
      baseOnly: { type: "object", properties: { if: { title: "TaskIf" } } },
    });
    const props = getSchemaForDefinition("myTask").properties as Record<string, unknown>;
    expect(props).toEqual({ own: { title: "Own" }, if: {}, next: {} });
    expect(Object.keys(props)).toEqual(["own", "if", "next"]);
    expect(getSchemaForDefinition("baseOnly").properties).toEqual({ if: {} });
  });
});

describe("getSchemaForDefinition", () => {
  it("throws for an unknown definition", async () => {
    const { getSchemaForDefinition } = await withDefs({});
    expect(() => getSchemaForDefinition("missing")).toThrow(/"missing" not found/);
  });

  it("bundles the referenced definitions that exist and skips the missing ones", async () => {
    const { getSchemaForDefinition } = await withDefs({
      task: {
        type: "object",
        properties: { a: { $ref: "#/$defs/leaf" }, b: { $ref: "#/$defs/gone" } },
      },
      leaf: { type: "object", properties: { c: { $ref: "#/$defs/deeper" } } },
      deeper: { type: "string" },
    });
    const schema = getSchemaForDefinition("task");
    expect(Object.keys(schema.$defs as object).sort()).toEqual(["deeper", "leaf"]);
    expect(getSchemaForDefinition("task")).toBe(schema);
  });

  it("breaks object cycles produced by the merge", async () => {
    const { getSchemaForDefinition } = await withDefs({
      a: { allOf: [{ $ref: "#/$defs/b" }, { properties: { x: { type: "string" } } }] },
      b: { properties: { child: { allOf: [{ $ref: "#/$defs/a" }, { description: "d" }] } } },
    });
    const schema = getSchemaForDefinition("b");
    expect(() => JSON.stringify(schema)).not.toThrow();
    expect(schema.properties).toHaveProperty("child");
  });

  it("keeps a $ref beside forbidden properties instead of merging it", async () => {
    const { getSchemaForDefinition } = await withDefs({
      strategy: {
        type: "object",
        properties: {
          until: { allOf: [{ $ref: "#/$defs/strategy" }, { properties: { until: false } }] },
        },
      },
    });
    const until = (getSchemaForDefinition("strategy").properties as Record<string, unknown>).until;
    expect(until).toEqual({ $ref: "#/$defs/strategy", properties: { until: false } });
  });
});

describe("getReferencedDefinitions", () => {
  const defs = {
    taskBase: { type: "object", properties: { if: { type: "string" } } },
    taskList: { type: "array", items: { additionalProperties: { $ref: "#/$defs/task" } } },
    plainArray: { type: "array" },
    otherArray: { type: "array", items: { additionalProperties: { $ref: "#/$defs/other" } } },
    myTask: {
      allOf: [
        { $ref: "#/$defs/taskBase" },
        { $ref: "#/$defs/endpoint", description: "not a mixin" },
        {
          properties: {
            do: { $ref: "#/$defs/taskList" },
            ext: { $ref: "other.json#/x" },
            list: { $ref: "#/$defs/otherArray" },
          },
        },
      ],
    },
    unionTask: {
      oneOf: [
        {
          allOf: [
            { $ref: "#/$defs/unionBase" },
            { properties: { x: { $ref: "#/$defs/endpoint" } } },
          ],
        },
      ],
    },
  };

  it("returns nothing for an unknown definition", async () => {
    const { getReferencedDefinitions } = await withDefs(defs);
    expect(getReferencedDefinitions("missing")).toEqual([]);
  });

  it("skips mixins, task lists and non-local refs, also inside union variants", async () => {
    const { getReferencedDefinitions } = await withDefs(defs);
    expect(getReferencedDefinitions("myTask")).toEqual(["endpoint", "otherArray"]);
    expect(getReferencedDefinitions("unionTask")).toEqual(["endpoint"]);
  });
});
