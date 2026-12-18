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
 * FieldList on hand-written fields: which fields are shown and which wait as chips, adding a field
 * (restoring its committed value), and removing one (resetting what it held).
 */

import { describe, it, expect, vi } from "vitest";
import * as React from "react";
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type {
  EnumField,
  FormFieldDescriptor,
  MapField,
  ObjectField,
  OneOfField,
  StringField,
} from "../../../src/core/schemaToFormFields";
import { useEditSession } from "../../../src/side-panel/EditSession";
import { FieldList } from "../../../src/side-panel/forms/FieldList";
import {
  TaskFormContext,
  VariantSnapshotsContext,
  type VariantSnapshots,
} from "../../../src/side-panel/forms/taskFormContext";
import {
  DrillContext,
  InlineLevelsContext,
  type DrillContextValue,
} from "../../../src/side-panel/forms/drill/DrillContext";
import { MAP_ROWS_KEY, innerTextPath, sentinelPath } from "../../../src/side-panel/forms/sentinels";
import { renderWithProviders } from "../../test-utils/render-helpers";

vi.mock("../../../src/side-panel/forms/ui/combobox", async () => {
  const { createComboboxStub } = await import("../../test-utils/combobox-stub");
  return createComboboxStub();
});

const text = (path: string, label: string, extra: Partial<StringField> = {}): StringField => ({
  kind: "string",
  path,
  label,
  required: false,
  multiline: false,
  isRuntimeExpression: false,
  ...extra,
});

type Session = ReturnType<typeof useEditSession>;

type HarnessProps = {
  fields: FormFieldDescriptor[];
  task: Record<string, unknown>;
  isReadOnly: boolean;
  drill: DrillContextValue;
  revalidateIfAttempted: () => void;
  sessionRef: { current: Session | null };
  listProps: Omit<React.ComponentProps<typeof FieldList>, "fields">;
  inline: boolean;
};

