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
 * `input.from`, `output.as` and `export.as` are `oneOf [string, object]`: a runtime expression
 * or an object. Adding one starts on the string option, and the object option takes
 * objects only: the schema can't tell, as a scalar is a valid string and an array
 * fails both options.
 */

import { describe, it, expect, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";

vi.mock("../../src/side-panel/forms/ui/combobox", async () => {
  const { createComboboxStub } = await import("../test-utils/combobox-stub");
  return createComboboxStub();
});

const { COMMON_FIELDS_WORKFLOW } = await import("../fixtures/workflows");
const { parseFixture } = await import("../test-utils");
const { renderTaskPanel, panel } = await import("../test-utils/panel-helpers");

/** A `set` task with no input, output or export. */
const BARE = "/do/bare";
const OBJECT_EXPECTED = "Must be a valid YAML/JSON object";

const FIELDS = [
  { container: "input", label: "From", path: "from" },
  { container: "output", label: "As", path: "as" },
  { container: "export", label: "As", path: "as" },
] as const;

async function addField(container: string, label: string) {
  const rendered = await renderTaskPanel(parseFixture(COMMON_FIELDS_WORKFLOW), BARE);
  await panel.drillInto(rendered.user, "Common fields");
  await panel.add(rendered.user, container);
  await panel.add(rendered.user, label);
  return rendered;
}

const picker = (label: string) => screen.getByRole("textbox", { name: `${label} option` });
const valueBox = () => screen.getByRole("textbox", { name: (name) => !name.endsWith("option") });

describe.each(FIELDS)("$container › $path", ({ container, label, path }) => {
  it("starts on the string option when added", async () => {
    await addField(container, label);

    expect(picker(label)).toHaveValue("string");
  });

  it.each([
    { name: "a scalar", text: "hello" },
    { name: "an array", text: "[1, 2]" },
  ])("on the object option, reports $name as not an object", async ({ text }) => {
    const { user, commitWorkflow } = await addField(container, label);
    await panel.chooseIn(user, label, "object");

    fireEvent.change(valueBox(), { target: { value: text } });
    await user.click(panel.apply());

    expect(commitWorkflow).not.toHaveBeenCalled();
    expect(screen.getByText(OBJECT_EXPECTED)).toBeInTheDocument();
    expect(screen.queryByText("must be string")).not.toBeInTheDocument();
    expect(picker(label)).toHaveValue("object");
  });

  it("on the object option, applies an object", async () => {
    const { user, committedTask } = await addField(container, label);
    await panel.chooseIn(user, label, "object");

    fireEvent.change(valueBox(), { target: { value: "id: ${ .id }" } });
    await user.click(panel.apply());

    expect(committedTask()).toMatchObject({ [container]: { [path]: { id: "${ .id }" } } });
  });

  it("on the string option, applies a string", async () => {
    const { user, committedTask } = await addField(container, label);

    fireEvent.change(valueBox(), { target: { value: "${ .id }" } });
    await user.click(panel.apply());

    expect(committedTask()).toMatchObject({ [container]: { [path]: "${ .id }" } });
  });
});
