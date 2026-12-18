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

import type { Specification } from "@openworkflowspec/sdk";
import { afterEach, describe, expect, it, vi } from "vitest";

type TaskSubType = typeof import("../../src/core/taskSubType");

/** The module read against a stand-in for the SDK's bundled schema. */
async function withSchema(workflowSchema: unknown): Promise<TaskSubType> {
  vi.resetModules();
  vi.doMock("@openworkflowspec/sdk", () => ({ workflowSchema }));
  return import("../../src/core/taskSubType");
}

const runTask = (run: unknown) => ({ run }) as unknown as Specification.RunTask;
const listenTask = (to: unknown) => ({ listen: { to } }) as unknown as Specification.ListenTask;

afterEach(() => {
  vi.doUnmock("@openworkflowspec/sdk");
  vi.resetModules();
});

describe("getRunSharedKeys on a schema missing the expected parts", () => {
  it.each([
    ["no $defs", {}],
    ["no runTask", { $defs: {} }],
    ["a runTask without allOf", { $defs: { runTask: { properties: {} } } }],
    [
      "allOf parts without a run property",
      { $defs: { runTask: { allOf: [null, { properties: "x" }, { properties: { other: {} } }] } } },
    ],
    [
      "a run property without properties",
      { $defs: { runTask: { allOf: [{ properties: { run: { type: "object" } } }] } } },
    ],
  ])("returns no keys for %s, and the first run key is the subtype", async (_label, schema) => {
    const { getRunSharedKeys, getRunSubType } = await withSchema(schema);
    expect(getRunSharedKeys().size).toBe(0);
    expect(getRunSubType(runTask({ await: true, shell: {} }))).toBe("await");
  });

  it("reads the shared keys from the first allOf part holding run properties", async () => {
    const { getRunSharedKeys, getRunSubType } = await withSchema({
      $defs: {
        runTask: {
          allOf: [
            { $ref: "#/$defs/taskBase" },
            { properties: { run: { properties: { await: {} } } } },
          ],
        },
      },
    });
    expect([...getRunSharedKeys()]).toEqual(["await"]);
    expect(getRunSharedKeys()).toBe(getRunSharedKeys());
    expect(getRunSubType(runTask({ await: true, shell: {} }))).toBe("shell");
    expect(getRunSubType(runTask("shell"))).toBeUndefined();
  });
});

describe("getListenSubType on a schema missing the expected parts", () => {
  it.each([
    ["no $defs", {}],
    ["no eventConsumptionStrategy", { $defs: {} }],
    ["a strategy without oneOf", { $defs: { eventConsumptionStrategy: { type: "object" } } }],
    [
      "options without properties",
      { $defs: { eventConsumptionStrategy: { oneOf: [null, { required: ["any"] }] } } },
    ],
  ])("treats no key as a modifier for %s", async (_label, schema) => {
    const { getListenSubType } = await withSchema(schema);
    expect(getListenSubType(listenTask({ until: "${ .done }", any: [] }))).toBe("until");
  });

  it("treats every property of an option without required as a modifier", async () => {
    const { getListenSubType } = await withSchema({
      $defs: {
        eventConsumptionStrategy: {
          oneOf: [
            { properties: { any: {}, until: {} } },
            { properties: { one: {} }, required: ["one"] },
          ],
        },
      },
    });
    expect(getListenSubType(listenTask({ until: "x", any: [] }))).toBeUndefined();
    expect(getListenSubType(listenTask({ one: {} }))).toBe("one");
    expect(getListenSubType(listenTask(undefined))).toBeUndefined();
  });
});
