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
import { describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { I18nProvider } from "@openworkflowspec/i18n";
import type { UseFormReturn } from "react-hook-form";
import type { FormFieldDescriptor } from "../../../../src/core/schemaToFormFields";
import { validateTaskData } from "../../../../src/core/schemaValidator";
import { useFieldLevelValidation } from "../../../../src/side-panel/forms/validation/useFieldLevelValidation";
import {
  TaskValidationProvider,
  useTaskValidation,
} from "../../../../src/side-panel/forms/validation/taskValidationContext";
import { en } from "../../../../src/i18n/locales/en";
import { leaf } from "../../../test-utils/validation-helpers";

vi.mock("../../../../src/core/schemaValidator", () => ({
  validateTaskData: vi.fn().mockReturnValue(null),
}));

function ValidationWrapper({ children }: { children: React.ReactNode }) {
  return (
    <I18nProvider locale="en" dictionaries={{ en }}>
      <TaskValidationProvider>{children}</TaskValidationProvider>
    </I18nProvider>
  );
}

const fields: FormFieldDescriptor[] = [
  {
    kind: "object",
    path: "auth",
    label: "Auth",
    required: false,
    children: [leaf("auth.token", true)],
  },
];

describe("useFieldLevelValidation with an optional section missing from the values", () => {
  it("stops without validating or clearing anything", () => {
    const setError = vi.fn();
    const clearErrors = vi.fn();
    // The section was removed from the form values altogether, so nothing is under it.
    const form = {
      getValues: vi.fn().mockReturnValue({}),
      formState: { errors: {} },
      setError,
      clearErrors,
    } as unknown as UseFormReturn<Record<string, unknown>>;

    const { result } = renderHook(
      () => ({
        validation: useTaskValidation(),
        fieldValidation: useFieldLevelValidation("call", form, false, fields),
      }),
      { wrapper: ValidationWrapper },
    );

    act(() => {
      result.current.fieldValidation.validateField("auth.token");
    });

    expect(clearErrors).not.toHaveBeenCalled();
    expect(setError).not.toHaveBeenCalled();
    expect(validateTaskData).not.toHaveBeenCalled();
    expect(result.current.validation.errorCount).toBe(0);
  });
});
