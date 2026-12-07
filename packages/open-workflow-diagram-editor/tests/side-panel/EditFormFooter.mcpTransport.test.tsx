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

/**
 * An MCP call's transport is `http` or `stdio`, chosen by which key `transport` holds. Emptying the
 * chosen transport's fields must keep that key, or the choice is lost on Apply.
 */

import { describe, it, expect, vi } from "vitest";
import { screen } from "@testing-library/react";
import { CALL_TYPES_WORKFLOW } from "../fixtures/workflows";
import { parseFixture } from "../test-utils";
import { panel, renderTaskPanel } from "../test-utils/panel-helpers";

vi.mock("../../src/side-panel/forms/ui/combobox", async () => {
  const { createComboboxStub } = await import("../test-utils/combobox-stub");
  return createComboboxStub();
});

const MCP_NODE = "/do/listTools";

describe("MCP transport", () => {
  it("clearing stdio's command keeps the stdio transport", async () => {
    const { user, committedTask } = await renderTaskPanel(
      parseFixture(CALL_TYPES_WORKFLOW),
      MCP_NODE,
    );
    await panel.drillInto(user, "Transport");
    // The row, not the picker's option of the same name.
    await user.click(
      document.querySelector<HTMLElement>('[data-drill-path="with.transport.stdio"]')!,
    );

    await user.clear(screen.getByRole("textbox", { name: /^Command/ }));
    await user.click(screen.getByRole("button", { name: /^Apply/ }));
    await user.click(screen.getByRole("button", { name: /^Apply/ }));

    expect(committedTask()).toMatchObject({ with: { transport: { stdio: {} } } });
  });
});
