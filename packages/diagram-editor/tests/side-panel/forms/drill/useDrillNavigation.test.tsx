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
 * Drill navigation on hand-written fields: which level is open, its fields and trail, where focus
 * lands after opening or leaving a level, and what happens when an open level disappears.
 */

import { describe, it, expect } from "vitest";
import * as React from "react";
import { act, render, screen } from "@testing-library/react";
import { I18nProvider } from "@openworkflowspec/i18n";
import { en } from "../../../../src/i18n/locales/en";
import {
  COMMON_FIELDS_PATH,
  type EventFilterListField,
  type FormFieldDescriptor,
  type MapField,
  type ObjectField,
  type OneOfField,
  type OneOfVariant,
  type SectionField,
  type StringField,
} from "../../../../src/core/schemaToFormFields";
import {
  useDrillNavigation,
  type DrillNavigation,
  type DrillNavigationOptions,
} from "../../../../src/side-panel/forms/drill/useDrillNavigation";
import type { VariantSelector } from "../../../../src/side-panel/forms/drill/drill";

const text = (path: string, label: string): StringField => ({
  kind: "string",
  path,
  label,
  required: false,
  multiline: false,
  isRuntimeExpression: false,
});

const output: ObjectField = {
  kind: "object",
  path: "output",
  label: "Output",
  required: false,
  children: [text("output.as", "As"), text("output.schema", "Schema")],
};
const common: SectionField = {
  kind: "section",
  path: COMMON_FIELDS_PATH,
  label: "Common",
  required: false,
  children: [output, text("if", "If")],
};
const withObject: ObjectField = {
  kind: "object",
  path: "with",
  label: "With",
  required: false,
  atLeastOne: true,
  children: [text("with.a", "A"), text("with.b", "B")],
};
const basic: ObjectField = {
  kind: "object",
  path: "auth.basic",
  label: "Basic",
  required: false,
  children: [text("auth.basic.username", "Username"), text("auth.basic.password", "Password")],
};
const basicVariant: OneOfVariant = {
  label: "Basic",
  fields: [basic, text("auth.use", "Use")],
  matchesData: () => true,
  constWrites: {},
};
const bearerVariant: OneOfVariant = {
  label: "Bearer",
  fields: [text("auth.bearer.token", "Token")],
  matchesData: () => false,
  constWrites: {},
  atLeastOne: true,
};
const auth: OneOfField = {
  kind: "one-of",
  path: "auth",
  label: "Auth",
  required: false,
  variants: [basicVariant, bearerVariant],
};
const headers: MapField = { kind: "map", path: "headers", label: "Headers", required: false };
const events: EventFilterListField = {
  kind: "event-filter-list",
  path: "listen.to.all",
  label: "All",
  required: false,
  itemLabel: "Event Filter",
  itemFields: [text("with.type", "Type"), text("with.source", "Source")],
};

const FIELDS: FormFieldDescriptor[] = [common, withObject, auth, headers, events];

const selectFirst: VariantSelector = (field) => field.variants[0];
const selectSecond: VariantSelector = (field) => field.variants[1];

type Nav = { current: DrillNavigation | null };

/** A form like TaskForm's: a back button on a level, one focusable row per field. */
function Harness({ navRef, ...options }: DrillNavigationOptions & { navRef: Nav }) {
  const nav = useDrillNavigation(options);
  React.useLayoutEffect(() => {
    navRef.current = nav;
  });
  return (
    <form ref={nav.formRef}>
      {nav.trail.length > 0 && (
        <button type="button" data-drill-back>
          Back
        </button>
      )}
      <div className="dec-task-form-fields">
        {nav.levelFields.map((field) => (
          <button key={field.path} type="button" data-drill-path={field.path}>
            {field.label}
          </button>
        ))}
      </div>
    </form>
  );
}

function setup(overrides: Partial<DrillNavigationOptions> = {}) {
  const navRef: Nav = { current: null };
  const options: DrillNavigationOptions = {
    fields: FIELDS,
    nodeId: "/do/getPet",
    isReadOnly: false,
    task: {},
    selectVariant: selectFirst,
    ...overrides,
  };
  const ui = (next: Partial<DrillNavigationOptions> = {}) => (
    <I18nProvider locale="en" dictionaries={{ en }}>
      <Harness navRef={navRef} {...options} {...next} />
    </I18nProvider>
  );
  const result = render(ui());
  const nav = () => navRef.current!;
  return {
    nav,
    rerender: (next: Partial<DrillNavigationOptions>) => result.rerender(ui(next)),
    open: (path: string, label: string, focus?: "back" | "first") =>
      act(() => nav().drill.open(path, label, focus === undefined ? undefined : { focus })),
    goTo: (depth: number) => act(() => nav().goTo(depth)),
  };
}

const paths = (fields: readonly FormFieldDescriptor[]) => fields.map((field) => field.path);

