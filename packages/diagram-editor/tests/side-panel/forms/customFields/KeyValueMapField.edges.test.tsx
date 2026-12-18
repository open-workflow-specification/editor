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
 * KeyValueMapField's remaining logic: how values read in read-only, a variant-emptied map, and a
 * "Custom fields" row typed under a fixed key moving into that key's own field (choosing the
 * option its value fits).
 */

import { describe, it, expect, vi } from "vitest";
import * as React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { FormProvider, useForm, type UseFormReturn } from "react-hook-form";
import { I18nProvider } from "@openworkflowspec/i18n";
import { en } from "../../../../src/i18n/locales/en";
import {
  KeyValueMapField,
  MapRow,
} from "../../../../src/side-panel/forms/customFields/KeyValueMapField";
import {
  TaskFormContext,
  VariantSnapshotsContext,
  type VariantSnapshots,
} from "../../../../src/side-panel/forms/taskFormContext";
import { AddedFieldsContext, type AddedFields } from "../../../../src/side-panel/forms/addedFields";
import { MAP_ROWS_KEY, sentinelPath } from "../../../../src/side-panel/forms/sentinels";
import type {
  FormFieldDescriptor,
  MapField,
  OneOfField,
  OneOfVariant,
} from "../../../../src/core/schemaToFormFields";

type Form = UseFormReturn<Record<string, unknown>>;

const plainMap: MapField = { kind: "map", path: "output.as", label: "As", required: false };

const customMap: MapField = {
  kind: "map",
  path: "event.__custom__",
  label: "Custom fields",
  required: false,
  customFieldsOf: { objectPath: "event", fixedKeys: ["type", "data", "kind", "loose"] },
};

type HarnessProps = {
  field: MapField;
  defaultValues: Record<string, unknown>;
  taskData: Record<string, unknown>;
  isReadOnly: boolean;
  showLabel: boolean;
  fields: readonly FormFieldDescriptor[] | undefined;
  validateField: (path: string) => void;
  added: AddedFields | null;
  snapshots: VariantSnapshots;
  formRef: { current: Form | null };
};

function Harness({
  field,
  defaultValues,
  taskData,
  isReadOnly,
  showLabel,
  fields,
  validateField,
  added,
  snapshots,
  formRef,
}: HarnessProps) {
  const form = useForm<Record<string, unknown>>({ defaultValues });
  React.useLayoutEffect(() => {
    formRef.current = form;
  });
  return (
    <I18nProvider locale="en" dictionaries={{ en }}>
      <TaskFormContext.Provider
        value={{
          isReadOnly,
          siblingTaskNames: [],
          taskData,
          validateField,
          ...(fields !== undefined ? { fields } : {}),
        }}
      >
        <VariantSnapshotsContext.Provider value={snapshots}>
          <AddedFieldsContext.Provider value={added}>
            <FormProvider {...form}>
              <KeyValueMapField field={field} showLabel={showLabel} />
            </FormProvider>
          </AddedFieldsContext.Provider>
        </VariantSnapshotsContext.Provider>
      </TaskFormContext.Provider>
    </I18nProvider>
  );
}

function setup({
  field = plainMap,
  defaultValues = {},
  taskData = {},
  isReadOnly = false,
  showLabel = true,
  fields,
  added = null,
}: Partial<Omit<HarnessProps, "validateField" | "snapshots" | "formRef">> = {}) {
  const validateField = vi.fn();
  const snapshots: VariantSnapshots = new Map();
  const formRef: { current: Form | null } = { current: null };
  const view = render(
    <Harness
      field={field}
      defaultValues={defaultValues}
      taskData={taskData}
      isReadOnly={isReadOnly}
      showLabel={showLabel}
      fields={fields}
      validateField={validateField}
      added={added}
      snapshots={snapshots}
      formRef={formRef}
    />,
  );
  return { ...view, validateField, snapshots, form: () => formRef.current! };
}

const keyInputs = () => screen.getAllByLabelText("Entry key");
const valueInputs = () => screen.getAllByLabelText("Entry value");

