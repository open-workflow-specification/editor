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

import { describe, it, expect } from "vitest";
import type { ElkEdgeSection, ElkNode } from "elkjs/lib/elk.bundled.js";
import type { Edge, Node } from "@xyflow/react";
import {
  applyAutoLayout,
  buildElkGraphFromReactFlowGraph,
  matchReactFlowGraphWithElkLayoutedGraph,
} from "../../../src/react-flow/diagram/autoLayout";
import type { ReactFlowGraph } from "../../../src/react-flow/diagram/diagramBuilder";

const node = (id: string, parentId?: string): Node => ({
  id,
  position: { x: 0, y: 0 },
  data: {},
  ...(parentId !== undefined ? { parentId } : {}),
});

const edge = (id: string, source: string, target: string, data?: Edge["data"]): Edge => ({
  id,
  source,
  target,
  ...(data !== undefined ? { data } : {}),
});

describe("buildElkGraphFromReactFlowGraph edge cases", () => {
  it("places a child whose parent is not in the graph at the root", () => {
    const elk = buildElkGraphFromReactFlowGraph({ nodes: [node("orphan", "ghost")], edges: [] });

    expect(elk.children?.map((child) => child.id)).toEqual(["orphan"]);
  });

  it("places an edge between two containers in their common ancestor, on the source's shared port", () => {
    const graph: ReactFlowGraph = {
      nodes: [
        node("outer"),
        node("c1", "outer"),
        node("c1child", "c1"),
        node("c2", "outer"),
        node("c2child", "c2"),
      ],
      edges: [edge("c1-c2", "c1", "c2")],
    };

    const elk = buildElkGraphFromReactFlowGraph(graph);
    const outer = elk.children?.find((child) => child.id === "outer");

    expect(elk.edges).toEqual([]);
    // Containers get an out port only, so the target is the container itself
    expect(outer?.edges).toEqual([{ id: "c1-c2", sources: ["c1_out"], targets: ["c2"] }]);
  });

  it("targets the node ids directly when an edge references nodes missing from the graph", () => {
    const elk = buildElkGraphFromReactFlowGraph({
      nodes: [node("a")],
      edges: [edge("ghost-a", "ghost", "a"), edge("a-ghost", "a", "nowhere")],
    });

    expect(elk.edges).toEqual([
      { id: "ghost-a", sources: ["ghost"], targets: ["a_in"] },
      { id: "a-ghost", sources: ["a_out"], targets: ["nowhere"] },
    ]);
  });
});

describe("matchReactFlowGraphWithElkLayoutedGraph edge cases", () => {
  const section = {
    startPoint: { x: 0, y: 0 },
    bendPoints: [{ x: 5, y: 5 }],
    endPoint: { x: 9, y: 9 },
  };

  /** An ELK result with the edge inside `parent`, nested under `grand`. */
  const nested = (grand: Partial<ElkNode>, parent: Partial<ElkNode>): ElkNode => ({
    id: "root",
    children: [
      {
        id: "grand",
        ...grand,
        children: [
          {
            id: "parent",
            ...parent,
            children: [{ id: "a" }, { id: "b" }],
            edges: [
              { id: "a-b", sources: ["a"], targets: ["b"], sections: [{ id: "s", ...section }] },
            ],
          },
        ],
      },
    ],
  });

  const graph: ReactFlowGraph = {
    nodes: [node("grand"), node("parent", "grand"), node("a", "parent"), node("b", "parent")],
    edges: [edge("a-b", "a", "b")],
  };

  const wayPointsOf = (layouted: ElkNode) =>
    matchReactFlowGraphWithElkLayoutedGraph(graph, layouted).edges[0]?.data?.wayPoints;

  it("adds every ancestor's offset to the bend points of a nested edge", () => {
    expect(wayPointsOf(nested({ x: 100, y: 200 }, { x: 10, y: 20 }))).toEqual([{ x: 115, y: 225 }]);
  });

  it("keeps bend points relative when the edge's parent has no coordinates", () => {
    expect(wayPointsOf(nested({ x: 100, y: 200 }, {}))).toEqual([{ x: 5, y: 5 }]);
  });

  it("stops adding offsets at the first ancestor with no coordinates", () => {
    expect(wayPointsOf(nested({}, { x: 10, y: 20 }))).toEqual([{ x: 15, y: 25 }]);
  });

  it("handles an edge with no data", () => {
    const result = matchReactFlowGraphWithElkLayoutedGraph(
      { nodes: [node("a"), node("b")], edges: [edge("a-b", "a", "b")] },
      {
        id: "root",
        edges: [{ id: "a-b", sources: ["a"], targets: ["b"], sections: [{ id: "s", ...section }] }],
      },
    );

    expect(result.edges[0]?.data).toEqual({ wayPoints: [{ x: 5, y: 5 }] });
  });

  it("gives no bend points to a section with neither start nor end point", () => {
    const result = matchReactFlowGraphWithElkLayoutedGraph(
      { nodes: [], edges: [edge("a-b", "a", "b", { wayPoints: [{ x: 1, y: 1 }] })] },
      {
        id: "root",
        edges: [
          {
            id: "a-b",
            sources: ["a"],
            targets: ["b"],
            // ELK always sets both, so build the partial section by hand
            sections: [{ id: "s", bendPoints: [{ x: 5, y: 5 }] } as unknown as ElkEdgeSection],
          },
        ],
      },
    );

    expect(result.edges[0]?.data?.wayPoints).toEqual([]);
  });
});

describe("applyAutoLayout", () => {
  it("rejects with an AbortError when the layout is aborted", async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(
      applyAutoLayout({ nodes: [node("a")], edges: [] }, controller.signal),
    ).rejects.toMatchObject({ name: "AbortError" });
  });
});
