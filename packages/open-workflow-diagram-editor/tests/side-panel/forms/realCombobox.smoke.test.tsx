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
 * Smoke suites for the controls built on the combobox, using the real Base UI component instead of
 * `createComboboxStub`. The popup portals into `.dec-root`, so it is in the document before render.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FormProvider, useForm, type UseFormReturn } from "react-hook-form";
import { I18nProvider } from "@openworkflowspec/i18n";
import { en } from "../../../src/i18n/locales/en";
import { VariantPicker } from "../../../src/side-panel/forms/VariantPicker";
import { ThenField } from "../../../src/side-panel/forms/customFields/ThenField";
import {
  TaskFormContext,
  VariantSnapshotsContext,
} from "../../../src/side-panel/forms/taskFormContext";
import { innerTextPath, sentinelPath } from "../../../src/side-panel/forms/sentinels";
import type {
  EnumField,
  OneOfField,
  StringField,
  ThenField as ThenFieldDescriptor,
} from "../../../src/core/schemaToFormFields";
import {
  EnumControlWrapper,
  backoffEnumField,
  plainEnumField,
} from "../../test-utils/enum-control-helpers";

type Form = UseFormReturn<Record<string, unknown>>;
type FormRef = { current: Form | null };

let root: HTMLDivElement;

beforeEach(() => {
  root = document.body.appendChild(document.createElement("div"));
  root.className = "dec-root";
});

afterEach(() => {
  root.remove();
});

function renderInRoot(ui: React.ReactElement) {
  return render(ui, { container: root });
}

async function pick(user: ReturnType<typeof userEvent.setup>, label: string, option: string) {
  await user.click(screen.getByRole("combobox", { name: label }));
  await user.click(await screen.findByRole("option", { name: option }));
  await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeInTheDocument());
}

// ---------------------------------------------------------------------------
// EnumControl
// ---------------------------------------------------------------------------