describe("useDrillNavigation", () => {
  it("starts at the task's top level", () => {
    const { nav } = setup();
    expect(nav().trail).toEqual([]);
    expect(nav().levelFields).toBe(FIELDS);
    expect(nav().drill.levelPath).toBeUndefined();
    expect(nav().inlineLevels).toBe(true);
    expect(nav().levelOneOf).toBeUndefined();
    expect(nav().levelNeedsAtLeastOne).toBe(false);
    expect(nav().announcement).toBe("");
    expect(nav().taskName).toBe("getPet");
  });

  it("has no task name without a node", () => {
    const { nav } = setup({ nodeId: undefined });
    expect(nav().taskName).toBe("");
  });

  it("opening a level shows its fields, names it, announces it and focuses Back", () => {
    const { nav, open } = setup();
    open(COMMON_FIELDS_PATH, "Common fields");

    expect(nav().trail).toEqual(["Common fields"]);
    expect(paths(nav().levelFields)).toEqual(["output", "if"]);
    expect(nav().drill.levelPath).toBe(COMMON_FIELDS_PATH);
    expect(nav().announcement).toBe("Common fields");
    expect(nav().inlineLevels).toBe(false);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Back" }));
  });

  it("opening with focus 'first' focuses the first thing to fill on the level", () => {
    const { open } = setup();
    open("with", "With", "first");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "A" }));
  });

  it("opens nested levels, the trail naming each by its own label", () => {
    const { nav, open } = setup();
    open(COMMON_FIELDS_PATH, "Common fields");
    open("output", "Output");

    expect(nav().trail).toEqual(["Common fields", "Output"]);
    expect(paths(nav().levelFields)).toEqual(["output.as", "output.schema"]);
  });

  it("going back focuses the row the closed level was opened from and announces the parent", () => {
    const { nav, open, goTo } = setup();
    open(COMMON_FIELDS_PATH, "Common fields");
    open("output", "Output");

    goTo(1);
    expect(nav().trail).toEqual(["Common fields"]);
    expect(nav().announcement).toBe("Common fields");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Output" }));

    goTo(0);
    expect(nav().trail).toEqual([]);
    expect(nav().announcement).toBe("getPet");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Common" }));
  });

  it("goTo a depth with no open level does nothing", () => {
    const { nav, open, goTo } = setup();
    open("with", "With");
    goTo(3);
    expect(nav().trail).toEqual(["With"]);
  });

  it("drops to the nearest level that still exists when the variant changes", () => {
    const { nav, open, rerender } = setup();
    open("auth", "Auth");
    open("auth.basic", "Basic");
    expect(nav().trail).toEqual(["Auth", "Basic"]);

    rerender({ selectVariant: selectSecond });
    expect(nav().trail).toEqual(["Auth"]);
    expect(paths(nav().levelFields)).toEqual(["auth.bearer.token"]);
  });

  it("returns to the top level when the open level's field is gone", () => {
    const { nav, open, rerender } = setup();
    open("with", "With");
    rerender({ fields: [common] });

    expect(nav().trail).toEqual([]);
    expect(paths(nav().levelFields)).toEqual([COMMON_FIELDS_PATH]);
  });

  it("an opened one-of exposes its picker field and the chosen option's needs", () => {
    const { nav, open, rerender } = setup();
    open("auth", "Auth");
    expect(nav().levelOneOf).toBe(auth);
    expect(nav().levelNeedsAtLeastOne).toBe(false);

    rerender({ selectVariant: selectSecond });
    expect(nav().levelNeedsAtLeastOne).toBe(true);
    // A level with a single field shows its objects and maps inline.
    expect(nav().inlineLevels).toBe(true);
  });

  it("an object that needs at least one field says so", () => {
    const { nav, open } = setup();
    open("with", "With");
    expect(nav().levelNeedsAtLeastOne).toBe(true);
    expect(nav().levelOneOf).toBeUndefined();
  });

  it("a map's level is its own editor, shown inline", () => {
    const { nav, open } = setup();
    open("headers", "Headers");
    expect(nav().levelFields).toEqual([headers]);
    expect(nav().inlineLevels).toBe(true);
  });

  it("a list entry's level uses the label it was opened with and lays out inline", () => {
    const { nav, open } = setup();
    open("listen.to.all.1", "Event Filter 2");

    expect(nav().trail).toEqual(["Event Filter 2"]);
    expect(paths(nav().levelFields)).toEqual([
      "listen.to.all.1.with.type",
      "listen.to.all.1.with.source",
    ]);
    expect(nav().inlineLevels).toBe(true);
  });

  it("read-only filters the open level's fields against the task", () => {
    const { nav, open } = setup({ isReadOnly: true, task: { with: { b: "x" } } });
    open("with", "With");
    expect(paths(nav().levelFields)).toEqual(["with.b"]);
    // One field shown: laid out inline, as the edit form would with one field.
    expect(nav().inlineLevels).toBe(true);
  });

  it("another node starts again at its top level, with no announcement", () => {
    const { nav, open, rerender } = setup();
    open("with", "With");
    rerender({ nodeId: "/do/other" });

    expect(nav().trail).toEqual([]);
    expect(nav().announcement).toBe("");
    expect(nav().taskName).toBe("other");
  });

  it("announce sets the live region text", () => {
    const { nav } = setup();
    act(() => nav().drill.announce("Added Timeout"));
    expect(nav().announcement).toBe("Added Timeout");
  });
});