/** Adds a row and types `key` and `value` into it, as the user would. */
function typeRow(key: string, value: string) {
  fireEvent.click(screen.getByRole("button", { name: "Add property" }));
  const index = keyInputs().length - 1;
  fireEvent.change(keyInputs()[index]!, { target: { value: key } });
  fireEvent.change(valueInputs()[index]!, { target: { value } });
  return index;
}

/** Moves focus out of row `index` altogether (not from its key to its value). */
const leaveRow = (index: number) => fireEvent.focusOut(valueInputs()[index]!);

const variant = (
  label: string,
  fields: FormFieldDescriptor[],
  matchesData: (data: unknown) => boolean,
): OneOfVariant => ({ label, fields, matchesData, constWrites: {} });

describe("KeyValueMapField — read-only values", () => {
  it("shows objects as JSON, null as 'null' and scalars as text", () => {
    setup({
      isReadOnly: true,
      taskData: { output: { as: { obj: { a: [1] }, nothing: null, n: 5, flag: false } } },
    });
    expect(screen.getByText('{"a":[1]}')).toBeInTheDocument();
    expect(screen.getByText("null")).toBeInTheDocument();
    expect(screen.getByText("5")).toBeInTheDocument();
    expect(screen.getByText("false")).toBeInTheDocument();
    expect(screen.getByText("4 entries")).toBeInTheDocument();
  });

  it("falls back to plain text for a value with no JSON form", () => {
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    setup({ isReadOnly: true, taskData: { output: { as: { loop: circular } } } });
    expect(screen.getByText("[object Object]")).toBeInTheDocument();
  });

  it("renders nothing with no entries", () => {
    const { container } = setup({ isReadOnly: true, taskData: { output: { as: {} } } });
    expect(container).toBeEmptyDOMElement();
  });

  it("drops its label where something else names it", () => {
    setup({ isReadOnly: true, showLabel: false, taskData: { output: { as: { a: 1 } } } });
    expect(screen.queryByText("As")).toBeNull();
    expect(screen.getByText("1 entry")).toBeInTheDocument();
  });

  it("lists a 'Custom fields' map's extra keys only", () => {
    setup({
      field: customMap,
      isReadOnly: true,
      taskData: { event: { type: "t", tenant: "acme" } },
    });
    expect(screen.getByText("tenant")).toBeInTheDocument();
    expect(screen.queryByText("type")).toBeNull();
  });
});

describe("KeyValueMapField — initial rows", () => {
  it("has no rows when a variant switch emptied the map's path, whatever the task held", () => {
    setup({ defaultValues: { output: { as: "" } }, taskData: { output: { as: { a: 1 } } } });
    expect(screen.queryByLabelText("Entry key")).toBeNull();
  });

  it("reads the committed task when the form holds nothing at the path", () => {
    setup({ taskData: { output: { as: { a: 1 } } } });
    expect(keyInputs()[0]).toHaveValue("a");
  });

  it("hides its header when it has no label and no entries", () => {
    const { container } = setup({ showLabel: false });
    expect(container.querySelector(".dec-map-header")).toBeNull();
  });
});

describe("KeyValueMapField — stored rows", () => {
  it("keeps a stored blank row while the map holds no object", () => {
    setup({ defaultValues: { [MAP_ROWS_KEY]: { "output.as": [{ key: "", value: "" }] } } });
    expect(keyInputs().map((input) => (input as HTMLInputElement).value)).toEqual([""]);
  });

  it("rebuilds the rows from the value when the stored ones no longer describe it", () => {
    setup({
      defaultValues: {
        output: { as: { b: 2 } },
        [MAP_ROWS_KEY]: { "output.as": [{ key: "a", value: 1 }] },
      },
    });
    expect(keyInputs().map((input) => (input as HTMLInputElement).value)).toEqual(["b"]);
  });
});

describe("KeyValueMapField — quoted text", () => {
  it("keeps quoted text as typed when YAML reads it as something other than a string", () => {
    const { form } = setup({ defaultValues: { output: { as: { k: "x" } } } });
    fireEvent.change(valueInputs()[0]!, { target: { value: "'a': 1" } });
    expect(form().getValues("output.as.k")).toBe("'a': 1");
  });
});

