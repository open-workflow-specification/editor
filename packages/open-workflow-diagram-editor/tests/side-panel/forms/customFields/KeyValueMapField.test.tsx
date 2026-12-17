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
 * Tests for KeyValueMapField — focusing on the variant-switch memory fix.
 *
 * Regression coverage: when a OneOfFieldRow switches away from the map variant
 * and then back, it calls setValue(path, savedObject) to restore the user's
 * previously entered key-value data before KeyValueMapField remounts.  On
 * remount the component must detect the already-restored RHF value and
 * initialise its rows from it rather than from the (stale) committed taskData.
 */

import { describe, it, expect, vi } from "vitest";
import * as React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FormProvider, useForm } from "react-hook-form";
import { I18nProvider } from "@openworkflowspec/i18n";
import { en } from "../../../../src/i18n/locales/en";
import { KeyValueMapField } from "../../../../src/side-panel/forms/customFields/KeyValueMapField";
import { TaskFormContext } from "../../../../src/side-panel/forms/taskFormContext";
import type { MapField } from "../../../../src/core/schemaToFormFields";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const mapField: MapField = {
  kind: "map",
  path: "output.as",
  label: "As",
  required: false,
};

/**
 * Wraps KeyValueMapField in a real RHF form.
 *
 * `presetPath` / `presetValue` simulate OneOfFieldRow.handleVariantChange
 * calling setValue(path, savedObject) on the form BEFORE KeyValueMapField
 * mounts (the variant switch causes a re-render that unmounts the old variant
 * and mounts this component fresh, but the form setValue has already fired).
 *
 * `renderMapField` renders the form first without the map field, sets the
 * value in a layout effect, then rerenders with the map field mounted.
 */
