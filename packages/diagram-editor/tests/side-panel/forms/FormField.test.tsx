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
 * FormField and FieldControl on hand-written fields: the row each field kind renders (plain
 * control, inline group, drill row, one-of, ordered map), and read-only text.
 */

import { describe, it, expect, vi } from "vitest";
import * as React from "react";
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type {
  FormFieldDescriptor,
  MapField,
  ObjectField,
  OneOfField,
  OneOfVariant,
  OrderedMapField,
  StringField,
} from "../../../src/core/schemaToFormFields";
import { ROOT_ONE_OF_PATH } from "../../../src/core/schemaToFormFields";
import { useEditSession } from "../../../src/side-panel/EditSession";
import { FormField } from "../../../src/side-panel/forms/FormField";
import {
  TaskFormContext,
  VariantSnapshotsContext,
  type VariantSnapshots,
} from "../../../src/side-panel/forms/taskFormContext";
import {
  DrillContext,
  InlineLevelsContext,
} from "../../../src/side-panel/forms/drill/DrillContext";
import { renderWithProviders } from "../../test-utils/render-helpers";

vi.mock("../../../src/side-panel/forms/ui/combobox", async () => {
  const { createComboboxStub } = await import("../../test-utils/combobox-stub");
  return createComboboxStub();
});

const text = (path: string, label: string, extra: Partial<StringField> = {}): StringField => ({
  kind: "string",
  path,
  label,
  required: false,
  multiline: false,
  isRuntimeExpression: false,
  ...extra,
});

const variant = (label: string, fields: FormFieldDescriptor[], matches = false): OneOfVariant => ({
  label,
  fields,
  matchesData: () => matches,
  constWrites: {},
});

type Options = {
  task?: Record<string, unknown>;
  isReadOnly?: boolean;
  inline?: boolean;
  levelPath?: string;
};

