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

import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { UseFormReturn } from "react-hook-form";
import { innerTextPath } from "../../../../src/side-panel/forms/sentinels";
import {
  EnumControlWrapper,
  backoffEnumField,
  plainEnumField,
} from "../../../test-utils/enum-control-helpers";

// ---------------------------------------------------------------------------
// EnumControl rendering
// ---------------------------------------------------------------------------

describe("EnumControl — plain enum", () => {
  it("renders a combobox showing the default value when empty and not required", () => {
    render(<EnumControlWrapper field={plainEnumField} />);
    expect(screen.getByRole("combobox")).toHaveValue("—");
  });

  it("renders a combobox showing the current string value", () => {
    render(<EnumControlWrapper field={plainEnumField} defaultValue="get" />);
    expect(screen.getByRole("combobox")).toHaveValue("get");
  });
});

describe("EnumControl — valueMap enum with inner object textarea", () => {
  it("renders the combobox and inner textarea when an initial valueMap discriminator is present", () => {
    render(
      <EnumControlWrapper field={backoffEnumField} defaultValue={{ exponential: { rate: 2.0 } }} />,
    );

    expect(screen.getByRole("combobox")).toHaveValue("exponential");
    const textarea = screen.getByRole("textbox", { name: "exponential" });
    expect(textarea).toBeInTheDocument();
    expect(textarea).toHaveValue("rate: 2");
  });

  // In the form values, not in the row: a drill unmounts the row and Apply reads the text.
  it("keeps the inner text in the form values", async () => {
    const user = userEvent.setup();
    const formRef: { current: UseFormReturn<Record<string, unknown>> | null } = { current: null };
    render(
      <EnumControlWrapper
        field={backoffEnumField}
        defaultValue={{ exponential: {} }}
        formRef={formRef}
      />,
    );

    const textarea = screen.getByRole("textbox", { name: "exponential" });
    await user.type(textarea, "multiplier: 3");

    expect(formRef.current!.getValues(innerTextPath("catch.retry.backoff"))).toBe("multiplier: 3");
  });

  it("renders a single error message beneath the textarea when an error is present", () => {
    render(
      <EnumControlWrapper
        field={backoffEnumField}
        defaultValue={{ exponential: {} }}
        errorMessage="Must be a valid YAML/JSON object"
      />,
    );

    const textarea = screen.getByRole("textbox", { name: "exponential" });
    const alerts = screen.getAllByRole("alert");
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toHaveTextContent("Must be a valid YAML/JSON object");
    expect(textarea).toHaveAttribute("aria-invalid", "true");
  });

  it("calls validateField on textarea blur", () => {
    const validateField = vi.fn();
    render(
      <EnumControlWrapper
        field={backoffEnumField}
        defaultValue={{ exponential: {} }}
        validateField={validateField}
      />,
    );

    const textarea = screen.getByRole("textbox", { name: "exponential" });
    fireEvent.blur(textarea);

    expect(validateField).toHaveBeenCalledWith("catch.retry.backoff");
  });

  it("renders error message beneath combobox when inner textarea is not visible", () => {
    render(
      <EnumControlWrapper field={plainEnumField} defaultValue="get" errorMessage="Field error" />,
    );

    const alerts = screen.getAllByRole("alert");
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toHaveTextContent("Field error");
  });
});
