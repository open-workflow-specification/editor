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
 * An event-filter list on its own: one drill row per entry, adding an entry (which opens it), and
 * removing one (renumbering every store keyed by the entries after it).
 */

import { describe, it, expect, vi } from "vitest";
import * as React from "react";
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type {
  EventFilterListField as EventFilterListDescriptor,
  StringField,
} from "../../../../src/core/schemaToFormFields";
import { useEditSession } from "../../../../src/side-panel/EditSession";
import { useAddedFields, type AddedFields } from "../../../../src/side-panel/forms/addedFields";
import { EventFilterListField } from "../../../../src/side-panel/forms/eventFilters/EventFilterListField";
import {
  TaskFormContext,
  VariantSnapshotsContext,
  type VariantSnapshots,
} from "../../../../src/side-panel/forms/taskFormContext";
import {
  DrillContext,
  type DrillContextValue,
} from "../../../../src/side-panel/forms/drill/DrillContext";
import {
  INNER_TEXT_KEY,
  MAP_ROWS_KEY,
  SENTINEL_KEY,
} from "../../../../src/side-panel/forms/sentinels";
import { renderWithProviders } from "../../../test-utils/render-helpers";

const text = (path: string, label: string): StringField => ({
  kind: "string",
  path,
  label,
  required: false,
  multiline: false,
  isRuntimeExpression: false,
});

const LIST: EventFilterListDescriptor = {
  kind: "event-filter-list",
  path: "listen.to.all",
  label: "All",
  required: true,
  description: "Events to wait for",
  itemLabel: "Event Filter",
  itemFields: [text("with.type", "Type"), text("with.source", "Source")],
};

type Session = ReturnType<typeof useEditSession>;
type HarnessRef = { current: { session: Session; added: AddedFields } | null };