describe("MapRow", () => {
  it("shows an undefined value as empty and appends its extra value class", () => {
    render(
      <I18nProvider locale="en" dictionaries={{ en }}>
        <MapRow
          row={{ id: "1", key: "k", value: undefined }}
          valueClassName="dec-expr"
          onUpdate={vi.fn()}
          onDelete={vi.fn()}
        />
      </I18nProvider>,
    );
    expect(screen.getByLabelText("Entry value")).toHaveValue("");
    expect(screen.getByLabelText("Entry value")).toHaveClass("dec-map-value-input", "dec-expr");
  });
});

describe("KeyValueMapField — custom fields", () => {
  it("adding a row keeps the custom fields shown, recorded once", () => {
    const add = vi.fn();
    const added: AddedFields = { added: new Map(), add, drop: vi.fn(), shift: vi.fn() };
    setup({ field: customMap, added, defaultValues: { event: { type: "t" } } });
    fireEvent.click(screen.getByRole("button", { name: "Add property" }));

    expect(add).toHaveBeenCalledWith("event.__custom__", "Custom fields");
  });

  it("does not record custom fields already added", () => {
    const add = vi.fn();
    const added: AddedFields = {
      added: new Map([["event.__custom__", "Custom fields"]]),
      add,
      drop: vi.fn(),
      shift: vi.fn(),
    };
    setup({ field: customMap, added });
    fireEvent.click(screen.getByRole("button", { name: "Add property" }));
    expect(add).not.toHaveBeenCalled();
  });

  it("holds a row typed under a fixed key: it isn't written or counted", () => {
    const { form } = setup({ field: customMap, defaultValues: { event: { type: "t" } } });
    typeRow("type", "other");

    expect(form().getValues("event.type")).toBe("t");
    expect(screen.queryByText("1 entry")).toBeNull();
  });

  it("holds a key with path syntax, never writing it", () => {
    const { form } = setup({ field: customMap, defaultValues: { event: {} } });
    typeRow("a.b", "1");
    expect(form().getValues("event")).toEqual({});
  });

  it("renaming a row onto a fixed key clears the old entry, not the fixed field", () => {
    const { form } = setup({ field: customMap, defaultValues: { event: { type: "t", x: 1 } } });
    fireEvent.change(keyInputs()[0]!, { target: { value: "type" } });

    expect(form().getValues("event.x")).toBeUndefined();
    expect(form().getValues("event.type")).toBe("t");
  });
});

