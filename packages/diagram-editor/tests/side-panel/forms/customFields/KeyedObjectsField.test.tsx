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
 * A keyed-objects field (listen's `correlate`) on its own: adding, renaming and removing keys,
 * holding keys it can't write, and keeping held rows across a remount.
 */

import { describe, it, expect, vi } from "vitest";
import * as React from "react";
import { act, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type {
  KeyedObjectsField as KeyedObjectsDescriptor,
  StringField,
} from "../../../../src/core/schemaToFormFields";
import { useEditSession } from "../../../../src/side-panel/EditSession";
import { useAddedFields, type AddedFields } from "../../../../src/side-panel/forms/addedFields";
import { KeyedObjectsField } from "../../../../src/side-panel/forms/customFields/KeyedObjectsField";
import {
  TaskFormContext,
  VariantSnapshotsContext,
  type VariantSnapshots,
} from "../../../../src/side-panel/forms/taskFormContext";
import { renderWithProviders } from "../../../test-utils/render-helpers";

const text = (path: string, label: string, required = false): StringField => ({
  kind: "string",
  path,
  label,
  required,
  multiline: false,
  isRuntimeExpression: false,
});

const CORRELATE: KeyedObjectsDescriptor = {
  kind: "keyed-objects",
  path: "correlate",
  label: "Correlate",
  required: false,
  description: "Correlation keys",
  itemFields: [text("from", "From", true), text("expect", "Expect")],
};

type Session = ReturnType<typeof useEditSession>;
type HarnessRef = { current: { session: Session; added: AddedFields } | null };

function Harness({
  task,
  isReadOnly,
  validateField,
  harnessRef,
  show,
}: {
  task: Record<string, unknown>;
  isReadOnly: boolean;
  validateField: (path: string) => void;
  harnessRef: HarnessRef;
  show: boolean;
}) {
  const session = useEditSession();
  const added = useAddedFields();
  React.useLayoutEffect(() => {
    harnessRef.current = { session, added };
  });
  const [snapshots] = React.useState<VariantSnapshots>(() => new Map());
  React.useLayoutEffect(() => {
    session.resetDraft([CORRELATE], task);
    // Reset once, like a node selection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (session.baselineTask === null) return null;
  return (
    <TaskFormContext.Provider
      value={{ isReadOnly, siblingTaskNames: [], taskData: task, validateField }}
    >
      <VariantSnapshotsContext.Provider value={snapshots}>
        {show && <KeyedObjectsField field={CORRELATE} />}
      </VariantSnapshotsContext.Provider>
    </TaskFormContext.Provider>
  );
}

async function setup(task: Record<string, unknown>, { isReadOnly = false } = {}) {
  const validateField = vi.fn();
  const harnessRef: HarnessRef = { current: null };
  const ui = (show: boolean) => (
    <Harness
      task={task}
      isReadOnly={isReadOnly}
      validateField={validateField}
      harnessRef={harnessRef}
      show={show}
    />
  );
  const view = renderWithProviders(ui(true));
  await act(async () => {});
  return {
    user: userEvent.setup(),
    validateField,
    form: () => harnessRef.current!.session.form,
    added: () => harnessRef.current!.added,
    /** Unmounts and mounts the field again, as leaving and re-entering its level does. */
    remount: () => {
      view.rerender(ui(false));
      view.rerender(ui(true));
    },
  };
}

const keyInputs = () =>
  screen
    .queryAllByRole("textbox", { name: "Key" })
    .map((input) => (input as HTMLInputElement).value);
const typeKey = (index: number, value: string) =>
  fireEvent.change(screen.getAllByRole("textbox", { name: "Key" })[index]!, { target: { value } });
const entries = () => [...document.querySelectorAll<HTMLElement>(".dec-form-keyed-entry")];

const TASK = { correlate: { orderId: { from: ".id" }, customer: { from: ".cust", expect: "c" } } };

describe("KeyedObjectsField — edit", () => {
  it("names the field in a heading and shows a row per key with its fields", async () => {
    await setup(TASK);
    expect(screen.getByRole("heading", { name: /Correlate/ })).toBeInTheDocument();
    expect(keyInputs()).toEqual(["orderId", "customer"]);
    const [first, second] = entries();
    expect(within(first!).getByRole("textbox", { name: /From/ })).toHaveValue(".id");
    expect(within(first!).getByRole("button", { name: "Add Expect" })).toBeInTheDocument();
    expect(within(second!).getByRole("textbox", { name: "Expect" })).toHaveValue("c");
  });

  it("skips keys it can't edit: removed ones and path syntax", async () => {
    await setup({ correlate: { ok: { from: "a" }, "a.b": { from: "b" }, gone: undefined } });
    expect(keyInputs()).toEqual(["ok"]);
  });

  it("adds a blank, held row with no fields until it has a key", async () => {
    const { user, form } = await setup(TASK);
    await user.click(screen.getByRole("button", { name: "Add key" }));

    expect(keyInputs()).toEqual(["orderId", "customer", ""]);
    expect(screen.getByRole("button", { name: "Remove Key" })).toBeInTheDocument();
    expect(within(entries()[2]!).queryByRole("textbox", { name: /From/ })).toBeNull();
    expect(Object.keys(form().getValues("correlate") as object)).toEqual(["orderId", "customer"]);
  });

  it("typing a key into a new row writes an empty entry under it", async () => {
    const { user, form } = await setup({});
    await user.click(screen.getByRole("button", { name: "Add key" }));
    typeKey(0, "orderId");

    expect(form().getValues("correlate.orderId")).toEqual({});
    expect(within(entries()[0]!).getByRole("textbox", { name: /From/ })).toBeInTheDocument();
  });

  it("renaming moves the value with its key, unchanged", async () => {
    const { form, added } = await setup(TASK);
    act(() => added().add("correlate.orderId.expect", "Expect"));
    typeKey(0, "order");

    expect(form().getValues("correlate.orderId")).toBeUndefined();
    expect(form().getValues("correlate.order")).toEqual({ from: ".id" });
    // The old key's added fields go with it.
    expect(added().added.has("correlate.orderId.expect")).toBe(false);
  });

  it("holds a key another row already has, writing nothing for it", async () => {
    const { form } = await setup(TASK);
    typeKey(1, "orderId");

    expect(form().getValues("correlate.customer")).toBeUndefined();
    expect(form().getValues("correlate.orderId")).toEqual({ from: ".id" });
    expect(keyInputs()).toEqual(["orderId", "orderId"]);
    // A held row shows no fields.
    expect(within(entries()[1]!).queryByRole("textbox", { name: "Expect" })).toBeNull();

    // A unique key writes the held value back.
    typeKey(1, "client");
    expect(form().getValues("correlate.client")).toEqual({ from: ".cust", expect: "c" });
  });

  it("holds a key with path syntax", async () => {
    const { form } = await setup(TASK);
    typeKey(0, "order.id");
    expect(form().getValues("correlate.orderId")).toBeUndefined();
    expect(form().getValues("correlate.order")).toBeUndefined();

    typeKey(0, "orderId");
    expect(form().getValues("correlate.orderId")).toEqual({ from: ".id" });
  });

  it("removing a key clears its value and revalidates the field", async () => {
    const { user, form, validateField } = await setup(TASK);
    await user.click(screen.getByRole("button", { name: "Remove orderId" }));

    expect(keyInputs()).toEqual(["customer"]);
    expect(form().getValues("correlate.orderId")).toBeUndefined();
    expect(validateField).toHaveBeenCalledWith("correlate");
  });

  it("removing a held row leaves the live values alone", async () => {
    const { user, form } = await setup(TASK);
    typeKey(1, "orderId");
    await user.click(screen.getAllByRole("button", { name: "Remove orderId" })[1]!);

    expect(keyInputs()).toEqual(["orderId"]);
    expect(form().getValues("correlate.orderId")).toEqual({ from: ".id" });
  });

  it("validates the field when a key loses focus", async () => {
    const { validateField } = await setup(TASK);
    fireEvent.blur(screen.getAllByRole("textbox", { name: "Key" })[0]!);
    expect(validateField).toHaveBeenCalledWith("correlate");
  });

  it("keeps a held row across a remount while the live keys still match", async () => {
    const { user, remount } = await setup(TASK);
    await user.click(screen.getByRole("button", { name: "Add key" }));
    remount();
    expect(keyInputs()).toEqual(["orderId", "customer", ""]);
  });

  it("rebuilds the rows from the value when the stored ones no longer match it", async () => {
    const { user, form, remount } = await setup(TASK);
    await user.click(screen.getByRole("button", { name: "Add key" }));
    act(() => form().setValue("correlate.extra" as never, { from: "x" } as never));
    remount();

    expect(keyInputs()).toEqual(["orderId", "customer", "extra"]);
  });
});

describe("KeyedObjectsField — read-only", () => {
  it("lists each committed key as text with its set fields", async () => {
    await setup(TASK, { isReadOnly: true });
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getByText("orderId")).toBeInTheDocument();
    expect(screen.getByText(".cust")).toBeInTheDocument();
    expect(screen.getByText("c")).toBeInTheDocument();
    // orderId has no `expect`: its label isn't shown for it.
    expect(screen.getAllByText("Expect")).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Add key" })).toBeNull();
  });

  it("lists nothing when the value isn't an object", async () => {
    await setup({ correlate: "x" }, { isReadOnly: true });
    expect(entries()).toEqual([]);
  });
});