function Harness({
  field,
  task,
  isReadOnly,
  inline,
  levelPath,
}: { field: FormFieldDescriptor } & Required<Omit<Options, "levelPath">> & {
    levelPath: string | undefined;
  }) {
  const session = useEditSession();
  const [snapshots] = React.useState<VariantSnapshots>(() => new Map());
  React.useLayoutEffect(() => {
    session.resetDraft([field], task);
    // Reset once, like a node selection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (session.baselineTask === null) return null;
  return (
    <TaskFormContext.Provider
      value={{ isReadOnly, siblingTaskNames: ["next"], taskData: task, fields: [field] }}
    >
      <VariantSnapshotsContext.Provider value={snapshots}>
        <DrillContext.Provider value={{ open: vi.fn(), announce: vi.fn(), levelPath }}>
          <InlineLevelsContext.Provider value={inline}>
            <FormField field={field} />
          </InlineLevelsContext.Provider>
        </DrillContext.Provider>
      </VariantSnapshotsContext.Provider>
    </TaskFormContext.Provider>
  );
}

async function setup(
  field: FormFieldDescriptor,
  { task = {}, isReadOnly = false, inline = true, levelPath }: Options = {},
) {
  const view = renderWithProviders(
    <Harness
      field={field}
      task={task}
      isReadOnly={isReadOnly}
      inline={inline}
      levelPath={levelPath}
    />,
  );
  await act(async () => {});
  return { ...view, user: userEvent.setup() };
}

const drillRow = (label: string) =>
  screen.queryByRole("button", { name: (name) => name.startsWith(`Open ${label},`) });

describe("FieldControl — dispatch by kind", () => {
  it("a string is a text input tied to its label, with its caption", async () => {
    await setup(text("a.b", "Name", { caption: "Text or expression" }), {
      task: { a: { b: "x" } },
    });
    const input = screen.getByRole("textbox", { name: "Name" });
    expect(input).toHaveAttribute("id", "field-a-b");
    expect(input).toHaveValue("x");
    expect(screen.getByText("Text or expression")).toHaveAttribute("id");
  });

  it("a number is a numeric text input", async () => {
    await setup(
      { kind: "number", path: "count", label: "Count", required: false },
      {
        task: { count: 3 },
      },
    );
    expect(screen.getByLabelText("Count")).toHaveAttribute("inputmode", "numeric");
    expect(screen.getByLabelText("Count")).toHaveValue("3");
  });

  it("a boolean is a switch named by its label, with no id linkage", async () => {
    const { container } = await setup(
      { kind: "boolean", path: "await", label: "Await", required: false },
      { task: { await: true } },
    );
    expect(screen.getByRole("switch", { name: "Await" })).toBeInTheDocument();
    expect(container.querySelector("label[for]")).toBeNull();
  });

  it("an enum is a picker over its options", async () => {
    await setup(
      { kind: "enum", path: "mode", label: "Mode", required: false, options: ["a", "b"] },
      { task: { mode: "b" } },
    );
    expect(screen.getByLabelText("Mode")).toHaveValue("b");
    expect(screen.getByRole("button", { name: "a" })).toBeInTheDocument();
  });

  it("a duration is a text input", async () => {
    await setup(
      { kind: "duration", path: "after", label: "After", required: false },
      {
        task: { after: "PT1S" },
      },
    );
    expect(screen.getByLabelText("After")).toHaveValue("PT1S");
  });

  it("an MCP protocol version is its own control", async () => {
    await setup(
      { kind: "mcp-protocol-version", path: "version", label: "Version", required: false },
      { task: { version: "2025-06-18" } },
    );
    expect(document.getElementById("field-version")).toHaveValue("2025-06-18");
  });

  it("a then field offers the sibling tasks", async () => {
    await setup({ kind: "then", path: "then", label: "then", required: false });
    expect(screen.getByRole("button", { name: "next" })).toBeInTheDocument();
  });

  it("a string list lists its items", async () => {
    await setup(
      { kind: "string-list", path: "args", label: "Args", required: false },
      {
        task: { args: ["x", "y"] },
      },
    );
    expect(
      screen.getAllByRole("textbox").map((input) => (input as HTMLInputElement).value),
    ).toEqual(["x", "y"]);
  });

  it("a JSON field is a structured text editor", async () => {
    await setup(
      { kind: "json", path: "input", label: "Input", required: false, format: "json" },
      {
        task: { input: { a: 1 } },
      },
    );
    expect(document.getElementById("field-input")?.tagName).toBe("TEXTAREA");
  });

  it("read-only shows a text field's value as text, not a control", async () => {
    await setup(text("name", "Name"), { task: { name: "Rex" }, isReadOnly: true });
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getByText("Rex")).toBeInTheDocument();
  });

  it("a child task list lists the tasks it holds", async () => {
    await setup(
      { kind: "child-task-list", path: "do", label: "Do", required: true },
      {
        task: { do: [{ first: { set: { a: 1 } } }, { second: { call: "http" } }] },
      },
    );
    expect(screen.getByText("first")).toBeInTheDocument();
    expect(screen.getByText(/second/)).toBeInTheDocument();
  });

  it("read-only keeps a string list's own view", async () => {
    await setup(
      { kind: "string-list", path: "args", label: "Args", required: false },
      {
        task: { args: ["x"] },
        isReadOnly: true,
      },
    );
    expect(screen.getByText("x")).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).toBeNull();
  });
});

