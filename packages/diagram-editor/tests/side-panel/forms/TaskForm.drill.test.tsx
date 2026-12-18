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

import { describe, expect, it, vi } from "vitest";
import { act, screen } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type { Specification } from "@openworkflowspec/sdk";
import { TaskForm } from "../../../src/side-panel/forms/TaskForm";
import { EditFormFooter } from "../../../src/side-panel/EditFormFooter";
import { getNestedValue } from "../../../src/core/taskDraft";
import { COMMON_FIELDS_WORKFLOW } from "../../fixtures/workflows";
import { renderWithProviders, FormSpy, type FormRef } from "../../test-utils/render-helpers";
import { nodeAt, parseFixture } from "../../test-utils/workflow-helpers";
import { applyButton } from "../../test-utils";
import { leaveLevel, openCommonFields, openLevel } from "../../test-utils/drill-helpers";

const model = parseFixture(COMMON_FIELDS_WORKFLOW);
const PREPARE = "/do/prepare";
const FETCH = "/do/fetch";
const BARE = "/do/bare";
const EMPTY_METADATA = "/do/emptyMetadata";

function form(id: string) {
  const node = nodeAt(model, id);
  return (
    <TaskForm
      nodeType={node.type!}
      task={node.data.task!}
      nodeId={id}
      taskReference={node.data.taskReference}
    />
  );
}

function renderPanel(id = PREPARE, isReadOnly = false) {
  const commitWorkflow = vi.fn();
  const formRef: FormRef = { current: null };
  const utils = renderWithProviders(
    <>
      {form(id)}
      <EditFormFooter node={nodeAt(model, id)} />
      <FormSpy formRef={formRef} />
    </>,
    { isReadOnly, contentFormat: "yaml", model, commitWorkflow },
  );
  return { ...utils, commitWorkflow, formRef, user: userEvent.setup() };
}

const row = () => screen.queryByRole("button", { name: /^Open Common fields/ });
const back = () => screen.queryByRole("button", { name: "Up one level" });
const outputRow = () => screen.queryByRole("button", { name: /^Open output,/ });
const outputAs = () => screen.getByDisplayValue("${ .greeting }");

/** Common fields › output, where `output.as` is edited. */
async function openOutput(user: UserEvent) {
  await openCommonFields(user);
  await openLevel(user, "output");
}

