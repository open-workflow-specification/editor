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
import { act, fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import type { Specification } from "@openworkflowspec/sdk";
import { EditFormFooter } from "../../src/side-panel/EditFormFooter";
import { TaskForm } from "../../src/side-panel/forms/TaskForm";
import { nodeAt, panel, parseFixture, renderTaskPanel } from "../test-utils";
import { renderWithProviders } from "../test-utils/render-helpers";

vi.mock("../../src/side-panel/forms/ui/combobox", async () => {
  const { createComboboxStub } = await import("../test-utils/combobox-stub");
  return createComboboxStub();
});

// A set task's data is user data: any keys, any values, nested objects included.
const TASK_ID = "/do/setData";
const setWorkflow = (set: unknown) =>
  parseFixture({
    document: { dsl: "1.1.0", namespace: "test", name: "set-task", version: "1.0.0" },
    do: [{ setData: { set } }],
  });

const valueInputs = () =>
  screen.getAllByRole("textbox", { name: "Entry value" }) as HTMLInputElement[];

describe("set task", () => {
  describe("typing a value", () => {
    it.each([
      ["a decimal", "1.05", 1.05],
      ["a trailing zero", "1.50", 1.5],
      ["an object with spaces", '{{"k": 1}', { k: 1 }],
      ["an array with spaces", "[[1, 2]", [1, 2]],
    ])("keeps %s as typed and commits its value", async (_, keys, committed) => {
      const p = await renderTaskPanel(setWorkflow({ a: 1 }), TASK_ID);
      await p.user.clear(valueInputs()[0]!);
      await p.user.type(valueInputs()[0]!, keys);

      expect(valueInputs()[0]!.value).toBe(keys.replaceAll("[[", "[").replaceAll("{{", "{"));
      await p.user.click(panel.apply());
      expect(p.committedTask()).toEqual({ set: { a: committed } });
    });

    it("keeps the typed text when the key is renamed", async () => {
      const p = await renderTaskPanel(setWorkflow({ a: 1 }), TASK_ID);
      await p.user.clear(valueInputs()[0]!);
      await p.user.type(valueInputs()[0]!, "1.0");
      await p.user.type(screen.getByRole("textbox", { name: "Entry key" }), "b");

      expect(valueInputs()[0]!.value).toBe("1.0");
    });
  });

  describe("null", () => {
    it("shows a committed null as null", async () => {
      await renderTaskPanel(setWorkflow({ a: null }), TASK_ID);
      expect(valueInputs()[0]!.value).toBe("null");
    });

    it("commits a typed null as a value, not a cleared entry", async () => {
      const p = await renderTaskPanel(setWorkflow({ a: 1 }), TASK_ID);
      await p.user.clear(valueInputs()[0]!);
      await p.user.type(valueInputs()[0]!, "null");

      expect(valueInputs()[0]!.value).toBe("null");
      await p.user.click(panel.apply());
      expect(p.committedTask()).toEqual({ set: { a: null } });
    });

    it("shows null in read-only", async () => {
      await renderTaskPanel(setWorkflow({ a: null }), TASK_ID, { isReadOnly: true });
      expect(screen.getByText("null")).toBeInTheDocument();
    });
  });

  describe("an object value is one value", () => {
    it.each([
      ["removes a property", '{"n":"x"}', { n: "x" }],
      ["removes one and edits another", '{"n":"y"}', { n: "y" }],
      ["replaces it with a list", "[1]", [1]],
    ])("%s", async (_, text, committed) => {
      const p = await renderTaskPanel(setWorkflow({ user: { n: "x", m: 2 }, keep: 1 }), TASK_ID);
      fireEvent.change(valueInputs()[0]!, { target: { value: text } });

      expect(panel.status()).toBe("1 changed");
      await p.user.click(panel.apply());
      expect(p.committedTask()).toEqual({ set: { user: committed, keep: 1 } });
    });
  });

  // The node's type is refreshed only after the diagram's layout; the model's task type is current.
  it("commits through the model's task type when the node's type is stale", async () => {
    const model = setWorkflow({ a: 1 });
    const node = nodeAt(model, TASK_ID);
    const commitWorkflow = vi.fn();
    renderWithProviders(
      <>
        <TaskForm
          nodeType="set"
          task={node.data.task!}
          nodeId={TASK_ID}
          taskReference={node.data.taskReference}
        />
        <EditFormFooter node={{ ...node, type: "call" }} />
      </>,
      { isReadOnly: false, contentFormat: "yaml", model, commitWorkflow },
    );
    const user = userEvent.setup();
    await act(async () => {});

    await user.clear(valueInputs()[0]!);
    await user.type(valueInputs()[0]!, "2");
    await user.click(panel.apply());

    const committed = nodeAt(commitWorkflow.mock.lastCall![0] as Specification.Workflow, TASK_ID);
    expect(committed.data.task).toEqual({ set: { a: 2 } });
  });

  it("commits an empty map when switched from a string, so the schema reports it", async () => {
    const p = await renderTaskPanel(setWorkflow("${ .data }"), TASK_ID);
    await panel.choose(p.user, "key-value");
    await p.user.click(panel.apply());

    expect(screen.getByText("must NOT have fewer than 1 properties")).toBeInTheDocument();
    await p.user.click(screen.getByRole("button", { name: "Apply anyway" }));
    expect(p.committedTask()).toEqual({ set: {} });
  });
});
