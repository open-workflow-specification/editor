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
 * EnumControl branches not covered elsewhere, driven through the real combobox (the popup portals
 * into `.dec-root`, so it is in the document before render).
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as React from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { UseFormReturn } from "react-hook-form";
import { innerTextPath } from "../../../../src/side-panel/forms/sentinels";
import { RemoveFieldContext, type RemoveField } from "../../../../src/side-panel/forms/removeField";
import type { EnumField } from "../../../../src/core/schemaToFormFields";
import {
  EnumControlWrapper,
  backoffEnumField,
  plainEnumField,
} from "../../../test-utils/enum-control-helpers";

type FormRef = { current: UseFormReturn<Record<string, unknown>> | null };

const BACKOFF = backoffEnumField.path;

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

describe("EnumControl: value-map enum initialised from the task data", () => {
  it("selects the task's key and shows its inner object when the form has no value", () => {
    renderInRoot(
      <EnumControlWrapper
        field={backoffEnumField}
        taskData={{ catch: { retry: { backoff: { linear: { step: 5 } } } } }}
      />,
    );

    expect(screen.getByRole("combobox", { name: "Backoff" })).toHaveValue("linear");
    expect(screen.getByRole("textbox", { name: "linear" })).toHaveValue("step: 5");
  });

  it("shows no key and no inner text when neither the form nor the task has a value", () => {
    renderInRoot(<EnumControlWrapper field={backoffEnumField} />);

    expect(screen.getByRole("combobox", { name: "Backoff" })).toHaveValue("—");
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });
});

describe("EnumControl: clearing an optional plain enum", () => {
  it("removes the field through its remove handler instead of storing a value", async () => {
    const user = userEvent.setup();
    const formRef: FormRef = { current: null };
    const validateField = vi.fn();
    const remove: RemoveField = { path: plainEnumField.path, label: "Method", remove: vi.fn() };
    renderInRoot(
      <RemoveFieldContext.Provider value={remove}>
        <EnumControlWrapper
          field={plainEnumField}
          defaultValue="get"
          formRef={formRef}
          validateField={validateField}
        />
      </RemoveFieldContext.Provider>,
    );

    await pick(user, "Method", "—");

    expect(remove.remove).toHaveBeenCalledTimes(1);
    expect(formRef.current!.getValues(plainEnumField.path)).toBe("get");
    expect(validateField).not.toHaveBeenCalled();
  });

  it("ignores a remove handler for another path and stores undefined", async () => {
    const user = userEvent.setup();
    const formRef: FormRef = { current: null };
    const remove: RemoveField = { path: "with.other", label: "Other", remove: vi.fn() };
    renderInRoot(
      <RemoveFieldContext.Provider value={remove}>
        <EnumControlWrapper field={plainEnumField} formRef={formRef} />
      </RemoveFieldContext.Provider>,
    );

    // No default: the helper seeds defaults under a flat dotted key, which RHF falls back to
    await pick(user, "Method", "post");
    await pick(user, "Method", "—");

    expect(remove.remove).not.toHaveBeenCalled();
    expect(formRef.current!.getValues(plainEnumField.path)).toBeUndefined();
    expect(screen.getByRole("combobox", { name: "Method" })).toHaveValue("—");
  });
});

describe("EnumControl: inner-text stash", () => {
  it("restores the text typed under an option when switching back to it", async () => {
    const user = userEvent.setup();
    const formRef: FormRef = { current: null };
    renderInRoot(
      <EnumControlWrapper
        field={backoffEnumField}
        defaultValue={{ linear: {} }}
        formRef={formRef}
      />,
    );

    await user.type(screen.getByRole("textbox", { name: "linear" }), "step: 9");
    await pick(user, "Backoff", "constant");
    expect(screen.getByRole("textbox", { name: "constant" })).toHaveValue("");

    await pick(user, "Backoff", "linear");
    expect(screen.getByRole("textbox", { name: "linear" })).toHaveValue("step: 9");
    expect(formRef.current!.getValues(innerTextPath(BACKOFF))).toBe("step: 9");
  });

  it("discards the stash and re-syncs the key on a form reset", async () => {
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
    act(() => {
      formRef.current!.reset({ catch: { retry: { backoff: { constant: {} } } } });
    });
    expect(screen.getByRole("combobox", { name: "Backoff" })).toHaveValue("constant");

    // The text stashed for "exponential" before the reset is gone
    await pick(user, "Backoff", "exponential");
    expect(screen.getByRole("textbox", { name: "exponential" })).toHaveValue("");
  });

  it("marks the key as a string when only the inner text changes", async () => {
    const user = userEvent.setup();
    const formRef: FormRef = { current: null };
    renderInRoot(
      <EnumControlWrapper
        field={backoffEnumField}
        defaultValue={{ exponential: {} }}
        formRef={formRef}
      />,
    );

    await user.type(screen.getByRole("textbox", { name: "exponential" }), "x");

    expect(formRef.current!.getValues(BACKOFF)).toBe("exponential");
  });
});

describe("EnumControl: placeholder", () => {
  it("shows the schema default with a marker", () => {
    const withDefault: EnumField = { ...plainEnumField, defaultValue: "get" };
    renderInRoot(<EnumControlWrapper field={withDefault} />);
    expect(screen.getByRole("combobox", { name: "Method" })).toHaveValue("get (default)");
  });

  it("asks to select an option when required", () => {
    const required: EnumField = { ...plainEnumField, required: true };
    renderInRoot(<EnumControlWrapper field={required} />);
    expect(screen.getByRole("combobox", { name: "Method" })).toHaveValue("Select an option…");
  });

  it("shows a dash when optional with no default", () => {
    renderInRoot(<EnumControlWrapper field={plainEnumField} />);
    expect(screen.getByRole("combobox", { name: "Method" })).toHaveValue("—");
  });

  it("prefers the default over the required prompt", () => {
    const both: EnumField = { ...plainEnumField, required: true, defaultValue: "put" };
    renderInRoot(<EnumControlWrapper field={both} />);
    expect(screen.getByRole("combobox", { name: "Method" })).toHaveValue("put (default)");
  });
});

describe("EnumControl: blur", () => {
  it("validates the field when the combobox loses focus", async () => {
    const user = userEvent.setup();
    const validateField = vi.fn();
    renderInRoot(<EnumControlWrapper field={plainEnumField} validateField={validateField} />);

    screen.getByRole("combobox", { name: "Method" }).focus();
    await user.tab();

    expect(validateField).toHaveBeenCalledWith(plainEnumField.path);
  });
});