describe("EnumControl with the real combobox", () => {
  it("lists an empty option then the enum's options for an optional enum", async () => {
    const user = userEvent.setup();
    renderInRoot(<EnumControlWrapper field={plainEnumField} />);

    await user.click(screen.getByRole("combobox", { name: "Method" }));

    const options = within(await screen.findByRole("listbox")).getAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual(["—", "get", "post", "put", "delete"]);
  });

  it("omits the empty option for a required enum", async () => {
    const user = userEvent.setup();
    const required: EnumField = { ...plainEnumField, required: true };
    renderInRoot(<EnumControlWrapper field={required} />);

    await user.click(screen.getByRole("combobox", { name: "Method" }));

    const options = within(await screen.findByRole("listbox")).getAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual(["get", "post", "put", "delete"]);
  });

  it("stores the picked option and validates it", async () => {
    const user = userEvent.setup();
    const formRef: FormRef = { current: null };
    const validateField = vi.fn();
    renderInRoot(
      <EnumControlWrapper field={plainEnumField} formRef={formRef} validateField={validateField} />,
    );

    await pick(user, "Method", "post");

    expect(formRef.current!.getValues(plainEnumField.path)).toBe("post");
    expect(screen.getByRole("combobox", { name: "Method" })).toHaveValue("post");
    expect(validateField).toHaveBeenCalledWith(plainEnumField.path);
  });

  it("switches a value-map key and restores the earlier inner text on switching back", async () => {
    const user = userEvent.setup();
    const formRef: FormRef = { current: null };
    renderInRoot(
      <EnumControlWrapper
        field={backoffEnumField}
        defaultValue={{ exponential: { rate: 2 } }}
        formRef={formRef}
      />,
    );

    await pick(user, "Backoff", "linear");
    expect(formRef.current!.getValues(backoffEnumField.path)).toBe("linear");
    expect(screen.getByRole("textbox", { name: "linear" })).toHaveValue("");

    await pick(user, "Backoff", "exponential");
    expect(screen.getByRole("textbox", { name: "exponential" })).toHaveValue("rate: 2");
    expect(formRef.current!.getValues(innerTextPath(backoffEnumField.path))).toBe("rate: 2");
  });

  it("clears a value-map key with the empty option, hiding the inner text", async () => {
    const user = userEvent.setup();
    const formRef: FormRef = { current: null };
    renderInRoot(
      <EnumControlWrapper
        field={backoffEnumField}
        defaultValue={{ constant: {} }}
        formRef={formRef}
      />,
    );

    await pick(user, "Backoff", "—");

    expect(formRef.current!.getValues(backoffEnumField.path)).toBe("");
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// VariantPicker
// ---------------------------------------------------------------------------

function stringLeaf(path: string): StringField {
  return {
    kind: "string",
    path,
    label: path,
    required: false,
    multiline: false,
    isRuntimeExpression: false,
  };
}

const choiceField: OneOfField = {
  kind: "one-of",
  path: "choice",
  label: "Choice",
  required: false,
  variants: [
    {
      label: "A",
      fields: [stringLeaf("choice.onlyA")],
      matchesData: () => true,
      constWrites: {},
    },
    {
      label: "B",
      fields: [stringLeaf("choice.onlyB")],
      matchesData: () => false,
      constWrites: {},
    },
  ],
};

function PickerHarness({
  formRef,
  revalidateIfAttempted,
  isReadOnly = false,
}: {
  formRef: FormRef;
  revalidateIfAttempted?: () => void;
  isReadOnly?: boolean;
}) {
  const form = useForm<Record<string, unknown>>({
    defaultValues: { choice: { onlyA: "a" } },
  });
  const [snapshots] = React.useState(() => new Map());
  React.useLayoutEffect(() => {
    formRef.current = form;
  });
  return (
    <I18nProvider locale="en" dictionaries={{ en }}>
      <TaskFormContext.Provider
        value={{
          isReadOnly,
          siblingTaskNames: [],
          taskData: {},
          ...(revalidateIfAttempted ? { revalidateIfAttempted } : {}),
        }}
      >
        <VariantSnapshotsContext.Provider value={snapshots}>
          <FormProvider {...form}>
            <VariantPicker field={choiceField} />
          </FormProvider>
        </VariantSnapshotsContext.Provider>
      </TaskFormContext.Provider>
    </I18nProvider>
  );
}

describe("VariantPicker with the real combobox", () => {
  it("shows the matching variant and lists every variant", async () => {
    const user = userEvent.setup();
    renderInRoot(<PickerHarness formRef={{ current: null }} />);
    const input = screen.getByRole("combobox", { name: "Choice" });
    expect(input).toHaveValue("A");

    await user.click(input);

    const options = within(await screen.findByRole("listbox")).getAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual(["A", "B"]);
    expect(screen.getByRole("option", { name: "A" })).toHaveAttribute("aria-selected", "true");
  });

  it("switches variant: writes the sentinel, drops the old values, restores them on switching back", async () => {
    const user = userEvent.setup();
    const formRef: FormRef = { current: null };
    const revalidateIfAttempted = vi.fn();
    renderInRoot(<PickerHarness formRef={formRef} revalidateIfAttempted={revalidateIfAttempted} />);

    await pick(user, "Choice", "B");
    expect(screen.getByRole("combobox", { name: "Choice" })).toHaveValue("B");
    expect(formRef.current!.getValues(sentinelPath("choice"))).toBe("B");
    expect(formRef.current!.getValues("choice.onlyA")).toBeUndefined();
    expect(revalidateIfAttempted).toHaveBeenCalledTimes(1);

    await pick(user, "Choice", "A");
    expect(formRef.current!.getValues("choice.onlyA")).toBe("a");
  });

  it("does nothing when the selected variant is picked again", async () => {
    const user = userEvent.setup();
    const formRef: FormRef = { current: null };
    const revalidateIfAttempted = vi.fn();
    renderInRoot(<PickerHarness formRef={formRef} revalidateIfAttempted={revalidateIfAttempted} />);

    await pick(user, "Choice", "A");

    expect(revalidateIfAttempted).not.toHaveBeenCalled();
    expect(formRef.current!.getValues("choice.onlyA")).toBe("a");
  });

  it("renders text, not a combobox, when read-only", () => {
    renderInRoot(<PickerHarness formRef={{ current: null }} isReadOnly />);
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(screen.getByText("A")).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// ThenField
// ---------------------------------------------------------------------------

const thenDescriptor: ThenFieldDescriptor = {
  kind: "then",
  path: "then",
  label: "Then",
  required: false,
};

function ThenHarness({
  value,
  siblingTaskNames = [],
  validateField,
}: {
  value: string;
  siblingTaskNames?: string[];
  validateField?: (path: string) => void;
}) {
  // eslint-disable-next-line unicorn/no-thenable
  const form = useForm<Record<string, unknown>>({ defaultValues: { then: value } });
  return (
    <I18nProvider locale="en" dictionaries={{ en }}>
      <TaskFormContext.Provider
        value={{ isReadOnly: false, siblingTaskNames, taskData: {}, validateField }}
      >
        <FormProvider {...form}>
          <ThenField field={thenDescriptor} id="field-then" />
        </FormProvider>
      </TaskFormContext.Provider>
    </I18nProvider>
  );
}

describe("ThenField with the real combobox", () => {
  it("shows the value in a disabled combobox that does not open", async () => {
    const user = userEvent.setup();
    renderInRoot(<ThenHarness value="exit" siblingTaskNames={["next"]} />);
    const input = screen.getByRole("combobox", { name: "Then" });
    expect(input).toHaveValue("exit");
    expect(input).toBeDisabled();

    await user.click(input);
    await user.keyboard("{ArrowDown}");

    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("validates the field on blur", () => {
    const validateField = vi.fn();
    renderInRoot(<ThenHarness value="end" validateField={validateField} />);

    fireEvent.blur(screen.getByRole("combobox", { name: "Then" }));

    expect(validateField).toHaveBeenCalledWith("then");
  });

  it("shows a dash when empty", () => {
    renderInRoot(<ThenHarness value="" />);
    expect(screen.getByRole("combobox", { name: "Then" })).toHaveValue("—");
  });
});