describe("FormField — objects and maps", () => {
  const output: ObjectField = {
    kind: "object",
    path: "output",
    label: "Output",
    required: true,
    description: "What the task outputs",
    children: [text("output.as", "As", { required: true }), text("output.schema", "Schema")],
  };

  it("an inline object is a group under a heading naming it", async () => {
    await setup(output, { task: { output: { as: "x" } } });
    const group = screen.getByRole("region", { name: /Output/ });
    expect(within(group).getByRole("heading", { name: /Output/ })).toBeInTheDocument();
    expect(within(group).getByRole("textbox", { name: "As" })).toHaveValue("x");
    expect(within(group).getByRole("button", { name: "Add Schema" })).toBeInTheDocument();
  });

  it("an object where objects drill is a drill row", async () => {
    await setup(output, { inline: false });
    expect(drillRow("Output")).toBeInTheDocument();
    expect(screen.queryByRole("heading")).toBeNull();
  });

  it("the task's own type object has no heading and lends its help to a lone field", async () => {
    const emit: ObjectField = {
      kind: "object",
      path: "emit",
      label: "Emit",
      required: true,
      description: "The event to emit.",
      children: [text("emit.event", "Event", { required: true })],
    };
    await setup(emit);
    expect(screen.queryByRole("heading")).toBeNull();
    expect(screen.getByRole("button", { name: /Event/ })).toBeInTheDocument();
  });

  it("read-only drops an inline object with nothing set", async () => {
    const { container } = await setup(
      { ...output, required: false },
      { task: { output: {} }, isReadOnly: true },
    );
    expect(container.querySelector("section")).toBeNull();
  });

  it("read-only shows only an inline object's set fields", async () => {
    await setup(output, { task: { output: { schema: "s" } }, isReadOnly: true });
    expect(screen.getByText("s")).toBeInTheDocument();
    expect(screen.queryByText("As")).toBeNull();
  });

  const headers: MapField = { kind: "map", path: "headers", label: "Headers", required: false };

  it("a map where maps drill is a drill row", async () => {
    await setup(headers, { inline: false, task: { headers: { a: "1" } } });
    expect(drillRow("Headers")).toBeInTheDocument();
  });

  it("an inline map is its key-value editor, labelled", async () => {
    await setup(headers, { task: { headers: { a: "1" } } });
    expect(screen.getByLabelText("Entry key")).toHaveValue("a");
    expect(screen.getByText("Headers")).toBeInTheDocument();
  });

  it("a map opened as its own level drops its label (the breadcrumb names it)", async () => {
    await setup(headers, { task: { headers: { a: "1" } }, levelPath: "headers" });
    expect(screen.getByLabelText("Entry key")).toHaveValue("a");
    expect(screen.queryByText("Headers")).toBeNull();
  });
});

