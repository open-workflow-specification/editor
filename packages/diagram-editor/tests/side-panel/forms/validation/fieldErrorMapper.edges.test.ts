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

import { describe, expect, it } from "vitest";
import type { ErrorObject } from "ajv/dist/2020";
import type { FormFieldDescriptor } from "../../../../src/core/schemaToFormFields";
import { leaf } from "../../../test-utils/validation-helpers";
import {
  ajvErrorToFieldPath,
  extractFieldErrors,
  isSectionEmpty,
} from "../../../../src/side-panel/forms/validation/fieldErrorMapper";

const ajvError = (partial: Partial<ErrorObject>): ErrorObject => ({
  keyword: "type",
  instancePath: "",
  schemaPath: "#/type",
  params: {},
  message: "is wrong",
  ...partial,
});

describe("isSectionEmpty for the whole form", () => {
  it("ignores the editor's reserved keys", () => {
    expect(
      isSectionEmpty("", { __oneof__: { choice: "A" }, __maprows__: { m: [{ k: "x" }] } }),
    ).toBe(true);
  });

  it("is not empty once any field has a value", () => {
    expect(isSectionEmpty("", { __oneof__: { choice: "A" }, name: "x" })).toBe(false);
  });
});

describe("ajvErrorToFieldPath without a path", () => {
  it("returns undefined for a root error", () => {
    expect(ajvErrorToFieldPath(ajvError({}))).toBeUndefined();
  });

  it("keeps the instance path for a required error that names no property", () => {
    expect(ajvErrorToFieldPath(ajvError({ keyword: "required", instancePath: "/with" }))).toBe(
      "with",
    );
  });
});

describe("extractFieldErrors edge cases", () => {
  it("drops errors on the task root, which no field shows", () => {
    const errors = extractFieldErrors(
      [
        ajvError({ message: "must be object" }),
        ajvError({ instancePath: "/name", message: "bad" }),
      ],
      { name: 1 },
      [leaf("name")],
    );

    expect(errors).toEqual({ name: "bad" });
  });

  it("does not throw on a one-of with no variants", () => {
    const fields: FormFieldDescriptor[] = [
      { kind: "one-of", path: "choice", label: "Choice", required: true, variants: [] },
      leaf("name"),
    ];

    expect(
      extractFieldErrors(
        [ajvError({ instancePath: "/name", message: "bad" })],
        { name: 1 },
        fields,
      ),
    ).toEqual({ name: "bad" });
  });
});
