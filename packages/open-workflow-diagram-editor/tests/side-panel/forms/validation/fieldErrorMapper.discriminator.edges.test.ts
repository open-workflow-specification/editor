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
import { extractFieldErrors } from "../../../../src/side-panel/forms/validation/fieldErrorMapper";
import { leaf } from "../../../test-utils/validation-helpers";

const callFields: FormFieldDescriptor[] = [
  {
    kind: "one-of",
    path: "__root__",
    label: "Call",
    required: true,
    variants: [
      {
        label: "HTTP",
        fields: [leaf("with.method")],
        matchesData: () => true,
        constWrites: { call: "http" },
      },
      { label: "MCP", fields: [], matchesData: () => false, constWrites: { call: "mcp" } },
    ],
  },
  leaf("version"),
];

const methodError: ErrorObject = {
  keyword: "enum",
  instancePath: "/with/method",
  schemaPath: "#/oneOf/0/properties/with/properties/method/enum",
  params: { allowedValues: ["get", "post"] },
  message: "active branch error",
};

describe("extractFieldErrors with const errors that are not discriminators", () => {
  it("keeps a branch whose const error is on a field no variant writes", () => {
    const versionConst: ErrorObject = {
      keyword: "const",
      instancePath: "/version",
      schemaPath: "#/oneOf/0/properties/version/const",
      params: { allowedValue: "1" },
      message: "must be equal to constant",
    };

    const errors = extractFieldErrors(
      [versionConst, methodError],
      { call: "http" },
      callFields,
      {},
    );

    expect(errors["with.method"]).toBe("active branch error");
    expect(errors["version"]).toBe("must be equal to constant");
  });

  it("keeps a branch whose discriminator const error is outside a oneOf branch", () => {
    const rootConst: ErrorObject = {
      keyword: "const",
      instancePath: "/call",
      schemaPath: "#/properties/call/const",
      params: { allowedValue: "http" },
      message: "must be equal to constant",
    };

    const errors = extractFieldErrors([rootConst, methodError], { call: "http" }, callFields, {});

    expect(errors["with.method"]).toBe("active branch error");
  });
});