describe("FormField — one-ofs", () => {
  const timeout: OneOfField = {
    kind: "one-of",
    path: "timeout",
    label: "Timeout",
    required: false,
    variants: [
      variant(
        "Duration",
        [{ kind: "duration", path: "timeout", label: "Duration", required: false }],
        true,
      ),
      variant("Reference", [text("timeout", "Reference")]),
    ],
  };

  it("a one-of of single values is edited in place, its picker beside the value", async () => {
    await setup(timeout, { task: { timeout: "PT1S" } });
    expect(screen.getByText("Timeout")).toBeInTheDocument();
    expect(document.getElementById("field-timeout")).toHaveValue("PT1S");
    expect(screen.getByRole("button", { name: "Reference" })).toBeInTheDocument();
  });

  const auth: OneOfField = {
    kind: "one-of",
    path: "auth",
    label: "Auth",
    required: false,
    variants: [
      variant(
        "Basic",
        [text("auth.basic.username", "Username"), text("auth.basic.password", "Password")],
        true,
      ),
      variant("Bearer", [text("auth.bearer.token", "Token")]),
    ],
  };

  it("a boolean option is a switch with no label linkage", async () => {
    const flag: OneOfField = {
      kind: "one-of",
      path: "await",
      label: "Await",
      required: false,
      variants: [
        variant(
          "Boolean",
          [{ kind: "boolean", path: "await", label: "Await", required: false }],
          true,
        ),
        variant("Expression", [text("await", "Expression")]),
      ],
    };
    const { container } = await setup(flag, { task: { await: true } });
    expect(screen.getByRole("switch", { name: "Await" })).toBeInTheDocument();
    expect(container.querySelector("label[for]")).toBeNull();
  });

  it("a one-of whose option holds several fields shows its picker, then the fields", async () => {
    await setup(auth, { task: { auth: { basic: { username: "u" } } } });
    expect(screen.getByRole("textbox", { name: "Username" })).toHaveValue("u");
    expect(screen.getByRole("button", { name: "Add Password" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Bearer" })).toBeInTheDocument();
  });

  it("such a one-of is a drill row where one-ofs drill", async () => {
    await setup(auth, { inline: false, task: { auth: { basic: { username: "u" } } } });
    expect(drillRow("Auth")).toBeInTheDocument();
  });

  it("a single-option one-of shows the option's fields with no picker", async () => {
    const single: OneOfField = {
      ...auth,
      variants: [variant("Basic", [text("auth.username", "Username", { required: true })], true)],
    };
    await setup(single, { task: { auth: { username: "u" } } });
    expect(screen.getByRole("textbox", { name: "Username" })).toHaveValue("u");
    expect(screen.queryByRole("button", { name: "Basic" })).toBeNull();
  });

  it("the task's root one-of is labelled as the task's type", async () => {
    const root: OneOfField = {
      kind: "one-of",
      path: ROOT_ONE_OF_PATH,
      label: "Call",
      required: true,
      description: "Not shown for the root",
      variants: [
        variant(
          "HTTP",
          [text("with.endpoint", "Endpoint", { required: true }), text("with.method", "Method")],
          true,
        ),
        variant("gRPC", [text("with.service", "Service", { required: true })]),
      ],
    };
    await setup(root, { task: { with: { endpoint: "e" } } });
    expect(screen.getByText("Type")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Endpoint" })).toHaveValue("e");
  });
});

describe("FormField — other structured kinds", () => {
  it("a section is always a drill row", async () => {
    await setup(
      {
        kind: "section",
        path: "__common__",
        label: "Common",
        required: false,
        children: [text("if", "If")],
      },
      { task: { if: "${ true }" } },
    );
    expect(drillRow("Common fields")).toBeInTheDocument();
  });

  it("an event-filter list stands in place with its entries", async () => {
    await setup(
      {
        kind: "event-filter-list",
        path: "listen.to.any",
        label: "Any",
        required: false,
        itemLabel: "Event Filter",
        itemFields: [text("with.type", "Type")],
      },
      { inline: false, task: { listen: { to: { any: [{ with: { type: "a" } }] } } } },
    );
    expect(drillRow("a")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add Event Filter" })).toBeInTheDocument();
  });

  it("keyed objects list a key input per key", async () => {
    await setup(
      {
        kind: "keyed-objects",
        path: "correlate",
        label: "Correlate",
        required: false,
        itemFields: [text("from", "From", { required: true })],
      },
      { task: { correlate: { id: { from: ".id" } } } },
    );
    expect(screen.getByRole("textbox", { name: "Key" })).toHaveValue("id");
  });
});

describe("FormField — ordered map", () => {
  const cases: OrderedMapField = {
    kind: "ordered-map",
    path: "switch",
    label: "Switch",
    required: true,
    description: "The cases",
    itemFields: [text("when", "When"), text("then", "Then target")],
  };

  it("renders one numbered group per named entry, with a count", async () => {
    await setup(cases, {
      task: { switch: [{ first: { when: "a" } }, { second: { when: "b" } }] },
    });
    expect(screen.getByRole("button", { expanded: true })).toHaveTextContent("2 items");
    const groups = screen.getAllByRole("group");
    expect(groups.map((group) => group.querySelector("legend")?.textContent)).toEqual([
      "1first",
      "2second",
    ]);
    expect(within(groups[1]!).getByRole("textbox", { name: "When" })).toHaveValue("b");
  });

  it("an entry whose value isn't an object still has its group, with empty fields", async () => {
    await setup(cases, { task: { switch: [{ only: "text" }] } });
    const [group] = screen.getAllByRole("group");
    expect(group!.querySelector("legend")?.textContent).toBe("1only");
    expect(within(group!).getByRole("textbox", { name: "When" })).toHaveValue("");
  });

  it("skips entries that aren't a named object", async () => {
    await setup(cases, { task: { switch: [{ only: {} }, "text", {}, null] } });
    expect(screen.getByRole("button", { expanded: true })).toHaveTextContent("1 item");
    expect(screen.getAllByRole("group")).toHaveLength(1);
  });

  it("collapses and expands its entries", async () => {
    const { user } = await setup(cases, { task: { switch: [{ only: { when: "a" } }] } });
    const toggle = screen.getByRole("button", { expanded: true });
    expect(toggle).toHaveAttribute("aria-expanded", "true");

    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("group")).toBeNull();

    await user.click(toggle);
    expect(screen.getAllByRole("group")).toHaveLength(1);
  });

  it("read-only shows only each entry's set fields, and nothing without entries", async () => {
    await setup(cases, {
      task: { switch: [{ only: { when: "a" } }] },
      isReadOnly: true,
    });
    expect(screen.getByText("a")).toBeInTheDocument();
    expect(screen.queryByText("Then target")).toBeNull();
  });

  it("read-only renders nothing when there is no entry", async () => {
    const { container } = await setup(cases, { task: { switch: [] }, isReadOnly: true });
    expect(container.querySelector(".dec-form-ordered-map")).toBeNull();
  });
});
