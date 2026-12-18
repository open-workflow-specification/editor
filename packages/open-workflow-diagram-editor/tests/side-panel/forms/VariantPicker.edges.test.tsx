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
import * as React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FormProvider, useForm, type UseFormReturn } from "react-hook-form";
import { I18nProvider } from "@openworkflowspec/i18n";
import { en } from "../../../src/i18n/locales/en";
import { VariantPicker } from "../../../src/side-panel/forms/VariantPicker";
import {
  TaskFormContext,
  VariantSnapshotsContext,
} from "../../../src/side-panel/forms/taskFormContext";
import type { OneOfField, StringField } from "../../../src/core/schemaToFormFields";

vi.mock("../../../src/side-panel/forms/ui/combobox", async () => {
  const { createComboboxStub } = await import("../../test-utils/combobox-stub");
  return createComboboxStub();
});

function stringLeaf(path: string, label = path): StringField {
  return {
    kind: "string",
    path,
    label,
    required: false,
    multiline: false,
    isRuntimeExpression: false,
  };
}

/** A one-of whose first variant is selected (it matches any data). */
function oneOf(variants: { label: string; fields: StringField[] }[]): OneOfField {
  return {
    kind: "one-of",
    path: "choice",
    label: "Choice",
    required: false,
    variants: variants.map((variant, index) => ({
      ...variant,
      matchesData: () => index === 0,
      constWrites: {},
    })),
  };
}

const twoVariants = oneOf([
  { label: "Alpha", fields: [stringLeaf("choice.a"), stringLeaf("choice.shared")] },
  { label: "Beta", fields: [stringLeaf("choice.b")] },
]);

type FormRef = { current: UseFormReturn<Record<string, unknown>> | null };

function Harness({
  field,
  isReadOnly,
  formRef = { current: null },
  ...props
}: {
  field: OneOfField;
  isReadOnly: boolean;
  formRef?: FormRef;
  compact?: boolean;
  label?: string;
}) {
  const form = useForm<Record<string, unknown>>({ defaultValues: { choice: { a: "x" } } });
  const [snapshots] = React.useState(() => new Map());
  React.useLayoutEffect(() => {
    formRef.current = form;
  }, [form, formRef]);

  return (
    <I18nProvider locale="en" dictionaries={{ en }}>
      <TaskFormContext.Provider value={{ isReadOnly, siblingTaskNames: [], taskData: {} }}>
        <VariantSnapshotsContext.Provider value={snapshots}>
          <FormProvider {...form}>
            <div data-testid="host">
              <VariantPicker field={field} {...props} />
            </div>
          </FormProvider>
        </VariantSnapshotsContext.Provider>
      </TaskFormContext.Provider>
    </I18nProvider>
  );
}

const host = () => screen.getByTestId("host");

describe("VariantPicker read-only", () => {
  it("names the selected option as text, with no picker or sentinel input", () => {
    render(<Harness field={twoVariants} isReadOnly />);

    expect(host().querySelector(".dec-form-readonly-value")).toHaveTextContent("Alpha");
    expect(screen.queryByRole("button", { name: "Beta" })).not.toBeInTheDocument();
    expect(host().querySelector("input")).toBeNull();
    expect(screen.getByText("Choice")).toBeInTheDocument();
  });

  it("renders nothing when the option is one value under the same name", () => {
    const field = oneOf([
      { label: "Data", fields: [stringLeaf("choice", "data")] },
      { label: "Other", fields: [stringLeaf("choice.x"), stringLeaf("choice.y")] },
    ]);
    render(<Harness field={field} isReadOnly />);

    expect(host()).toBeEmptyDOMElement();
  });

  it("shows the label row when the single field has a different name", () => {
    const field = oneOf([{ label: "Data", fields: [stringLeaf("choice", "Payload")] }]);
    render(<Harness field={field} isReadOnly />);

    expect(host().querySelector(".dec-form-readonly-value")).toHaveTextContent("Data");
  });

  it("in compact mode, names the option without a label row", () => {
    render(<Harness field={twoVariants} isReadOnly compact />);

    const value = host().querySelector(".dec-form-readonly-variant");
    expect(value).toHaveTextContent("Alpha");
    expect(host().querySelector(".dec-form-field")).toBeNull();
  });

  it("in compact mode, leaves out an option that only echoes the label", () => {
    render(<Harness field={twoVariants} isReadOnly compact label="alpha" />);

    expect(host()).toBeEmptyDOMElement();
  });
});

describe("VariantPicker edit mode", () => {
  it("in compact mode, labels the picker as the option of its label", () => {
    render(<Harness field={twoVariants} isReadOnly={false} compact label="Body" />);

    expect(
      screen.getByRole("textbox", { name: `Body ${en["sidebar.field.variant"]}` }),
    ).toHaveValue("Alpha");
    expect(host().querySelector(".dec-form-field")).toBeNull();
  });

  it("does nothing when the selected option is picked again", async () => {
    const formRef: FormRef = { current: null };
    const user = userEvent.setup();
    render(<Harness field={twoVariants} isReadOnly={false} formRef={formRef} />);
    formRef.current!.setError("choice.a", { type: "schema", message: "bad" });

    await user.click(screen.getByRole("button", { name: "Alpha" }));

    expect(formRef.current!.getFieldState("choice.a").error?.message).toBe("bad");
    expect(formRef.current!.getValues("choice")).toEqual({ a: "x" });
  });

  it("ignores an empty pick", async () => {
    const field = oneOf([
      { label: "Alpha", fields: [stringLeaf("choice.a")] },
      { label: "", fields: [stringLeaf("choice.b")] },
    ]);
    const formRef: FormRef = { current: null };
    const user = userEvent.setup();
    render(<Harness field={field} isReadOnly={false} formRef={formRef} />);

    const [, emptyItem] = screen.getAllByRole("button");
    await user.click(emptyItem!);

    expect(screen.getByRole("textbox", { name: "Choice" })).toHaveValue("Alpha");
  });

  it("renders an empty picker for a one-of with no options", () => {
    render(<Harness field={oneOf([])} isReadOnly={false} />);

    expect(screen.getByRole("textbox", { name: "Choice" })).toHaveValue("");
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });
});
