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

import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { FormProvider, useForm } from "react-hook-form";
import { I18nProvider } from "@openworkflowspec/i18n";
import { en } from "../../../../src/i18n/locales/en";
import { ThenField } from "../../../../src/side-panel/forms/customFields/ThenField";
import { TaskFormContext } from "../../../../src/side-panel/forms/taskFormContext";
import type { ThenField as ThenFieldDescriptor } from "../../../../src/core/schemaToFormFields";

vi.mock("../../../../src/side-panel/forms/ui/combobox", async () => {
  const { createComboboxStub } = await import("../../../test-utils/combobox-stub");
  return createComboboxStub();
});

const descriptor: ThenFieldDescriptor = {
  kind: "then",
  path: "then",
  label: "Then",
  required: false,
};

function Wrapper({
  siblingTaskNames,
  validateField,
}: {
  siblingTaskNames: string[];
  validateField?: (path: string) => void;
}) {
  // oxlint-disable-next-line unicorn/no-thenable
  const form = useForm<Record<string, unknown>>({ defaultValues: { then: "exit" } });
  return (
    <I18nProvider locale="en" dictionaries={{ en }}>
      <TaskFormContext.Provider
        value={{
          isReadOnly: false,
          siblingTaskNames,
          taskData: {},
          ...(validateField ? { validateField } : {}),
        }}
      >
        <FormProvider {...form}>
          <ThenField field={descriptor} id="field-then" />
        </FormProvider>
      </TaskFormContext.Provider>
    </I18nProvider>
  );
}

const optionNames = () => screen.getAllByRole("button").map((button) => button.textContent);

describe("ThenField options", () => {
  it("offers the empty option and the flow directives when there are no sibling tasks", () => {
    render(<Wrapper siblingTaskNames={[]} />);

    expect(optionNames()).toEqual(["—", "continue", "exit", "end"]);
    // The stub renders group labels as bare text
    expect(document.body).not.toHaveTextContent(en["sidebar.then.taskGroup"]);
  });

  it("adds a task group listing the sibling tasks after the directives", () => {
    render(<Wrapper siblingTaskNames={["fetch", "notify"]} />);

    expect(optionNames()).toEqual(["—", "continue", "exit", "end", "fetch", "notify"]);
    expect(document.body).toHaveTextContent(en["sidebar.then.flowDirectiveGroup"]);
    expect(document.body).toHaveTextContent(en["sidebar.then.taskGroup"]);
  });

  it("keeps every option disabled", () => {
    render(<Wrapper siblingTaskNames={["fetch"]} />);

    for (const button of screen.getAllByRole("button")) expect(button).toBeDisabled();
  });
});

describe("ThenField blur", () => {
  it("validates the field on blur", () => {
    const validateField = vi.fn();
    render(<Wrapper siblingTaskNames={[]} validateField={validateField} />);

    fireEvent.blur(screen.getByLabelText("Then"));

    expect(validateField).toHaveBeenCalledWith("then");
  });

  it("does not throw on blur without a validator", () => {
    render(<Wrapper siblingTaskNames={[]} />);

    expect(() => fireEvent.blur(screen.getByLabelText("Then"))).not.toThrow();
  });
});