describe("TaskForm drill-in", () => {
  it("shows Common fields as one row with how many are set", () => {
    renderPanel();
    expect(row()).toHaveAccessibleName("Open Common fields, 3 of 6 set");
    expect(screen.queryByDisplayValue("${ .greeting }")).not.toBeInTheDocument();
  });

  it("opens the fields as their own level, focusing the way back", async () => {
    const { user } = renderPanel();
    await openCommonFields(user);

    expect(outputRow()).toHaveAccessibleName("Open output, 1 of 2 set");
    expect(row()).not.toBeInTheDocument();
    expect(back()).toHaveFocus();
  });

  it("drills into an object below the top level, one level at a time", async () => {
    const { user } = renderPanel();
    await openOutput(user);

    expect(outputAs()).toBeInTheDocument();
    expect(outputRow()).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Common fields" })).toBeInTheDocument();
    expect(back()).toHaveFocus();

    await leaveLevel(user);
    expect(outputRow()).toHaveFocus();
  });

  it.each([
    ["the back button", leaveLevel],
    [
      "the top-level crumb",
      (user: UserEvent) => user.click(screen.getByRole("button", { name: "Top level of prepare" })),
    ],
  ])("returns to the top with %s, focusing the row", async (_name, goUp) => {
    const { user } = renderPanel();
    await openCommonFields(user);
    await goUp(user);

    expect(back()).not.toBeInTheDocument();
    expect(row()).toHaveFocus();
  });

  it("rolls an unapplied change up every row above it, agreeing with the footer", async () => {
    const { user } = renderPanel();
    await openOutput(user);
    await user.type(outputAs(), "x");
    await leaveLevel(user);

    expect(outputRow()).toHaveAccessibleName("Open output, 1 of 2 set, 1 changed");
    await leaveLevel(user);
    expect(row()).toHaveAccessibleName("Open Common fields, 3 of 6 set, 1 changed");
    expect(screen.getByRole("status")).toHaveTextContent("1 changed");
  });

  it("commits an edit made inside, and stays on the level after Apply", async () => {
    const { user, commitWorkflow } = renderPanel();
    await openOutput(user);
    const input = outputAs();
    await user.clear(input);
    await user.type(input, "changed");
    await user.click(applyButton());

    expect(back()).toBeInTheDocument();
    const committed = commitWorkflow.mock.calls[0]![0] as Specification.Workflow;
    const first = (committed.do as unknown as Record<string, unknown>[])[0]!;
    expect(getNestedValue(first, "prepare.output.as")).toBe("changed");
  });

  it("shows an error under the section on the row", () => {
    const { formRef } = renderPanel();
    act(() => formRef.current!.setError("output.as", { type: "manual", message: "bad" }));
    expect(row()).toHaveAccessibleName("Open Common fields, 3 of 6 set, 1 error");
  });

  it("returns to the root and clears the announcement when another node is selected", async () => {
    const { user, rerender, container } = renderPanel();
    await openCommonFields(user);
    rerender(form(FETCH));

    expect(back()).not.toBeInTheDocument();
    expect(row()).toHaveAccessibleName("Open Common fields, 1 of 6 set");
    // Left as "Common fields", opening the same level on the new node would announce nothing.
    expect(container.querySelector('[aria-live="polite"]')).toHaveTextContent(/^$/);
  });

  it("holds a call task's common fields, hoisted out of its variants", async () => {
    const { user } = renderPanel(FETCH);
    await openCommonFields(user);
    expect(screen.getByRole("button", { name: /^Open input,/ })).toHaveAccessibleName(
      "Open input, 1 of 2 set",
    );
  });

  // Read-only counts only the set fields: the unset ones are neither shown nor addable.
  it("shows the same row in read-only, and opens a level holding only the set fields", async () => {
    const { user } = renderPanel(PREPARE, true);
    expect(row()).toHaveAccessibleName("Open Common fields, 3 fields");
    expect(screen.queryByText("${ .greeting }")).not.toBeInTheDocument();

    await openCommonFields(user);
    expect(outputRow()).toHaveAccessibleName("Open output, 1 field");
    expect(screen.queryByRole("button", { name: /^Open export,/ })).not.toBeInTheDocument();

    await openLevel(user, "output");
    // Read-only shows the value as text, not in an input.
    expect(screen.getByText("${ .greeting }")).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("shows a lone set object inline in read-only, rather than behind another row", async () => {
    const { user } = renderPanel(FETCH, true);
    await openCommonFields(user);
    // Only `input` is set, so the level would otherwise be a single drill row.
    expect(screen.queryByRole("button", { name: /^Open input,/ })).not.toBeInTheDocument();
    expect(screen.getByText("${ .orders }")).toBeInTheDocument();
  });

  it("counts in read-only exactly what the opened level will show", async () => {
    // `metadata` is a YAML/JSON value: `{}` is a value it holds, shown like any other.
    const { user } = renderPanel(EMPTY_METADATA, true);
    expect(row()).toHaveAccessibleName("Open Common fields, 1 field");

    await openCommonFields(user);
    expect(screen.getByText("{}")).toBeInTheDocument();
  });

  it("renders no row in read-only when none of the common fields is set", () => {
    renderPanel(BARE, true);
    expect(row()).not.toBeInTheDocument();
  });

  describe("maps", () => {
    const headersRow = () => screen.queryByRole("button", { name: /^Open Headers,/ });

    it("keeps a map at the task's top level inline", () => {
      renderPanel(PREPARE);
      expect(screen.getByDisplayValue("greeting")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /^Open set,/ })).not.toBeInTheDocument();
    });

    it.each([false, true])(
      "drills a map below an inline object, counting its entries (read-only %s)",
      (isReadOnly) => {
        renderPanel(FETCH, isReadOnly);
        expect(headersRow()).toHaveAccessibleName("Open Headers, 2 entries");
        expect(screen.queryByText("application/json")).not.toBeInTheDocument();
      },
    );

    it("edits the map on its own level, rolling the change up and committing it", async () => {
      const { user, commitWorkflow } = renderPanel(FETCH);
      await openLevel(user, "Headers");
      expect(back()).toHaveFocus();
      const accept = screen.getByDisplayValue("application/json");
      await user.clear(accept);
      await user.type(accept, "text/plain");
      await leaveLevel(user);

      expect(headersRow()).toHaveAccessibleName("Open Headers, 2 entries, 1 changed");
      expect(headersRow()).toHaveFocus();
      expect(screen.getByRole("status")).toHaveTextContent("1 changed");

      await user.click(applyButton());
      const committed = commitWorkflow.mock.calls[0]![0] as Specification.Workflow;
      const fetch = (committed.do as unknown as Record<string, unknown>[])[1]!;
      expect(getNestedValue(fetch, "fetch.with.headers")).toEqual({
        accept: "text/plain",
        "x-trace": "on",
      });
    });

    it("names the map's level after its one-of, not the variant, in the breadcrumb", async () => {
      const { user } = renderPanel(FETCH);
      await openLevel(user, "Headers");
      const trail = screen.getByRole("navigation", { name: "Field path" });
      expect(trail).toHaveTextContent("Headers");
      expect(trail).not.toHaveTextContent("key-value");
    });

    it("counts a removed entry once it is deleted", async () => {
      const { user } = renderPanel(FETCH);
      await openLevel(user, "Headers");
      await user.click(screen.getAllByRole("button", { name: "Delete entry" })[0]!);
      await leaveLevel(user);

      expect(headersRow()).toHaveAccessibleName("Open Headers, 1 entry, 1 changed");
    });

    it("shows the entries as text on the map's level in read-only", async () => {
      const { user } = renderPanel(FETCH, true);
      await openLevel(user, "Headers");
      expect(screen.getByText("application/json")).toBeInTheDocument();
    });

    // Typed one character at a time, so the key is renamed h > he > … > hello, each rename
    // leaving the previous key behind as `undefined`.
    async function addEntry(user: UserEvent) {
      await user.click(screen.getByRole("button", { name: "Add property" }));
      await user.type(keyInputs().at(-1)!, "hello");
      await user.type(screen.getAllByRole("textbox", { name: "Entry value" }).at(-1)!, "bob");
    }
    const keyInputs = () => screen.getAllByRole("textbox", { name: "Entry key" });
    const keys = () => keyInputs().map((input) => (input as HTMLInputElement).value);

    it("rebuilds an inline map on return without the keys a rename left behind", async () => {
      const { user } = renderPanel();
      await addEntry(user);
      await openCommonFields(user);
      await leaveLevel(user);

      expect(keys()).toEqual(["greeting", "hello"]);
    });

    it("rebuilds a drilled map on reopening without the keys a rename left behind", async () => {
      const { user } = renderPanel(FETCH);
      await openLevel(user, "Headers");
      await addEntry(user);
      await leaveLevel(user);
      expect(headersRow()).toHaveAccessibleName("Open Headers, 3 entries, 1 changed");

      await openLevel(user, "Headers");
      expect(keys()).toEqual(["accept", "x-trace", "hello"]);
    });

    describe("keys another entry has", () => {
      const headers = (formRef: FormRef) => formRef.current!.getValues("with.headers");

      async function addHeader(user: UserEvent, key: string, value: string) {
        await user.click(screen.getByRole("button", { name: "Add property" }));
        await user.type(keyInputs().at(-1)!, key);
        await user.type(screen.getAllByRole("textbox", { name: "Entry value" }).at(-1)!, value);
      }

      // Typed one character at a time, `accept-language` passes through `accept`.
      it("keeps the entry whose key a new key passes through on the way", async () => {
        const { user, formRef } = renderPanel(FETCH);
        await openLevel(user, "Headers");
        await addHeader(user, "accept-language", "en");
        await leaveLevel(user);
        await openLevel(user, "Headers");

        expect(keys()).toEqual(["accept", "x-trace", "accept-language"]);
        expect(headers(formRef)).toMatchObject({
          accept: "application/json",
          "accept-language": "en",
        });
      });

      it("overwrites the earlier entry's value when its key is typed again", async () => {
        const { user, formRef } = renderPanel(FETCH);
        await openLevel(user, "Headers");
        await addHeader(user, "accept", "text/plain");
        expect(headers(formRef)).toMatchObject({ accept: "text/plain" });
      });

      it("gives the key back to the earlier entry when the later one is deleted", async () => {
        const { user, formRef } = renderPanel(FETCH);
        await openLevel(user, "Headers");
        await addHeader(user, "accept", "text/plain");
        await user.click(screen.getAllByRole("button", { name: "Delete entry" }).at(-1)!);

        expect(headers(formRef)).toMatchObject({ accept: "application/json" });
      });

      // Every object inherits `toString`, so a check that sees inherited keys never clears it.
      it.each([
        {
          name: "deleted",
          leave: (user: UserEvent) =>
            user.click(screen.getAllByRole("button", { name: "Delete entry" }).at(-1)!),
          expected: ["accept", "x-trace"],
        },
        {
          name: "renamed",
          leave: (user: UserEvent) => user.type(keyInputs().at(-1)!, "{Backspace}"),
          expected: ["accept", "x-trace", "toStrin"],
        },
      ])(
        "clears a key named like an inherited property when it is $name",
        async ({ leave, expected }) => {
          const { user, formRef } = renderPanel(FETCH);
          await openLevel(user, "Headers");
          await addHeader(user, "toString", "x");
          await leave(user);

          expect(
            Object.getOwnPropertyDescriptor(headers(formRef), "toString")?.value,
          ).toBeUndefined();
          await leaveLevel(user);
          await openLevel(user, "Headers");
          expect(keys()).toEqual(expected);
        },
      );

      it("keeps a number typed into a map of strings as text", async () => {
        const { user, formRef } = renderPanel(FETCH);
        await openLevel(user, "Headers");
        await addHeader(user, "x-retries", "3");
        expect(headers(formRef)).toMatchObject({ "x-retries": "3" });
      });

      it("still reads a number typed into an open map as a number", async () => {
        const { user, formRef } = renderPanel(PREPARE);
        await addHeader(user, "count", "3");
        expect(formRef.current!.getValues("set")).toMatchObject({ count: 3 });
      });

      // The stored rows still describe the committed value, so only the remove can retire them.
      it("forgets a blank entry when the map is removed and added back", async () => {
        const { user } = renderPanel(FETCH);
        await openLevel(user, "Headers");
        await user.click(screen.getByRole("button", { name: "Add property" }));
        await leaveLevel(user);
        await user.click(screen.getByRole("button", { name: "Remove Headers" }));
        await user.click(screen.getByRole("button", { name: "Add Headers" }));

        expect(keys()).toEqual(["accept", "x-trace"]);
      });
    });
  });
});
