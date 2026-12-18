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

import { renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { useEditSession } from "../../src/side-panel/EditSession";
import { TaskForm } from "../../src/side-panel/forms/TaskForm";
import { renderWithProviders } from "../test-utils/render-helpers";
import {
  EDITABLE_TASK_NODE_ID as NODE_ID,
  dirtyTaskDraft,
  editableTaskNode,
  methodField,
} from "../test-utils";

const { model, node } = editableTaskNode();

function DiscardButton() {
  const { confirmDiscard, isNavigationBlocked } = useEditSession();
  return (
    <>
      <button type="button" onClick={confirmDiscard}>
        Discard
      </button>
      <span data-testid="blocked">{String(isNavigationBlocked)}</span>
    </>
  );
}

describe("EditSession edge cases", () => {
  it("throws when used outside an EditSessionProvider", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() => renderHook(() => useEditSession())).toThrow(
      "useEditSession must be used within an EditSessionProvider",
    );
    vi.restoreAllMocks();
  });

  it("keeps a dirty draft when discard is confirmed with no navigation blocked", async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <>
        <TaskForm
          nodeType={node.type!}
          task={node.data.task!}
          nodeId={NODE_ID}
          taskReference={node.data.taskReference}
        />
        <DiscardButton />
      </>,
      { isReadOnly: false, model },
    );
    await dirtyTaskDraft(user);

    await user.click(screen.getByRole("button", { name: "Discard" }));

    expect(methodField()).toHaveValue("delete");
    expect(screen.getByTestId("blocked")).toHaveTextContent("false");
  });
});