describe("KeyValueMapField — moving a fixed-key row into its field", () => {
  const typeField: FormFieldDescriptor = {
    kind: "string",
    path: "event.type",
    label: "Type",
    required: true,
    multiline: false,
    isRuntimeExpression: false,
  };
  const dataField: FormFieldDescriptor = {
    kind: "json",
    path: "event.data",
    label: "Data",
    required: false,
    format: "json",
  };

  it("a text field takes the text as typed, and the row goes", () => {
    const { form, validateField } = setup({ field: customMap, fields: [typeField] });
    const row = typeRow("type", "123");
    leaveRow(row);

    expect(form().getValues("event.type")).toBe("123");
    expect(screen.queryByLabelText("Entry key")).toBeNull();
    expect(validateField).toHaveBeenCalledWith("event.type");
  });

  it("a JSON field takes the parsed value", () => {
    const { form } = setup({ field: customMap, fields: [dataField] });
    leaveRow(typeRow("data", '{"a": 1}'));
    expect(form().getValues("event.data")).toEqual({ a: 1 });
  });

  it("a fixed key with no field on screen takes the parsed value", () => {
    const { form } = setup({ field: customMap, fields: [] });
    leaveRow(typeRow("loose", "5"));
    expect(form().getValues("event.loose")).toBe(5);
  });

  it("without the task's field tree, the parsed value is written", () => {
    const { form } = setup({ field: customMap });
    leaveRow(typeRow("loose", "true"));
    expect(form().getValues("event.loose")).toBe(true);
  });

  it("an empty value stays held in its row", () => {
    const { form } = setup({ field: customMap, fields: [typeField] });
    const row = typeRow("type", "");
    leaveRow(row);

    expect(form().getValues("event.type")).toBeUndefined();
    expect(keyInputs()[row]).toHaveValue("type");
  });

  it("moving focus between a row's own inputs doesn't move it", () => {
    const { form } = setup({ field: customMap, fields: [typeField] });
    const row = typeRow("type", "x");
    fireEvent.focusOut(keyInputs()[row]!, { relatedTarget: valueInputs()[row]! });

    expect(form().getValues("event.type")).toBeUndefined();
    expect(keyInputs()[row]).toHaveValue("type");
  });

  it("leaving a row that isn't under a fixed key keeps it", () => {
    const { form } = setup({ field: customMap, fields: [typeField] });
    const row = typeRow("tenant", "acme");
    leaveRow(row);

    expect(form().getValues("event.tenant")).toBe("acme");
    expect(keyInputs()[row]).toHaveValue("tenant");
  });

  // `kind`: a number, an object (JSON) or text; text shown first.
  const kind: OneOfField = {
    kind: "one-of",
    path: "event.kind",
    label: "Kind",
    required: false,
    variants: [
      variant("Text", [{ ...typeField, path: "event.kind", label: "Text" }], (d) => d === "abc"),
      variant(
        "Number",
        [{ kind: "number", path: "event.kind", label: "Number", required: false }],
        (d) => typeof d === "number",
      ),
      variant(
        "Object",
        [{ ...dataField, path: "event.kind", label: "Object" }],
        (d) => typeof d === "object" && d !== null,
      ),
    ],
  };

  it("an option field switches to the option the parsed value fits, keeping the text", () => {
    const { form } = setup({ field: customMap, fields: [kind] });
    leaveRow(typeRow("kind", "5"));

    expect(form().getValues(sentinelPath("event.kind"))).toBe("Number");
    expect(form().getValues("event.kind")).toBe("5");
  });

  it("an option holding structured data takes the parsed value", () => {
    const { form } = setup({ field: customMap, fields: [kind] });
    leaveRow(typeRow("kind", '{"x": 1}'));

    expect(form().getValues(sentinelPath("event.kind"))).toBe("Object");
    expect(form().getValues("event.kind")).toEqual({ x: 1 });
  });

  it("an option the raw text fits is chosen when the parsed value fits none", () => {
    const textOnly: OneOfField = {
      ...kind,
      variants: [
        variant("Other", [{ ...typeField, path: "event.kind" }], () => false),
        variant("Quoted", [{ ...typeField, path: "event.kind" }], (d) => d === '"abc"'),
      ],
    };
    const { form } = setup({ field: customMap, fields: [textOnly] });
    leaveRow(typeRow("kind", '"abc"'));

    expect(form().getValues(sentinelPath("event.kind"))).toBe("Quoted");
    expect(form().getValues("event.kind")).toBe('"abc"');
  });

  it("keeps the option shown when the value fits none, without switching", () => {
    const { form, snapshots } = setup({
      field: customMap,
      fields: [kind],
      defaultValues: { __oneof__: { event: { kind: { __self__: "Text" } } } },
    });
    leaveRow(typeRow("kind", "zzz"));

    expect(form().getValues(sentinelPath("event.kind"))).toBe("Text");
    expect(form().getValues("event.kind")).toBe("zzz");
    // No switch, so no option was parked.
    expect(snapshots.size).toBe(0);
  });

  it("parks the option it leaves, for a switch back", () => {
    const { snapshots } = setup({
      field: customMap,
      fields: [kind],
      defaultValues: { __oneof__: { event: { kind: { __self__: "Text" } } } },
    });
    leaveRow(typeRow("kind", "7"));
    expect(snapshots.size).toBe(1);
  });

  it("the last value moved wins, as with a key typed twice", () => {
    const { form } = setup({ field: customMap, fields: [typeField] });
    leaveRow(typeRow("type", "first"));
    act(() => {});
    leaveRow(typeRow("type", "second"));
    expect(form().getValues("event.type")).toBe("second");
  });
});
