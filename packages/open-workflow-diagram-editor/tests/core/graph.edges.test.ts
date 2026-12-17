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
import { type FlatGraphNode, GraphNodeType } from "@openworkflowspec/sdk";
import { fixNodesConnections, getDefaultCaseEdgeIds } from "../../src/core/graph";
import { createFlatGraph } from "../test-utils/graph-helpers";

const switchNode = (id: string, task?: unknown): FlatGraphNode =>
  ({ id, type: GraphNodeType.Switch, ...(task !== undefined ? { task } : {}) }) as FlatGraphNode;

describe("getDefaultCaseEdgeIds on malformed switches", () => {
  it("skips a switch node with no task or a non-array switch", () => {
    const graph = createFlatGraph(
      [switchNode("s1"), switchNode("s2", { switch: { notAList: true } })],
      [
        { id: "e1", sourceId: "s1", targetId: "x", label: "anything" },
        { id: "e2", sourceId: "s2", targetId: "x", label: "notAList" },
      ],
    );

    expect(getDefaultCaseEdgeIds(graph)).toEqual(new Set());
  });

  it("ignores null and empty case entries", () => {
    const graph = createFlatGraph(
      [switchNode("s", { switch: [null, {}, { fallback: {} }] })],
      [{ id: "e", sourceId: "s", targetId: "x", label: "fallback" }],
    );

    expect(getDefaultCaseEdgeIds(graph)).toEqual(new Set(["e"]));
  });

  it("does not pick an unlabelled edge from a switch with a default case", () => {
    const graph = createFlatGraph(
      [switchNode("s", { switch: [{ fallback: {} }] })],
      // The SDK may leave an edge unlabelled although the helper's type requires a label
      [{ id: "e", sourceId: "s", targetId: "x" } as Parameters<typeof createFlatGraph>[1][number]],
    );

    expect(getDefaultCaseEdgeIds(graph)).toEqual(new Set());
  });
});

describe("fixNodesConnections with a parent missing from the graph", () => {
  it("still redirects the child's outgoing edge to the parent's exit", () => {
    const child = { id: "child", type: GraphNodeType.Call, parentId: "ghost" } as FlatGraphNode;
    const exit = { id: "exit", type: GraphNodeType.Exit, parentId: "ghost" } as FlatGraphNode;
    const outside = { id: "outside", type: GraphNodeType.Call } as FlatGraphNode;
    const graph = createFlatGraph(
      [child, exit, outside],
      [{ id: "e", sourceId: "child", targetId: "outside", label: "" }],
    );

    const fixed = fixNodesConnections(graph);

    expect(fixed.edges[0]).toMatchObject({ sourceId: "child", targetId: "exit" });
    expect(fixed.edges[1]).toMatchObject({ sourceId: "ghost", targetId: "outside" });
  });
});
