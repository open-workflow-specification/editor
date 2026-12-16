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
 * Switching a value-map enum's key through the real `handleValueChange`. The combobox is stubbed
 * (jsdom cannot open base-ui's popup), so these live apart from `EnumControl.test.tsx`, which
 * drives the real combobox.
 */

import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { UseFormReturn } from "react-hook-form";
import { innerTextPath } from "../../../../src/side-panel/forms/sentinels";
import { EnumControlWrapper, backoffEnumField } from "../../../test-utils/enum-control-helpers";

vi.mock("../../../../src/side-panel/forms/ui/combobox", async () => {
  const { createComboboxStub } = await import("../../../test-utils/combobox-stub");
  return createComboboxStub();
});

const TEXT_PATH: string = innerTextPath(backoffEnumField.path);

type FormRef = { current: UseFormReturn<Record<string, unknown>> | null };

function renderBackoff(defaultValue: unknown): FormRef {
  const formRef: FormRef = { current: null };
  render(
    <EnumControlWrapper field={backoffEnumField} defaultValue={defaultValue} formRef={formRef} />,
  );
  return formRef;
}

describe("EnumControl: switching the key of a value-map enum", () => {
  it("shows the text typed for each key, and restores it when switching back", async () => {
    const user = userEvent.setup();
    renderBackoff({ exponential: { rate: 2 } });

    await user.click(screen.getByRole("button", { name: "linear" }));
    expect(screen.getByRole("textbox", { name: "linear" })).toHaveValue("");

    await user.click(screen.getByRole("button", { name: "exponential" }));
    expect(screen.getByRole("textbox", { name: "exponential" })).toHaveValue("rate: 2");
  });

  // Writing the same text back would make RHF re-sync every dirty field.
  it("leaves the inner text untouched when the next key has the same text", async () => {
    const user = userEvent.setup();
    const formRef: FormRef = renderBackoff({ constant: {} });

    await user.click(screen.getByRole("button", { name: "linear" }));

    expect(screen.getByRole("textbox", { name: "linear" })).toHaveValue("");
    expect(formRef.current!.getValues(TEXT_PATH as never)).toBeUndefined();
  });

  it("stores the chosen key, and an empty string when cleared", async () => {
    const user = userEvent.setup();
    const formRef: FormRef = renderBackoff({ constant: {} });

    await user.click(screen.getByRole("button", { name: "linear" }));
    expect(formRef.current!.getValues(backoffEnumField.path as never)).toBe("linear");

    await user.click(screen.getByRole("button", { name: "—" }));
    expect(formRef.current!.getValues(backoffEnumField.path as never)).toBe("");
  });
});
