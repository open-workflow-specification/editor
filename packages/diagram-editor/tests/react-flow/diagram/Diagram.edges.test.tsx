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
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as RF from "@xyflow/react";
import { I18nProvider } from "@openworkflowspec/i18n";
import { Diagram } from "../../../src/react-flow/diagram/Diagram";
import * as autoLayoutModule from "../../../src/react-flow/diagram/autoLayout";
import type { ReactFlowGraph } from "../../../src/react-flow/diagram/diagramBuilder";
import { parseWorkflow } from "../../../src/core/workflowSdk";
import { en } from "../../../src/i18n/locales/en";
import { SidebarProvider } from "../../../src/components/ui/sidebar";
import { EditSessionProvider } from "../../../src/side-panel/EditSession";
import {
  DiagramEditorContext,
  type DiagramEditorContextType,
} from "../../../src/store/DiagramEditorContext";
import { createMockContextValue } from "../../test-utils/render-helpers";
import { WORKFLOW_WITH_METADATA_JSON } from "../../fixtures/workflows";

type Children = { children?: React.ReactNode };

// Render the canvas children (controls, minimap) without React Flow's layout machinery
vi.mock("@xyflow/react", async () => {
  const actual = await vi.importActual<typeof import("@xyflow/react")>("@xyflow/react");
  return {
    ...actual,
    ReactFlow: ({ children }: Children) => <div data-testid="react-flow-canvas">{children}</div>,
    MiniMap: () => <div data-testid="minimap" />,
    Controls: ({ children }: Children) => <div>{children}</div>,
    ControlButton: ({
      children,
      onClick,
      "aria-label": ariaLabel,
    }: Children & { onClick?: () => void; "aria-label"?: string }) => (
      <button type="button" onClick={onClick} aria-label={ariaLabel}>
        {children}
      </button>
    ),
    Panel: ({ children }: Children) => <div>{children}</div>,
    Background: () => null,
  };
});

function mockInstance() {
  return {
    fitView: vi.fn().mockResolvedValue(true),
    getViewport: vi.fn().mockReturnValue({ x: 0, y: 0, zoom: 1 }),
    setViewport: vi.fn(),
  };
}

const modelA = parseWorkflow(WORKFLOW_WITH_METADATA_JSON).model;
const modelB = parseWorkflow(WORKFLOW_WITH_METADATA_JSON).model;

function tree(value: DiagramEditorContextType) {
  return (
    <DiagramEditorContext.Provider value={value}>
      <I18nProvider locale="en" dictionaries={{ en }}>
        <SidebarProvider defaultOpen={false}>
          <EditSessionProvider>
            <Diagram />
          </EditSessionProvider>
        </SidebarProvider>
      </I18nProvider>
    </DiagramEditorContext.Provider>
  );
}

const EMPTY: ReactFlowGraph = { nodes: [], edges: [] };

