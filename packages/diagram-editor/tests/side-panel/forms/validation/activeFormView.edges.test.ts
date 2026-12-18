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
import type { FormFieldDescriptor } from "../../../../src/core/schemaToFormFields";
import { buildActiveFormView } from "../../../../src/side-panel/forms/validation/activeFormView";
import { leaf } from "../../../test-utils/validation-helpers";

describe("buildActiveFormView leaf edge cases", () => {
  it("skips value fields whose own path is internal", () => {
    const view = buildActiveFormView([leaf("__hidden__"), leaf("name")], {}, {});

    expect([...view.leaves.keys()]).toEqual(["name"]);
  });

  it("keeps the first descriptor when two rendered fields share a path", () => {
    const first = leaf("endpoint", true);
    const second: FormFieldDescriptor = { ...leaf("endpoint"), label: "second" };
    const fields: FormFieldDescriptor[] = [
      first,
      { kind: "object", path: "obj", label: "obj", required: false, children: [second] },
    ];

    const view = buildActiveFormView(fields, {}, {});

    expect(view.leaves.size).toBe(1);
    expect(view.leaves.get("endpoint")).toBe(first);
  });
});
