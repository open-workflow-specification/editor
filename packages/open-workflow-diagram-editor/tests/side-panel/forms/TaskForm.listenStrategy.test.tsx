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
 * Listen's event-consumption strategy: `all` / `any` are lists, so choosing one with no filters
 * commits an empty list (`any: []` listens to any event); `until` is a condition or a strategy of
 * its own, edited like the outer one.
 */

import { describe, it, expect, vi } from "vitest";
import { screen } from "@testing-library/react";
import type { Specification } from "@openworkflowspec/sdk";

vi.mock("../../../src/side-panel/forms/ui/combobox", async () => {
  const { createComboboxStub } = await import("../../test-utils/combobox-stub");
  return createComboboxStub();
});

const { LISTEN_STRATEGIES_WORKFLOW } = await import("../../fixtures/workflows");
const { parseFixture } = await import("../../test-utils");
const { renderTaskPanel, panel } = await import("../../test-utils/panel-helpers");
const { validateWorkflow } = await import("../../../src/core/workflowSdk");
const { updateTask } = await import("../../../src/core/workflowEditing");

const model = parseFixture(LISTEN_STRATEGIES_WORKFLOW);
const ONE = "/do/awaitOne";
const UNTIL_STOP = "/do/awaitUntilStop";
const UNTIL_DONE = "/do/awaitUntilDone";
const ALL = "All Event Consumption Strategy";
const ANY = "Any Event Consumption Strategy";

/** The SDK's errors for the workflow with `task` committed at `nodeId`. */
const errorsWith = (nodeId: string, task: unknown) =>
  validateWorkflow(updateTask(model, nodeId, task as Specification.Task));

/** The last option button of that name: the innermost picker's. */
const chooseLast = (user: Parameters<typeof panel.choose>[0], option: string) =>
  user.click(screen.getAllByRole("button", { name: option }).at(-1)!);

describe("choosing a list strategy with no filters", () => {
  it.each([
    [ANY, { any: [] }],
    [ALL, { all: [] }],
  ])("applies %s as an empty list, in one change", async (option, to) => {
    const p = await renderTaskPanel(model, ONE);
    await panel.drillInto(p.user, "To");
    await panel.choose(p.user, option);

    expect(panel.status()).toBe("1 changed");
    await p.user.click(panel.apply());

    expect(p.committedTask()).toEqual({ listen: { to, read: "envelope" } });
    expect(errorsWith(ONE, p.committedTask())).toEqual([]);
  });

  // The key is required, but `[]` satisfies it and choosing the option writes it: nothing to fill.
  it.each([ALL, ANY])("marks %s's list as optional to fill", async (option) => {
    const p = await renderTaskPanel(model, ONE);
    await panel.drillInto(p.user, "To");
    await panel.choose(p.user, option);

    const heading = screen.getByRole("heading", { level: 4, name: /^(all|any)$/ });
    expect(heading.textContent).not.toContain("*");
  });

  // Custom fields live in `with` beside its fixed fields; nothing is written at the map's path.
  it("switches to One with no Custom fields entry", async () => {
    const p = await renderTaskPanel(model, UNTIL_DONE);
    await panel.drillInto(p.user, "To");
    await panel.choose(p.user, "One Event Consumption Strategy");

    expect(panel.row("with")).toHaveAccessibleName("Open with, 0 of 9 set");
    expect(p.form().getValues("listen.to.one.with" as never)).not.toHaveProperty("__custom__");
  });

  it("adds no until of its own", async () => {
    const p = await renderTaskPanel(model, ONE);
    await panel.drillInto(p.user, "To");
    await panel.choose(p.user, ANY);

    expect(p.form().getValues("listen.to.until" as never)).toBe("");
  });
});

describe("until as a strategy", () => {
  it("shows the strategy a task stops on", async () => {
    const p = await renderTaskPanel(model, UNTIL_STOP);
    await panel.drillInto(p.user, "To");
    expect(panel.row("until")).toHaveAccessibleName("Open until, One Event Consumption Strategy");

    await panel.drillInto(p.user, "until", "with");
    expect(screen.getByDisplayValue("com.acme.stop")).toBeInTheDocument();
  });

  it("offers no until inside until", async () => {
    const p = await renderTaskPanel(model, UNTIL_STOP);
    await panel.drillInto(p.user, "To", "until");
    await chooseLast(p.user, ANY);

    expect(panel.chip("until")).toBeNull();
    expect(screen.queryByRole("button", { name: /^Open until/ })).toBeNull();
  });

  it.each([
    [ALL, { all: [] }],
    [ANY, { any: [] }],
  ])("applies a condition switched to %s", async (option, until) => {
    const p = await renderTaskPanel(model, UNTIL_DONE);
    await panel.drillInto(p.user, "To", "until");
    await chooseLast(p.user, option);

    expect(panel.status()).toBe("1 changed");
    await p.user.click(panel.apply());

    expect(p.committedTask()).toEqual({
      listen: { to: { any: [{ with: { type: "com.acme.ping" } }], until } },
    });
    expect(errorsWith(UNTIL_DONE, p.committedTask())).toEqual([]);
  });

  it("applies an edit inside the strategy", async () => {
    const p = await renderTaskPanel(model, UNTIL_STOP);
    await panel.drillInto(p.user, "To", "until", "with");
    const type = screen.getByDisplayValue("com.acme.stop");
    await p.user.clear(type);
    await p.user.type(type, "com.acme.halt");
    await p.user.click(panel.apply());

    expect(p.committedTask()).toEqual({
      listen: {
        to: {
          any: [{ with: { type: "com.acme.ping" } }],
          until: { one: { with: { type: "com.acme.halt" } } },
        },
      },
    });
  });
});