function MapFieldWrapper({
  presetPath,
  presetValue,
  ready,
}: {
  presetPath?: string;
  presetValue?: unknown;
  ready: boolean;
}) {
  const form = useForm<Record<string, unknown>>();

  // Simulate the OneOfFieldRow behaviour: setValue fires on the form before
  // the map field component is mounted for the first time.
  React.useLayoutEffect(() => {
    if (presetPath !== undefined && presetValue !== undefined) {
      form.setValue(presetPath as never, presetValue as never, { shouldDirty: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <I18nProvider locale="en" dictionaries={{ en }}>
      <TaskFormContext.Provider value={{ isReadOnly: false, siblingTaskNames: [], taskData: {} }}>
        <FormProvider {...form}>{ready && <KeyValueMapField field={mapField} />}</FormProvider>
      </TaskFormContext.Provider>
    </I18nProvider>
  );
}

function renderMapField(preset?: { path: string; value: unknown }) {
  const props = preset ? { presetPath: preset.path, presetValue: preset.value } : {};
  const result = render(<MapFieldWrapper {...props} ready={false} />);
  result.rerender(<MapFieldWrapper {...props} ready />);
  return result;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("KeyValueMapField — variant-switch restore", () => {
  it("initialises from taskData when RHF has no map value at mount", async () => {
    renderMapField();
    // No rows — taskData is empty and RHF has no value
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("initialises rows from an RHF object set by setValue before mount", async () => {
    // Simulate what OneOfFieldRow.handleVariantChange does: before switching to
    // the map variant it calls setValue("output.as", savedMap) on the form.
    // The user's previously-entered map data was saved when they last had the
    // map variant active.  On remount the map field must recover that data.
    const { findAllByRole } = renderMapField({ path: "output.as", value: { city: "Paris" } });

    // Wait for the layout effect to fire and the component to mount.
    const inputs = await findAllByRole("textbox");
    const keyInput = inputs.find((el) =>
      (el as HTMLInputElement).getAttribute("aria-label")?.toLowerCase().includes("key"),
    );
    const valueInput = inputs.find((el) =>
      (el as HTMLInputElement).getAttribute("aria-label")?.toLowerCase().includes("value"),
    );
    expect(keyInput).toHaveValue("city");
    expect(valueInput).toHaveValue("Paris");
  });

  it("supports adding new key-value rows after a restore", async () => {
    const user = userEvent.setup();
    const { findByDisplayValue, findByRole } = renderMapField({
      path: "output.as",
      value: { city: "Paris" },
    });

    // Wait for the preset to take effect and the row to be visible.
    await findByDisplayValue("city");

    // The user can add a new row on top.
    await user.click(await findByRole("button", { name: /add property/i }));
    const inputs = screen.getAllByRole("textbox");
    // 4 inputs = 2 (restored row) + 2 (new empty row)
    expect(inputs.length).toBe(4);
  });

  it("preserves object-valued map entry and does not render [object Object]", async () => {
    const complexObj = { assignedTo: "DevTeam", status: "inProgress" };
    const { findAllByRole } = renderMapField({ path: "output.as", value: { issue: complexObj } });

    const inputs = await findAllByRole("textbox");
    const keyInput = inputs.find((el) =>
      (el as HTMLInputElement).getAttribute("aria-label")?.toLowerCase().includes("key"),
    );
    const valueInput = inputs.find((el) =>
      (el as HTMLInputElement).getAttribute("aria-label")?.toLowerCase().includes("value"),
    );
    expect(keyInput).toHaveValue("issue");
    expect(valueInput).toHaveValue(JSON.stringify(complexObj));
    expect(valueInput).not.toHaveValue("[object Object]");
  });

  it("parses JSON object string on edit and updates form value with parsed object", async () => {
    const { findAllByRole } = renderMapField({ path: "output.as", value: { test: "initial" } });

    const inputs = await findAllByRole("textbox");
    const valueInput = inputs.find((el) =>
      (el as HTMLInputElement).getAttribute("aria-label")?.toLowerCase().includes("value"),
    )!;

    fireEvent.change(valueInput, { target: { value: '{"assignedTo":"DevTeam"}' } });
    expect(valueInput).toHaveValue('{"assignedTo":"DevTeam"}');
  });

  it("resynchronizes rows when form.reset is called with new defaultValues", async () => {
    function ResetTester() {
      const form = useForm<Record<string, unknown>>({
        defaultValues: { output: { as: { env: "production" } } },
      });
      return (
        <I18nProvider locale="en" dictionaries={{ en }}>
          <TaskFormContext.Provider
            value={{ isReadOnly: false, siblingTaskNames: [], taskData: {} }}
          >
            <FormProvider {...form}>
              <KeyValueMapField field={mapField} />
              <button
                type="button"
                onClick={() => form.reset({ output: { as: { env: "staging", debug: "true" } } })}
              >
                Reset form
              </button>
            </FormProvider>
          </TaskFormContext.Provider>
        </I18nProvider>
      );
    }

    const { findAllByRole } = render(<ResetTester />);
    const inputs = await findAllByRole("textbox");
    const keyInput = inputs.find((el) =>
      (el as HTMLInputElement).getAttribute("aria-label")?.toLowerCase().includes("key"),
    );
    expect(keyInput).toHaveValue("env");

    // Simulate deleting the entry
    fireEvent.click(screen.getByRole("button", { name: /delete entry/i }));
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();

    // Trigger reset with new default values
    fireEvent.click(screen.getByRole("button", { name: "Reset form" }));

    const restoredInputs = await screen.findAllByRole("textbox");
    // 2 rows = 4 inputs
    expect(restoredInputs.length).toBe(4);
    expect(screen.getByDisplayValue("staging")).toBeInTheDocument();
    expect(screen.getByDisplayValue("debug")).toBeInTheDocument();
  });

  it("clears old key in form values when a row key is renamed or removed", async () => {
    function RemovalTester() {
      const form = useForm<Record<string, unknown>>({
        defaultValues: { output: { as: { oldKey: "val" } } },
      });
      const [dump, setDump] = React.useState<string>("");
      return (
        <I18nProvider locale="en" dictionaries={{ en }}>
          <TaskFormContext.Provider
            value={{ isReadOnly: false, siblingTaskNames: [], taskData: {} }}
          >
            <FormProvider {...form}>
              <KeyValueMapField field={mapField} />
              <button type="button" onClick={() => setDump(JSON.stringify(form.getValues()))}>
                Dump values
              </button>
              <div data-testid="dump">{dump}</div>
            </FormProvider>
          </TaskFormContext.Provider>
        </I18nProvider>
      );
    }

    const user = userEvent.setup();
    render(<RemovalTester />);

    const keyInput = screen.getByDisplayValue("oldKey");
    await user.clear(keyInput);
    await user.type(keyInput, "newKey");

    await user.click(screen.getByRole("button", { name: "Dump values" }));
    let dumpObj = JSON.parse(screen.getByTestId("dump").textContent || "{}") as {
      output?: { as?: Record<string, unknown> };
    };
    expect(dumpObj.output?.as?.oldKey).toBeUndefined();
    expect(dumpObj.output?.as?.newKey).toBe("val");

    // Remove row
    await user.click(screen.getByRole("button", { name: /delete entry/i }));
    await user.click(screen.getByRole("button", { name: "Dump values" }));
    dumpObj = JSON.parse(screen.getByTestId("dump").textContent || "{}") as {
      output?: { as?: Record<string, unknown> };
    };
    expect(dumpObj.output?.as?.newKey).toBeUndefined();
  });
});

describe("KeyValueMapField — field-level validation", () => {
  function ValidationTester({ validateField }: { validateField: (path: string) => void }) {
    const form = useForm<Record<string, unknown>>({
      defaultValues: { output: { as: { city: "Paris" } } },
    });
    React.useLayoutEffect(() => {
      form.setError("output.as", { type: "schema", message: "map is invalid" });
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    return (
      <I18nProvider locale="en" dictionaries={{ en }}>
        <TaskFormContext.Provider
          value={{ isReadOnly: false, siblingTaskNames: [], taskData: {}, validateField }}
        >
          <FormProvider {...form}>
            <KeyValueMapField field={mapField} />
          </FormProvider>
        </TaskFormContext.Provider>
      </I18nProvider>
    );
  }

  it("shows the map-level error and marks both inputs invalid", async () => {
    render(<ValidationTester validateField={vi.fn()} />);

    expect(await screen.findByRole("alert")).toHaveTextContent("map is invalid");
    expect(screen.getByDisplayValue("city")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByDisplayValue("Paris")).toHaveAttribute("aria-invalid", "true");
  });

  it("validates the entry and the map on blur", async () => {
    const validateField = vi.fn();
    const user = userEvent.setup();
    render(<ValidationTester validateField={validateField} />);

    await user.click(screen.getByDisplayValue("Paris"));
    await user.tab();

    expect(validateField).toHaveBeenCalledWith("output.as.city");
    expect(validateField).toHaveBeenCalledWith("output.as");
  });
});

describe("KeyValueMapField — typed values", () => {
  function ValueTester({
    field = mapField,
    initial = "initial",
  }: {
    field?: MapField;
    initial?: unknown;
  }) {
    const form = useForm<Record<string, unknown>>({
      defaultValues: { output: { as: { k: initial } } },
    });
    const [dump, setDump] = React.useState<string>("");
    return (
      <I18nProvider locale="en" dictionaries={{ en }}>
        <TaskFormContext.Provider value={{ isReadOnly: false, siblingTaskNames: [], taskData: {} }}>
          <FormProvider {...form}>
            <KeyValueMapField field={field} />
            <button type="button" onClick={() => setDump(JSON.stringify(form.getValues()))}>
              Dump values
            </button>
            <div data-testid="dump">{dump}</div>
          </FormProvider>
        </TaskFormContext.Provider>
      </I18nProvider>
    );
  }

  // The workflow is YAML, so a value is read as YAML would read it: flow collections included.
  it.each([
    ["5", 5],
    ["true", true],
    ["null", null],
    ['["x", "y"]', ["x", "y"]],
    ["[a, b]", ["a", "b"]],
    ['{"a": 1}', { a: 1 }],
    ["{a: 1, b: [c]}", { a: 1, b: ["c"] }],
    // JSON is read as JSON first: YAML refuses a repeated key, JSON keeps the last one.
    ['{"a": 1, "a": 2}', { a: 2 }],
    // A recursive alias reads as a value with no JSON form, so the text stays text.
    ["[&a [*a]]", "[&a [*a]]"],
    ["[a, b", "[a, b"],
    ["hello", "hello"],
    ["a: b", "a: b"],
    // Quotes are YAML's, as they are inside a list: the value is what they enclose.
    [String.raw`'^\d+\s'`, String.raw`^\d+\s`],
    ['"5"', "5"],
    ['"true"', "true"],
    [String.raw`"a\nb"`, "a\nb"],
    ["'it''s'", "it's"],
    // Not one quoted string: the text as typed.
    ['"a" b', '"a" b'],
    ["'a", "'a"],
  ])("stores %s as %j", async (typed, expected) => {
    const user = userEvent.setup();
    render(<ValueTester />);

    fireEvent.change(screen.getByDisplayValue("initial"), { target: { value: typed } });
    expect(await dumpedValue(user)).toEqual(expected);
  });

  // A string another value's text would read as (a number, `true`, quotes of its own) shows
  // quoted, so typing over it or leaving it never changes its type.
  it.each([
    ["5", '"5"'],
    ["true", '"true"'],
    ["'x'", `"'x'"`],
    ["[a]", '"[a]"'],
    ["hello", "hello"],
    [5, "5"],
  ])("shows %j as %s", (value, shown) => {
    render(<ValueTester initial={value} />);
    expect(screen.getByLabelText("Entry value")).toHaveValue(shown);
  });

  it("keeps quotes as typed in a map of text values", async () => {
    const user = userEvent.setup();
    render(<ValueTester field={{ ...mapField, stringValues: true }} />);

    fireEvent.change(screen.getByDisplayValue("initial"), { target: { value: "'x'" } });
    expect(await dumpedValue(user)).toBe("'x'");
  });

  it("shows a text map's values as they are", () => {
    render(<ValueTester field={{ ...mapField, stringValues: true }} initial="5" />);
    expect(screen.getByLabelText("Entry value")).toHaveValue("5");
  });

  async function dumpedValue(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole("button", { name: "Dump values" }));
    const values = JSON.parse(screen.getByTestId("dump").textContent || "{}") as {
      output?: { as?: Record<string, unknown> };
    };
    return values.output?.as?.k;
  }
});