function Harness({
  task,
  isReadOnly,
  drill,
  revalidateIfAttempted,
  snapshots,
  harnessRef,
}: {
  task: Record<string, unknown>;
  isReadOnly: boolean;
  drill: DrillContextValue;
  revalidateIfAttempted: () => void;
  snapshots: VariantSnapshots;
  harnessRef: HarnessRef;
}) {
  const session = useEditSession();
  const added = useAddedFields();
  React.useLayoutEffect(() => {
    harnessRef.current = { session, added };
  });
  React.useLayoutEffect(() => {
    session.resetDraft([LIST], task);
    // Reset once, like a node selection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (session.baselineTask === null) return null;
  return (
    <TaskFormContext.Provider
      value={{ isReadOnly, siblingTaskNames: [], taskData: task, revalidateIfAttempted }}
    >
      <VariantSnapshotsContext.Provider value={snapshots}>
        <DrillContext.Provider value={drill}>
          <EventFilterListField field={LIST} />
        </DrillContext.Provider>
      </VariantSnapshotsContext.Provider>
    </TaskFormContext.Provider>
  );
}

async function setup(entries: unknown, { isReadOnly = false } = {}) {
  const task = { listen: { to: { all: entries } } };
  const drill = { open: vi.fn(), announce: vi.fn(), levelPath: undefined };
  const revalidateIfAttempted = vi.fn();
  const snapshots: VariantSnapshots = new Map();
  const harnessRef: HarnessRef = { current: null };
  const view = renderWithProviders(
    <Harness
      task={task}
      isReadOnly={isReadOnly}
      drill={drill}
      revalidateIfAttempted={revalidateIfAttempted}
      snapshots={snapshots}
      harnessRef={harnessRef}
    />,
  );
  await act(async () => {});
  return {
    ...view,
    user: userEvent.setup(),
    drill,
    revalidateIfAttempted,
    snapshots,
    form: () => harnessRef.current!.session.form,
    added: () => harnessRef.current!.added,
  };
}

/** Each entry row's accessible name, in order. */
const rowNames = () =>
  [...document.querySelectorAll<HTMLElement>("[data-drill-path]")].map((row) =>
    row.getAttribute("aria-label"),
  );

const TWO = [{ with: { type: "order.created", source: "/shop" } }, { with: {} }];

describe("EventFilterListField", () => {
  it("names the list in a heading with no required mark", async () => {
    await setup(TWO);
    const heading = screen.getByRole("heading", { name: /All/ });
    expect(heading.textContent).not.toContain("*");
  });

  it("shows one row per entry, titled by its first identifying value", async () => {
    await setup(TWO);
    expect(rowNames()).toEqual(["Open order.created, /shop", "Open Event Filter 2, 0 fields"]);
    expect(screen.getByRole("button", { name: "Remove order.created" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove Event Filter 2" })).toBeInTheDocument();
  });

  it("opens an entry from its row, by path and label", async () => {
    const { user, drill } = await setup(TWO);
    await user.click(screen.getByRole("button", { name: "Open order.created, /shop" }));
    expect(drill.open).toHaveBeenCalledWith("listen.to.all.0", "order.created");
  });

  it("adds an empty entry and opens it, focusing the first thing to fill", async () => {
    const { user, drill, form } = await setup(TWO);
    await user.click(screen.getByRole("button", { name: "Add Event Filter" }));

    expect(form().getValues("listen.to.all")).toHaveLength(3);
    expect(drill.open).toHaveBeenCalledWith("listen.to.all.2", "Event Filter 3", {
      focus: "first",
    });
    expect(rowNames()[2]).toBe("Open Event Filter 3, 0 fields, Changed");
  });

  it("marks an edited entry as changed, and only that one", async () => {
    const { form } = await setup(TWO);
    act(() =>
      form().setValue("listen.to.all.1.with.type" as never, "paid" as never, { shouldDirty: true }),
    );
    expect(rowNames()).toEqual(["Open order.created, /shop", "Open paid, 1 field, Changed"]);
  });

  it("removing an entry never marks the ones after it as changed", async () => {
    const { user } = await setup([{ with: { type: "a" } }, { with: { type: "b" } }]);
    await user.click(screen.getByRole("button", { name: "Remove a" }));
    expect(rowNames()).toEqual(["Open b, 1 field"]);
  });

  it("removing an entry renumbers the option choices, texts, map rows and added fields after it", async () => {
    const entries = [{ with: { type: "a" } }, { with: { type: "b" } }, { with: { type: "c" } }];
    const { user, form, added, snapshots, revalidateIfAttempted } = await setup(entries);
    act(() => {
      form().setValue(
        `${SENTINEL_KEY}.listen.to.all` as never,
        { 0: "x", 1: "y", 2: "z" } as never,
      );
      form().setValue(`${INNER_TEXT_KEY}.listen.to.all` as never, { 2: "text of c" } as never);
      form().setValue(MAP_ROWS_KEY, {
        "listen.to.all.1.with": [{ key: "k", value: 1 }],
        "listen.to.all.2.with": [{ key: "m", value: 2 }],
      });
      added().add("listen.to.all.1.correlate", "Correlate");
      added().add("listen.to.all.2.correlate", "Correlate");
      form().setError("listen.to.all", { type: "schema", message: "Bad" });
    });
    snapshots.set("listen.to.all.2.with\u0000A\u0000B", new Map([[0, { a: 1 }]]));

    await user.click(screen.getByRole("button", { name: "Remove b" }));

    expect(form().getValues("listen.to.all")).toEqual([entries[0], entries[2]]);
    expect(form().getValues(`${SENTINEL_KEY}.listen.to.all`)).toEqual({ 0: "x", 1: "z" });
    expect(form().getValues(`${INNER_TEXT_KEY}.listen.to.all`)).toEqual({ 1: "text of c" });
    expect(form().getValues(MAP_ROWS_KEY)).toEqual({
      "listen.to.all.1.with": [{ key: "m", value: 2 }],
    });
    expect([...added().added.keys()]).toEqual(["listen.to.all.1.correlate"]);
    expect(snapshots.size).toBe(0);
    expect(form().getFieldState("listen.to.all").error).toBeUndefined();
    expect(revalidateIfAttempted).toHaveBeenCalledOnce();
  });

  it("shows no rows when the list holds no array", async () => {
    await setup(undefined);
    expect(rowNames()).toEqual([]);
    expect(screen.getByRole("button", { name: "Add Event Filter" })).toBeInTheDocument();
  });
});

describe("EventFilterListField — read-only", () => {
  it("shows the committed entries with no remove or add button", async () => {
    await setup(TWO, { isReadOnly: true });
    expect(rowNames()).toEqual(["Open order.created, /shop", "Open Event Filter 2, 0 fields"]);
    expect(screen.queryByRole("button", { name: /^Remove/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Add Event Filter" })).toBeNull();
  });

  it("shows nothing but the heading when the list holds no array", async () => {
    const { container } = await setup("not a list", { isReadOnly: true });
    expect(container.querySelector(".dec-form-entry-list")).toBeNull();
    expect(screen.getByRole("heading", { name: /All/ })).toBeInTheDocument();
  });
});
