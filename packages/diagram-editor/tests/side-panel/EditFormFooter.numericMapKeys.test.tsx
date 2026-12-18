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
 * A map entry whose key is a number (`123`, a port `8080`) is a key, never a list index:
 * the map stays an object (#626 script arguments, #624 container ports).
 */

import { describe, it, expect, vi } from "vitest";
import { screen } from "@testing-library/react";

vi.mock("../../src/side-panel/forms/ui/combobox", async () => {
  const { createComboboxStub } = await import("../test-utils/combobox-stub");
  return createComboboxStub();
});

const { RUN_PROCESS_TYPES_WORKFLOW } = await import("../fixtures/workflows");
const { parseFixture } = await import("../test-utils");
const { renderTaskPanel, panel } = await import("../test-utils/panel-helpers");

type User = Awaited<ReturnType<typeof renderTaskPanel>>["user"];

/** Adds an entry to the first map on screen (an added map comes before the script's Environment). */
async function addEntry(user: User, key: string, value: string) {
  await user.click(screen.getAllByRole("button", { name: "Add property" })[0]!);
  const keys = screen.getAllByLabelText<HTMLInputElement>("Entry key");
  const row = keys.findIndex((input) => input.value === "");
  await user.type(keys[row]!, key);
  await user.type(screen.getAllByLabelText("Entry value")[row]!, value);
  return keys[row]!;
}

describe.each([
  {
    name: "script arguments",
    nodeId: "/do/summarise",
    map: "Arguments",
    at: ["script", "arguments"],
  },
  { name: "container ports", nodeId: "/do/buildImage", map: "Ports", at: ["container", "ports"] },
])("$name with a number key", ({ nodeId, map, at }) => {
  const valueOf = (task: { run?: Record<string, Record<string, unknown>> }) =>
    task.run?.[at[0]!]?.[at[1]!];

  it("applies the entry as a key of an object", async () => {
    const { user, committedTask } = await renderTaskPanel(
      parseFixture(RUN_PROCESS_TYPES_WORKFLOW),
      nodeId,
    );
    await panel.add(user, map);
    await addEntry(user, "123", "x");
    await user.click(panel.apply());

    expect(valueOf(committedTask() as never)).toEqual({ 123: "x" });
  });

  it("keeps an object when the number key is renamed", async () => {
    const { user, committedTask } = await renderTaskPanel(
      parseFixture(RUN_PROCESS_TYPES_WORKFLOW),
      nodeId,
    );
    await panel.add(user, map);
    const key = await addEntry(user, "8", "x");
    await user.clear(key);
    await user.type(key, "web");
    await user.click(panel.apply());

    expect(valueOf(committedTask() as never)).toEqual({ web: "x" });
  });
});
