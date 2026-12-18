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
 * The ✕ a list item provides: only the field at the item's own path takes it.
 */

import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nProvider } from "@openworkflowspec/i18n";
import { en } from "../../../src/i18n/locales/en";
import {
  RemoveFieldButton,
  RemoveFieldContext,
  type RemoveField,
} from "../../../src/side-panel/forms/removeField";

function renderButton(remove: RemoveField | null, path: string | undefined) {
  return render(
    <I18nProvider locale="en" dictionaries={{ en }}>
      <RemoveFieldContext.Provider value={remove}>
        <RemoveFieldButton path={path} />
      </RemoveFieldContext.Provider>
    </I18nProvider>,
  );
}

describe("RemoveFieldButton", () => {
  it("renders for the item's own path, named after its label, and calls remove", async () => {
    const remove = vi.fn();
    renderButton({ path: "timeout", label: "Timeout", remove }, "timeout");

    const button = screen.getByRole("button", { name: "Remove Timeout" });
    expect(button).toHaveAttribute("title", "Remove Timeout");
    expect(button).toHaveAttribute("type", "button");
    await userEvent.setup().click(button);
    expect(remove).toHaveBeenCalledOnce();
  });

  it("renders nothing for a field nested under another item's path", () => {
    renderButton({ path: "timeout", label: "Timeout", remove: vi.fn() }, "timeout.after");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("renders nothing without a path", () => {
    renderButton({ path: "timeout", label: "Timeout", remove: vi.fn() }, undefined);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("renders nothing for a fixed field (no remove action provided)", () => {
    renderButton(null, "timeout");
    expect(screen.queryByRole("button")).toBeNull();
  });
});
