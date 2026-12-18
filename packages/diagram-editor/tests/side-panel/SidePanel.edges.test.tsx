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

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type * as RF from "@xyflow/react";
import { ReactFlowProvider } from "@xyflow/react";
import { I18nProvider } from "@openworkflowspec/i18n";
import { SidePanel } from "../../src/side-panel/SidePanel";
import { SidebarProvider } from "../../src/components/ui/sidebar";
import { EditSessionProvider } from "../../src/side-panel/EditSession";
import {
  DiagramEditorContext,
  type DiagramEditorContextType,
} from "../../src/store/DiagramEditorContext";
import { parseWorkflow } from "../../src/core/workflowSdk";
import { en } from "../../src/i18n/locales/en";
import { createMockContextValue } from "../test-utils/render-helpers";
import { WORKFLOW_WITH_METADATA_JSON } from "../fixtures/workflows";

const { model } = parseWorkflow(WORKFLOW_WITH_METADATA_JSON);

const setNode: RF.Node = {
  id: "n1",
  type: "set",
  position: { x: 0, y: 0 },
  data: { label: "Assign" },
};

/** The panel starts collapsed so opening it is observable. */
function tree(overrides: Partial<DiagramEditorContextType>) {
  return (
    <ReactFlowProvider>
      <DiagramEditorContext.Provider value={createMockContextValue({ model, ...overrides })}>
        <I18nProvider locale="en" dictionaries={{ en }}>
          <SidebarProvider defaultOpen={false}>
            <EditSessionProvider>
              <SidePanel />
            </EditSessionProvider>
          </SidebarProvider>
        </I18nProvider>
      </DiagramEditorContext.Provider>
    </ReactFlowProvider>
  );
}

const panelState = () => screen.getByRole("complementary").getAttribute("data-state");

describe("SidePanel opening on selection", () => {
  it("opens the collapsed panel when a node gets selected", () => {
    const { rerender } = render(tree({ nodes: [setNode], selectedNodeId: null }));
    expect(panelState()).toBe("collapsed");

    rerender(tree({ nodes: [setNode], selectedNodeId: "n1" }));

    expect(panelState()).toBe("expanded");
  });

  it("does not open on first render with a node already selected", () => {
    render(tree({ nodes: [setNode], selectedNodeId: "n1" }));

    expect(panelState()).toBe("collapsed");
  });

  it("stays collapsed when the selection is cleared", () => {
    const { rerender } = render(tree({ nodes: [setNode], selectedNodeId: "n1" }));

    rerender(tree({ nodes: [setNode], selectedNodeId: null }));

    expect(panelState()).toBe("collapsed");
  });

  it("re-renders with the same selection without reopening a panel the user closed", () => {
    const { rerender } = render(tree({ nodes: [setNode], selectedNodeId: "n1" }));

    rerender(tree({ nodes: [{ ...setNode, data: { label: "Renamed" } }], selectedNodeId: "n1" }));

    expect(panelState()).toBe("collapsed");
    expect(screen.getAllByText("Renamed").length).toBeGreaterThan(0);
  });
});

describe("SidePanel header for an unknown node type", () => {
  it("falls back to the generic node subtitle and no type colour", () => {
    render(
      tree({
        nodes: [{ id: "x", type: "mystery", position: { x: 0, y: 0 }, data: { label: "Odd" } }],
        selectedNodeId: "x",
      }),
    );

    const header = screen.getByRole("complementary").querySelector(".dec-sidebar-header-title");
    expect(header?.querySelector(".dec-sidebar-header-subtitle")).toHaveTextContent(
      en["sidebar.node"],
    );
    expect(header?.querySelector(".dec-sidebar-header-icon-wrap")).not.toHaveClass("colored");
  });
});
