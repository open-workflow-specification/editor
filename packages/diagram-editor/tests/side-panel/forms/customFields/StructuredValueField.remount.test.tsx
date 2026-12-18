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

import * as React from "react";
import { describe, it, expect } from "vitest";
import { render, screen, act, fireEvent } from "@testing-library/react";
import { FormProvider, useForm } from "react-hook-form";
import { I18nProvider } from "@openworkflowspec/i18n";
import { en } from "../../../../src/i18n/locales/en";
import { StructuredValueField } from "../../../../src/side-panel/forms/customFields/StructuredValueField";
import { TaskFormContext } from "../../../../src/side-panel/forms/taskFormContext";
import type { JsonField } from "../../../../src/core/schemaToFormFields";

// Typed text survives a remount (leaving a drill level and coming back) until a reset.

type Form = ReturnType<typeof useForm<Record<string, unknown>>>;

const yamlBody: JsonField = {
  kind: "json",
  format: "yaml",
  path: "with.body",
  label: "Body",
  required: false,
};
const jsonBody: JsonField = { ...yamlBody, format: "json" };

/** Keeps the form alive while the field unmounts and remounts, as a drill level does. */
function RemountWrapper({
  shown,
  formRef,
  defaults,
  field,
}: {
  shown: boolean;
  formRef: { current: Form | null };
  defaults: Record<string, unknown>;
  field: JsonField;
}) {
  const form = useForm<Record<string, unknown>>({ defaultValues: defaults });
  React.useLayoutEffect(() => {
    formRef.current = form;
  });
  return (
    <I18nProvider locale="en" dictionaries={{ en }}>
      <TaskFormContext.Provider value={{ isReadOnly: false, siblingTaskNames: [], taskData: {} }}>
        <FormProvider {...form}>{shown && <StructuredValueField field={field} />}</FormProvider>
      </TaskFormContext.Provider>
    </I18nProvider>
  );
}

function getTextarea() {
  return screen.getByRole("textbox") as HTMLTextAreaElement;
}

function typeThenUnmount(
  text: string,
  {
    defaults = {},
    field = yamlBody,
  }: { defaults?: Record<string, unknown>; field?: JsonField } = {},
) {
  const formRef: { current: Form | null } = { current: null };
  const props = { formRef, defaults, field };
  const { rerender } = render(<RemountWrapper shown {...props} />);
  fireEvent.change(getTextarea(), { target: { value: text } });
  rerender(<RemountWrapper shown={false} {...props} />);
  const remount = () => rerender(<RemountWrapper shown {...props} />);
  return { form: formRef.current!, remount };
}

describe("StructuredValueField — typed text across a remount", () => {
  describe.each([
    ["a YAML document", yamlBody],
    ["a JSON document", jsonBody],
  ])("in %s", (_doc, field) => {
    it.each([
      ["a JSON array", "[1,2,3]"],
      ["a JSON object", '{"lorna": "kelly"}'],
      ["YAML", "lorna: kelly"],
      ["unparseable text", "{ unclosed"],
    ])("keeps %s as typed", (_case, text) => {
      const { remount } = typeThenUnmount(text, { field });
      remount();
      expect(getTextarea().value).toBe(text);
    });
  });

  it("shows the value when it changed after the text was typed", () => {
    const { form, remount } = typeThenUnmount("[1,2,3]");
    act(() => form.setValue("with.body" as never, { other: 1 } as never));
    remount();
    expect(getTextarea().value).toBe("other: 1");
  });

  it.each([
    [yamlBody, "- 1\n- 2\n- 3"],
    [jsonBody, "[\n  1,\n  2,\n  3\n]"],
  ])(
    "shows the document's format ($format) after a reset (Apply / Cancel)",
    async (field, shown) => {
      const defaults = { with: { body: [1, 2, 3] } };
      const { form, remount } = typeThenUnmount("[1,2,3]", { defaults, field });
      act(() => form.reset(defaults));
      remount();
      await act(async () => {});
      expect(getTextarea().value).toBe(shown);
    },
  );
});