describe("Diagram edge cases", () => {
  let instance: ReturnType<typeof mockInstance>;

  beforeEach(() => {
    instance = mockInstance();
    vi.spyOn(RF, "useReactFlow").mockReturnValue(instance as unknown as RF.ReactFlowInstance);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe("layout failures", () => {
    it("shows the layout error page with the error message", async () => {
      vi.spyOn(autoLayoutModule, "applyAutoLayout").mockRejectedValue(new Error("ELK exploded"));
      render(tree(createMockContextValue({ model: modelA })));

      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent(en["workflowError.autoLayout.title"]);
      expect(alert).toHaveTextContent(en["workflowError.autoLayout.message"]);
      expect(alert).toHaveTextContent("ELK exploded");
      expect(screen.queryByTestId("diagram-container")).not.toBeInTheDocument();
    });

    it("shows a non-Error rejection as text", async () => {
      vi.spyOn(autoLayoutModule, "applyAutoLayout").mockRejectedValue("plain failure");
      render(tree(createMockContextValue({ model: modelA })));

      expect(await screen.findByRole("alert")).toHaveTextContent("plain failure");
    });

    it("ignores an aborted layout", async () => {
      const spy = vi
        .spyOn(autoLayoutModule, "applyAutoLayout")
        .mockRejectedValue(new DOMException("aborted", "AbortError"));
      render(tree(createMockContextValue({ model: modelA })));

      await waitFor(() => expect(spy).toHaveBeenCalled());
      await act(async () => {});
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      // No layout completed, so the canvas stays hidden
      expect(screen.queryByTestId("react-flow-canvas")).not.toBeInTheDocument();
    });
  });

  describe("re-fit on content change", () => {
    it("re-fits the view on every layout in read-only mode", async () => {
      vi.spyOn(autoLayoutModule, "applyAutoLayout").mockResolvedValue(EMPTY);
      const { rerender } = render(
        tree(createMockContextValue({ isReadOnly: true, model: modelA })),
      );
      await waitFor(() => expect(instance.fitView).toHaveBeenCalledTimes(1));

      rerender(tree(createMockContextValue({ isReadOnly: true, model: modelB })));

      await waitFor(() => expect(instance.fitView).toHaveBeenCalledTimes(2));
    });

    it("fits the view only on the first layout in edit mode", async () => {
      const submitModel = vi.fn();
      vi.spyOn(autoLayoutModule, "applyAutoLayout").mockResolvedValue(EMPTY);
      const { rerender } = render(
        tree(createMockContextValue({ isReadOnly: false, model: modelA, submitModel })),
      );
      await waitFor(() => expect(submitModel).toHaveBeenCalledTimes(1));

      rerender(tree(createMockContextValue({ isReadOnly: false, model: modelB, submitModel })));

      await waitFor(() => expect(submitModel).toHaveBeenCalledTimes(2));
      expect(instance.fitView).toHaveBeenCalledTimes(1);
    });
  });

  it("restores a pending viewport without submitting when there is no model", async () => {
    const submitModel = vi.fn();
    const clearPendingViewportRestore = vi.fn();
    const restore = { x: 5, y: 6, zoom: 0.5 };
    vi.spyOn(autoLayoutModule, "applyAutoLayout").mockResolvedValue(EMPTY);
    render(
      tree(
        createMockContextValue({
          model: null,
          pendingViewportRestore: restore,
          clearPendingViewportRestore,
          submitModel,
        }),
      ),
    );

    await waitFor(() => expect(clearPendingViewportRestore).toHaveBeenCalled());
    expect(instance.setViewport).toHaveBeenCalledWith(restore);
    expect(submitModel).not.toHaveBeenCalled();
  });

  it("skips the post-layout work when unmounted before it runs", async () => {
    vi.useFakeTimers();
    const submitModel = vi.fn();
    vi.spyOn(autoLayoutModule, "applyAutoLayout").mockResolvedValue(EMPTY);
    const { unmount } = render(tree(createMockContextValue({ model: modelA, submitModel })));

    // Debounce elapses and the layout resolves; the post-layout timeout is now queued
    await act(async () => {
      vi.advanceTimersByTime(300);
    });
    unmount();
    vi.runAllTimers();

    expect(instance.fitView).not.toHaveBeenCalled();
    expect(submitModel).not.toHaveBeenCalled();
  });

  it("drops a layout result that arrives after the content changed", async () => {
    vi.useFakeTimers();
    const setNodes = vi.fn();
    const stale: ReactFlowGraph = {
      nodes: [{ id: "stale", position: { x: 0, y: 0 }, data: {} }],
      edges: [],
    };
    let resolveFirst: (graph: ReactFlowGraph) => void = () => {};
    vi.spyOn(autoLayoutModule, "applyAutoLayout")
      .mockImplementationOnce(() => new Promise((resolve) => (resolveFirst = resolve)))
      .mockResolvedValue(EMPTY);

    const { rerender } = render(tree(createMockContextValue({ model: modelA, setNodes })));
    await act(async () => {
      vi.advanceTimersByTime(300);
    });
    rerender(tree(createMockContextValue({ model: modelB, setNodes })));
    await act(async () => {
      resolveFirst(stale);
    });

    expect(setNodes).not.toHaveBeenCalledWith(stale.nodes);
  });

  it("stamps no selection when no node is selected", async () => {
    const setNodes = vi.fn();
    const nodes: ReactFlowGraph["nodes"] = [{ id: "n1", position: { x: 0, y: 0 }, data: {} }];
    vi.spyOn(autoLayoutModule, "applyAutoLayout").mockResolvedValue({ nodes, edges: [] });
    render(tree(createMockContextValue({ model: modelA, setNodes, selectedNodeId: null })));

    await waitFor(() => expect(setNodes).toHaveBeenCalledWith(nodes));
  });

  it("toggles the minimap from its control button", async () => {
    const user = userEvent.setup();
    vi.spyOn(autoLayoutModule, "applyAutoLayout").mockResolvedValue(EMPTY);
    render(tree(createMockContextValue({ model: modelA })));

    await user.click(await screen.findByRole("button", { name: en["aria.minimap.show"] }));
    expect(screen.getByTestId("minimap")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: en["aria.minimap.hide"] }));
    expect(screen.queryByTestId("minimap")).not.toBeInTheDocument();
  });
});
