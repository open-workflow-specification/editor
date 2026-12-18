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

import * as React from "react";
import { describe, expect, it } from "vitest";
import { renderHook } from "@testing-library/react";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type * as RF from "@xyflow/react";
import type { Specification } from "@openworkflowspec/sdk";
import { parseWorkflow } from "../../src/core";
import { findTask } from "../../src/core/workflowEditing";
import { buildDiagramElements } from "../../src/react-flow/diagram/diagramBuilder";
import type { BaseNodeData } from "../../src/react-flow/nodes/Nodes";
import { DiagramEditorContext } from "../../src/store/DiagramEditorContext";
import {
  resolveFormNodeType,
  resolveTaskId,
  useSelectedTask,
} from "../../src/side-panel/selectedTask";
import { createMockContextValue } from "../test-utils/render-helpers";
import { nodeAt, parseFixture } from "../test-utils";

const EXAMPLES = join(__dirname, "../../stories/examples/workflows");
const plain = (value: unknown): unknown => structuredClone(value);

// The side panel reads the selected node's task from the model (current at once), not from the
// node's copy (current only after the diagram's layout). Both must name the same task.
describe("the model holds the task of every node that has one", () => {
  const files = readdirSync(EXAMPLES).filter((file) => file.endsWith(".yaml"));

  it("finds example workflows to check", () => {
    expect(files.length).toBeGreaterThan(30);
  });

  it.each(files)("%s", (file) => {
    const { model } = parseWorkflow(readFileSync(join(EXAMPLES, file), "utf8"));
    expect(model).not.toBeNull();
    const nodes = buildDiagramElements(model!).nodes as RF.Node<BaseNodeData>[];
    const withTask = nodes.filter((node) => node.data.task !== undefined);
    for (const node of withTask) {
      expect({ node: node.id, task: plain(findTask(model!, resolveTaskId(node))) }).toEqual({
        node: node.id,
        task: plain(node.data.task),
      });
    }
  });
});

const TRY_CATCH_WORKFLOW: Specification.Workflow = parseFixture(
  readFileSync(join(EXAMPLES, "try-catch-then.yaml"), "utf8"),
);

describe("resolveTaskId", () => {
  it.each([
    ["a try node", "/do/tryGetPet/try"],
    ["a catch container", "/do/tryGetPet/catch/do"],
  ])("names the parent task for %s", (_label, id) => {
    const node: RF.Node<BaseNodeData> = nodeAt(TRY_CATCH_WORKFLOW, id);
    expect(node.parentId).toBeDefined();
    expect(resolveTaskId(node)).toBe(node.parentId);
  });

  it("names the node itself when it has no parent", () => {
    const node: RF.Node<BaseNodeData> = nodeAt(TRY_CATCH_WORKFLOW, "/do/tryGetPet");
    expect(resolveTaskId({ ...node, type: "try" })).toBe(node.id);
  });
});

describe("useSelectedTask", () => {
  const node: RF.Node<BaseNodeData> = nodeAt(TRY_CATCH_WORKFLOW, "/do/tryGetPet");
  const staleTask: Record<string, unknown> = { set: { stale: true } };
  const render = (
    target: RF.Node<BaseNodeData>,
    model: Specification.Workflow | null,
  ): Record<string, unknown> | undefined => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <DiagramEditorContext.Provider value={createMockContextValue({ model })}>
        {children}
      </DiagramEditorContext.Provider>
    );
    return renderHook(() => useSelectedTask(target), { wrapper }).result.current;
  };

  it("reads the task from the model, not from the node's copy", () => {
    const stale: RF.Node<BaseNodeData> = { ...node, data: { ...node.data, task: staleTask } };
    expect(render(stale, TRY_CATCH_WORKFLOW)).toEqual(plain(node.data.task));
  });

  it("returns plain data, not the model's class instances", () => {
    const task = render(node, TRY_CATCH_WORKFLOW);
    expect(task).toEqual(plain(findTask(TRY_CATCH_WORKFLOW, node.id)));
    expect(Object.getPrototypeOf(task)).toBe(Object.prototype);
  });

  it.each([
    ["there is no model", null, node.id],
    ["the model lacks the task", TRY_CATCH_WORKFLOW, "/do/missing"],
  ])("falls back to the node's copy when %s", (_label, model, id) => {
    const target: RF.Node<BaseNodeData> = { ...node, id, data: { ...node.data, task: staleTask } };
    expect(render(target, model)).toBe(staleTask);
  });

  it("returns undefined for a node without a task", () => {
    const target: RF.Node<BaseNodeData> = { ...node, data: { ...node.data, task: undefined } };
    expect(render(target, TRY_CATCH_WORKFLOW)).toBeUndefined();
  });
});

describe("resolveFormNodeType", () => {
  const createNode = (type: string | undefined): RF.Node<BaseNodeData> => ({
    id: "/do/step1",
    ...(type === undefined ? {} : { type }),
    position: { x: 0, y: 0 },
    data: { label: "step1" },
  });

  it.each([
    ["derives the type from the task when present", "call", { set: { foo: "bar" } }, "set"],
    ["resolves the try type on a catch container node", "catch-container", { try: {} }, "try"],
    ["falls back to node.type when the task is undefined", "call", undefined, "call"],
    ["falls back to node.type when the task has no type key", "call", { other: 1 }, "call"],
    ["returns undefined when neither task nor node has a type", undefined, undefined, undefined],
  ])("%s", (_label, nodeType, task, expected) => {
    expect(resolveFormNodeType(createNode(nodeType), task)).toBe(expected);
  });
});
