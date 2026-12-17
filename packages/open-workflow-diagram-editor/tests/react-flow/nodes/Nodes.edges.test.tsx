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

import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import * as RF from "@xyflow/react";
import { GraphNodeType } from "@openworkflowspec/sdk";
import { ReactFlowNodeTypes } from "../../../src/react-flow/nodes/Nodes";
import {
  CALL_CONTAINER_NODE_TYPE,
  CATCH_CONTAINER_NODE_TYPE,
  LISTEN_CONTAINER_NODE_TYPE,
} from "../../../src/core";
import { DEFAULT_NODE_SIZE } from "../../../src/react-flow/diagram/autoLayout";
import { renderWithProviders } from "../../test-utils/render-helpers";

function testNode(
  id: string,
  type: string,
  data: Record<string, unknown>,
  selected = false,
): RF.Node {
  return {
    id,
    type,
    selected,
    position: { x: 0, y: 0 },
    height: DEFAULT_NODE_SIZE.height,
    width: DEFAULT_NODE_SIZE.width,
    data,
  };
}

const renderNodes = (nodes: RF.Node[]) =>
  renderWithProviders(
    <div>
      <RF.ReactFlow nodeTypes={ReactFlowNodeTypes} nodes={nodes} edges={[]} />
    </div>,
  );

describe("container nodes", () => {
  it.each([
    {
      type: CALL_CONTAINER_NODE_TYPE,
      task: { call: "asyncapi", with: {} },
      typeLabel: "CALL",
      badge: "asyncapi",
    },
    {
      type: LISTEN_CONTAINER_NODE_TYPE,
      task: { listen: { to: { one: {} } } },
      typeLabel: "LISTEN",
      badge: "one",
    },
  ])("renders a $type node framed, with its sub-type badge", ({ type, task, typeLabel, badge }) => {
    renderNodes([testNode("c1", type, { label: "Container", task })]);

    const node = screen.getByTestId(`${type}-node-c1`);
    expect(node).toHaveClass("dec-container-node");
    expect(node).toHaveTextContent("Container");
    expect(node).toHaveTextContent(typeLabel);
    expect(screen.getByTestId(`${type}-node-c1-badge`)).toHaveTextContent(badge);
  });

  it.each([CALL_CONTAINER_NODE_TYPE, LISTEN_CONTAINER_NODE_TYPE, CATCH_CONTAINER_NODE_TYPE])(
    "renders a %s node without a badge when it has no task",
    (type) => {
      renderNodes([testNode("c1", type, { label: "Container" })]);

      expect(screen.getByTestId(`${type}-node-c1`)).toHaveClass("dec-container-node");
      expect(screen.queryByTestId(`${type}-node-c1-badge`)).not.toBeInTheDocument();
      expect(screen.queryByTestId(`${type}-node-c1-badge-custom`)).not.toBeInTheDocument();
    },
  );

  it("renders the catch container with the catch label", () => {
    renderNodes([testNode("c1", CATCH_CONTAINER_NODE_TYPE, { label: "onError" })]);

    expect(screen.getByTestId(`${CATCH_CONTAINER_NODE_TYPE}-node-c1`)).toHaveTextContent("CATCH");
  });

  it("marks a selected, erroring container node", () => {
    renderNodes([
      testNode("c1", CATCH_CONTAINER_NODE_TYPE, { label: "onError", hasError: true }, true),
    ]);

    const node = screen.getByTestId(`${CATCH_CONTAINER_NODE_TYPE}-node-c1`);
    expect(node).toHaveClass("selected", "has-error");
    expect(screen.getByTestId(`${CATCH_CONTAINER_NODE_TYPE}-node-c1-error`)).toBeInTheDocument();
  });
});

describe("leaf nodes", () => {
  it("marks a selected leaf node", () => {
    renderNodes([testNode("s1", GraphNodeType.Set, { label: "Set" }, true)]);

    expect(screen.getByTestId("set-node-s1")).toHaveClass("selected");
  });

  it("badges a run node with its run sub-type", () => {
    renderNodes([
      testNode("r1", GraphNodeType.Run, {
        label: "Run",
        task: { run: { shell: { command: "ls" } } },
      }),
    ]);

    expect(screen.getByTestId("run-node-r1-badge")).toHaveTextContent("shell");
  });
});

describe("start and end nodes", () => {
  it.each([GraphNodeType.Start, GraphNodeType.End])(
    "stops clicks and key presses on the %s node from reaching the canvas",
    (type) => {
      const onOuterClick = vi.fn();
      const onOuterKeyUp = vi.fn();
      renderWithProviders(
        // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
        <div onClick={onOuterClick} onKeyUp={onOuterKeyUp}>
          <RF.ReactFlow
            nodeTypes={ReactFlowNodeTypes}
            nodes={[testNode("t", type, { label: "" })]}
            edges={[]}
          />
        </div>,
      );

      const node = screen.getByTestId(`${type}-node-t`);
      fireEvent.click(node);
      fireEvent.keyUp(node, { key: "Enter" });

      expect(onOuterClick).not.toHaveBeenCalled();
      expect(onOuterKeyUp).not.toHaveBeenCalled();
    },
  );
});