/** Resets the draft to `task` (as the panel does) and renders the list in TaskForm's contexts. */
function Harness({
  fields,
  task,
  isReadOnly,
  drill,
  revalidateIfAttempted,
  sessionRef,
  listProps,
  inline,
}: HarnessProps) {
  const session = useEditSession();
  React.useLayoutEffect(() => {
    sessionRef.current = session;
  });
  const [snapshots] = React.useState<VariantSnapshots>(() => new Map());
  React.useLayoutEffect(() => {
    session.resetDraft(fields, task);
    // Reset once, like a node selection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (session.baselineTask === null) return null;
  return (
    <TaskFormContext.Provider
      value={{ isReadOnly, siblingTaskNames: [], taskData: task, fields, revalidateIfAttempted }}
    >
      <VariantSnapshotsContext.Provider value={snapshots}>
        <DrillContext.Provider value={drill}>
          <InlineLevelsContext.Provider value={inline}>
            <FieldList fields={fields} {...listProps} />
          </InlineLevelsContext.Provider>
        </DrillContext.Provider>
      </VariantSnapshotsContext.Provider>
    </TaskFormContext.Provider>
  );
}

async function setup(
  fields: FormFieldDescriptor[],
  task: Record<string, unknown> = {},
  {
    isReadOnly = false,
    inline = true,
    ...listProps
  }: { isReadOnly?: boolean; inline?: boolean } & HarnessProps["listProps"] = {},
) {
  const drill = { open: vi.fn(), announce: vi.fn(), levelPath: undefined };
  const revalidateIfAttempted = vi.fn();
  const sessionRef: { current: Session | null } = { current: null };
  renderWithProviders(
    <Harness
      fields={fields}
      task={task}
      isReadOnly={isReadOnly}
      drill={drill}
      revalidateIfAttempted={revalidateIfAttempted}
      sessionRef={sessionRef}
      listProps={listProps}
      inline={inline}
    />,
  );
  await act(async () => {});
  const form = () => sessionRef.current!.form;
  return { user: userEvent.setup(), drill, revalidateIfAttempted, form };
}

const chip = (label: string) => screen.queryByRole("button", { name: `Add ${label}` });
const removeButton = (label: string) => screen.queryByRole("button", { name: `Remove ${label}` });
const addGroup = () => screen.queryByRole("group");

const name = text("name", "Name", { required: true });
const timeout = text("timeout", "Timeout");
const method = text("method", "Method", { defaultValue: "GET" });

describe("FieldList — shown and offered fields", () => {
  it("shows required and set fields; offers unset optional ones as chips", async () => {
    await setup([name, timeout, method], { timeout: "PT1S" });

    expect(screen.getByDisplayValue("PT1S")).toBeInTheDocument();
    expect(screen.getByText("Name")).toBeInTheDocument();
    const group = addGroup()!;
    expect(group).toHaveAccessibleName("Fields you can add");
    expect(
      within(group)
        .getAllByRole("button")
        .map((b) => b.dataset.addField),
    ).toEqual(["method"]);
  });

  it("gives an optional field a remove button and a required one none", async () => {
    await setup([name, timeout], { timeout: "PT1S" });
    expect(removeButton("Timeout")).toBeInTheDocument();
    expect(removeButton("Name")).toBeNull();
  });

  it("shows a chip's schema default, read as its description", async () => {
    await setup([method]);
    expect(chip("Method")).toHaveTextContent("Method(GET)");
    expect(chip("Method")).toHaveAccessibleDescription("(GET)");
    expect(chip("Timeout")).toBeNull();
  });

  it("has no chip group when every field is shown", async () => {
    await setup([name]);
    expect(addGroup()).toBeNull();
  });

  it("says 'Add at least one' while only fixed fields are shown, if the owner needs one", async () => {
    await setup([name, timeout], {}, { atLeastOne: true });
    expect(addGroup()).toHaveAccessibleName("Add at least one");
  });

  it("goes back to 'Fields you can add' once an optional field is shown", async () => {
    await setup([timeout, method], { timeout: "PT1S" }, { atLeastOne: true });
    expect(addGroup()).toHaveAccessibleName("Fields you can add");
  });

  it("treats the owner's own field as fixed: shown, never offered or removable", async () => {
    await setup([timeout], {}, { ownerPath: "timeout" });
    expect(chip("Timeout")).toBeNull();
    expect(removeButton("Timeout")).toBeNull();
    expect(screen.getByText("Timeout")).toBeInTheDocument();
  });

  it("renders `before` ahead of each shown field only", async () => {
    await setup(
      [name, timeout],
      {},
      { before: (field) => <hr data-testid={`before-${field.path}`} /> },
    );
    expect(screen.getByTestId("before-name")).toBeInTheDocument();
    expect(screen.queryByTestId("before-timeout")).toBeNull();
  });

  it("shows an unset field that has an error", async () => {
    const { form } = await setup([timeout]);
    act(() => form().setError("timeout", { type: "schema", message: "Bad" }));
    expect(chip("Timeout")).toBeNull();
    expect(removeButton("Timeout")).toBeInTheDocument();
  });

  it("shows a field the draft gave a value, and hides a committed one the draft emptied", async () => {
    const { form } = await setup([timeout, method], { method: "POST" });
    act(() => {
      form().setValue("timeout", "PT5S", { shouldDirty: true });
      form().setValue("method", undefined, { shouldDirty: true });
    });
    expect(screen.getByDisplayValue("PT5S")).toBeInTheDocument();
    expect(chip("Method")).toBeInTheDocument();
  });

  it("neither shows nor offers a field its condition doesn't ask for", async () => {
    const after = text("cleanup.after", "After", {
      requiredWhen: { key: "mode", value: "eventually" },
    });
    const { form } = await setup([text("cleanup.mode", "Mode"), after], {
      cleanup: { mode: "never" },
    });
    expect(chip("After")).toBeNull();
    expect(screen.queryByText("After")).toBeNull();

    act(() =>
      form().setValue("cleanup.mode" as never, "eventually" as never, { shouldDirty: true }),
    );
    expect(chip("After")).toBeInTheDocument();
  });

  it("read-only renders every given field, with no chips or remove buttons", async () => {
    await setup(
      [name, timeout],
      { name: "a", timeout: "PT1S" },
      {
        isReadOnly: true,
        before: (field) => <span data-testid={`before-${field.path}`} />,
      },
    );
    expect(screen.getByText("PT1S")).toBeInTheDocument();
    expect(screen.getByTestId("before-timeout")).toBeInTheDocument();
    expect(addGroup()).toBeNull();
    expect(removeButton("Timeout")).toBeNull();
  });
});

describe("FieldList — adding a field", () => {
  it("shows the field, focuses its control and announces it", async () => {
    const { user, drill } = await setup([timeout]);
    await user.click(chip("Timeout")!);

    expect(chip("Timeout")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("textbox"));
    expect(drill.announce).toHaveBeenCalledWith("Added Timeout");
    expect(drill.open).not.toHaveBeenCalled();
  });

  const output: ObjectField = {
    kind: "object",
    path: "output",
    label: "Output",
    required: false,
    children: [text("output.as", "As")],
  };

  it("opens a field that renders as a drill row, asking to focus the first thing to fill", async () => {
    const { user, drill } = await setup([output], {}, { inline: false });
    await user.click(chip("Output")!);

    expect(drill.open).toHaveBeenCalledWith("output", "Output", { focus: "first" });
    expect(drill.announce).not.toHaveBeenCalled();
  });

  it("shows an object added where objects stand inline, without opening it", async () => {
    const { user, drill } = await setup([output]);
    await user.click(chip("Output")!);

    expect(drill.open).not.toHaveBeenCalled();
    expect(drill.announce).toHaveBeenCalledWith("Added Output");
    expect(screen.getByRole("heading", { name: /Output/ })).toBeInTheDocument();
  });

  it("adding back a removed field restores its committed value, leaving no change", async () => {
    const { user, form } = await setup([timeout], { timeout: "PT1S" });
    await user.click(removeButton("Timeout")!);
    expect(form().getValues("timeout")).toBeUndefined();

    await user.click(chip("Timeout")!);
    expect(form().getValues("timeout")).toBe("PT1S");
    expect(screen.getByDisplayValue("PT1S")).toBeInTheDocument();
  });

  it("adding back removed custom fields restores their committed entries", async () => {
    const custom: MapField = {
      kind: "map",
      path: "event.__custom__",
      label: "Custom fields",
      required: false,
      customFieldsOf: { objectPath: "event", fixedKeys: ["type"] },
    };
    const { user, form } = await setup([custom], { event: { type: "t", tenant: "acme" } });
    expect(removeButton("Custom fields")).toBeInTheDocument();

    await user.click(removeButton("Custom fields")!);
    expect(form().getValues("event")).toEqual({ type: "t", tenant: undefined });
    expect(chip("Custom fields")).toBeInTheDocument();

    await user.click(chip("Custom fields")!);
    expect(form().getValues("event")).toEqual({ type: "t", tenant: "acme" });
  });
});

describe("FieldList — custom fields with no object yet", () => {
  const custom: MapField = {
    kind: "map",
    path: "event.__custom__",
    label: "Custom fields",
    required: false,
    customFieldsOf: { objectPath: "event", fixedKeys: ["type"] },
  };

  it("adding them writes nothing, and removing them again offers the chip", async () => {
    const { user, form } = await setup([custom], {});
    await user.click(chip("Custom fields")!);
    expect(form().getValues("event")).toBeUndefined();
    expect(screen.getByRole("button", { name: "Add property" })).toBeInTheDocument();

    await user.click(removeButton("Custom fields")!);
    expect(chip("Custom fields")).toBeInTheDocument();
  });
});

describe("FieldList — removing a field", () => {
  it("clears the value, offers the chip again, focuses it, announces and revalidates", async () => {
    const { user, form, drill, revalidateIfAttempted } = await setup([timeout], {
      timeout: "PT1S",
    });
    await user.click(removeButton("Timeout")!);

    expect(form().getValues("timeout")).toBeUndefined();
    expect(document.activeElement).toBe(chip("Timeout"));
    expect(drill.announce).toHaveBeenCalledWith("Removed Timeout");
    expect(revalidateIfAttempted).toHaveBeenCalledOnce();
  });

  it("clears the removed field's errors", async () => {
    const { user, form } = await setup([timeout], { timeout: "bad" });
    act(() => form().setError("timeout", { type: "schema", message: "Bad" }));
    await user.click(removeButton("Timeout")!);

    expect(form().getFieldState("timeout").error).toBeUndefined();
    // No error left to keep it on screen.
    expect(chip("Timeout")).toBeInTheDocument();
  });

  it("resets nested one-of choices, value-map texts and map rows under the field", async () => {
    const backoff: OneOfField = {
      kind: "one-of",
      path: "retry.backoff",
      label: "Backoff",
      required: false,
      variants: [
        {
          label: "Constant",
          fields: [text("retry.backoff.constant", "Constant")],
          matchesData: () => true,
          constWrites: {},
        },
        {
          label: "Linear",
          fields: [text("retry.backoff.linear", "Linear")],
          matchesData: () => false,
          constWrites: {},
        },
      ],
    };
    const when: EnumField = {
      kind: "enum",
      path: "retry.when",
      label: "When",
      required: false,
      options: ["a", "b"],
      valueMap: { a: {}, b: {} },
    };
    const headers: MapField = {
      kind: "map",
      path: "retry.headers",
      label: "Headers",
      required: false,
    };
    const retry: ObjectField = {
      kind: "object",
      path: "retry",
      label: "Retry",
      required: false,
      children: [backoff, when, headers],
    };
    const { user, form } = await setup([retry], { retry: { backoff: { constant: "x" } } });
    const committedChoice = form().getValues(sentinelPath("retry.backoff"));
    act(() => {
      form().setValue(sentinelPath("retry.backoff"), "Linear", { shouldDirty: true });
      form().setValue(innerTextPath("retry.when"), "{ edited: 1 }", { shouldDirty: true });
      form().setValue(MAP_ROWS_KEY, {
        "retry.headers": [{ key: "", value: "" }],
        other: [{ key: "k", value: 1 }],
      });
    });

    await user.click(removeButton("Retry")!);

    expect(form().getValues(sentinelPath("retry.backoff"))).toBe(committedChoice);
    expect(form().getValues(innerTextPath("retry.when"))).toBeUndefined();
    expect(form().getValues(MAP_ROWS_KEY)).toEqual({ other: [{ key: "k", value: 1 }] });
    expect(form().getValues("retry")).toBeUndefined();
  });
});
