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
 * An endpoint is a URI or an expression (one text field) or an endpoint configuration. A value
 * that is none of them fails every branch; the error shown must be the URI's, saying what it
 * expects: never the expression's pattern, a regular expression, or "must be object".
 */

import { describe, it, expect, vi } from "vitest";
import { screen } from "@testing-library/react";
import { CALL_TYPES_WORKFLOW } from "../fixtures/workflows";
import { parseFixture } from "../test-utils";
import { applyButton } from "../test-utils/edit-helpers";
import { panel, renderTaskPanel } from "../test-utils/panel-helpers";

vi.mock("../../src/side-panel/forms/ui/combobox", async () => {
  const { createComboboxStub } = await import("../test-utils/combobox-stub");
  return createComboboxStub();
});

const HTTP_NODE = "/do/getPet";
const endpoint = () => screen.getByRole("textbox", { name: /^URI/ });

async function typeEndpoint(
  user: ReturnType<typeof import("@testing-library/user-event").default.setup>,
  value: string,
) {
  await user.clear(endpoint());
  await user.type(
    endpoint(),
    value.replace(/[{[]/g, (c) => c + c),
  );
  await user.tab();
}

describe("endpoint errors say what a URI must be", () => {
  it.each(["not a uri", "https://example.com/${ .id }"])(
    "URI %s: a URI error, on blur and after Apply",
    async (value) => {
      const { user } = await renderTaskPanel(parseFixture(CALL_TYPES_WORKFLOW), HTTP_NODE);
      await panel.drillInto(user, "Endpoint");

      await typeEndpoint(user, value);
      expect(screen.getByRole("alert")).toHaveTextContent('must match format "uri-template"');

      await user.click(applyButton());
      expect(screen.getByRole("alert")).toHaveTextContent('must match format "uri-template"');
    },
  );

  it("an expression is valid in the same field", async () => {
    const { user } = await renderTaskPanel(parseFixture(CALL_TYPES_WORKFLOW), HTTP_NODE);
    await panel.drillInto(user, "Endpoint");

    await typeEndpoint(user, "${ .petsUrl }");

    expect(screen.queryByRole("alert")).toBeNull();
  });
});
