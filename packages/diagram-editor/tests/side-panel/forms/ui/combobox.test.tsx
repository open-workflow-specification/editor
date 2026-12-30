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
 * The editor's own combobox wrapper over Base UI, rendered for real (no stub). The popup portals
 * into `.dec-root`, looked up when the content first renders, so the root is in the document
 * before rendering.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as React from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxCollection,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxInput,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
  ComboboxSeparator,
  ComboboxTrigger,
  ComboboxValue,
  useComboboxAnchor,
} from "../../../../src/side-panel/forms/ui/combobox";

let root: HTMLDivElement;

beforeEach(() => {
  root = document.body.appendChild(document.createElement("div"));
  root.className = "dec-root";
});

afterEach(() => {
  root.remove();
});

const FRUITS = ["apple", "pear", "plum"];

function Single({
  value = "",
  onValueChange = () => {},
  disabled = false,
  items = FRUITS,
  showClear = false,
  showTrigger = true,
}: {
  value?: string;
  onValueChange?: (value: string | null) => void;
  disabled?: boolean;
  items?: string[];
  showClear?: boolean;
  showTrigger?: boolean;
}) {
  return (
    <Combobox value={value} onValueChange={onValueChange} disabled={disabled}>
      <ComboboxInput
        aria-label="Fruit"
        readOnly
        value={value || "—"}
        disabled={disabled}
        showClear={showClear}
        showTrigger={showTrigger}
      />
      <ComboboxContent>
        <ComboboxList>
          {items.map((item) => (
            <ComboboxItem key={item} value={item}>
              {item}
            </ComboboxItem>
          ))}
        </ComboboxList>
        <ComboboxEmpty>No options</ComboboxEmpty>
      </ComboboxContent>
    </Combobox>
  );
}

function renderInRoot(ui: React.ReactElement) {
  return render(ui, { container: root });
}

describe("combobox: opening and closing", () => {
  it("starts closed and opens a listbox portalled into .dec-root on click", async () => {
    const user = userEvent.setup();
    renderInRoot(<Single />);
    const input = screen.getByRole("combobox", { name: "Fruit" });
    expect(input).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();

    await user.click(input);

    const listbox = await screen.findByRole("listbox");
    expect(input).toHaveAttribute("aria-expanded", "true");
    expect(root).toContainElement(listbox);
    expect(
      within(listbox)
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(FRUITS);
  });

  it("closes when the input is clicked again", async () => {
    const user = userEvent.setup();
    renderInRoot(<Single />);
    const input = screen.getByRole("combobox");

    await user.click(input);
    await screen.findByRole("listbox");
    await user.click(input);

    await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeInTheDocument());
  });

  it("closes on Escape without changing the value", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    renderInRoot(<Single onValueChange={onValueChange} />);

    await user.click(screen.getByRole("combobox"));
    await screen.findByRole("listbox");
    await user.keyboard("{Escape}");

    await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeInTheDocument());
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("marks the current value's option as selected", async () => {
    const user = userEvent.setup();
    renderInRoot(<Single value="pear" />);

    await user.click(screen.getByRole("combobox"));

    expect(await screen.findByRole("option", { name: "pear" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByRole("option", { name: "apple" })).toHaveAttribute("aria-selected", "false");
  });
});

describe("combobox: selecting", () => {
  it("reports the clicked option and closes", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    renderInRoot(<Single onValueChange={onValueChange} />);

    await user.click(screen.getByRole("combobox"));
    await user.click(await screen.findByRole("option", { name: "pear" }));

    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange.mock.calls[0]?.[0]).toBe("pear");
    await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeInTheDocument());
  });

  it("opens with ArrowDown and selects the highlighted option with Enter", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    renderInRoot(<Single onValueChange={onValueChange} />);

    screen.getByRole("combobox").focus();
    await user.keyboard("{ArrowDown}");
    await screen.findByRole("listbox");
    await user.keyboard("{ArrowDown}");
    const highlightedOption = screen
      .getAllByRole("option")
      .find((option) => option.hasAttribute("data-highlighted"));
    expect(highlightedOption).toBeDefined();
    const highlightedValue = highlightedOption!.textContent;
    await user.keyboard("{Enter}");

    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange.mock.calls[0]?.[0]).toBe(highlightedValue);
  });
});

describe("combobox: clearing", () => {
  it("hides the clear button unless asked for", () => {
    const { container } = renderInRoot(<Single value="pear" />);
    expect(container.querySelector('[data-slot="combobox-clear"]')).toBeNull();
  });

  it("clears the value with the clear button", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const { container } = renderInRoot(
      <Single value="pear" showClear onValueChange={onValueChange} />,
    );

    const clear = container.querySelector<HTMLElement>('[data-slot="combobox-clear"]');
    expect(clear).not.toBeNull();
    await user.click(clear!);

    expect(onValueChange).toHaveBeenCalled();
    expect(onValueChange.mock.calls.at(-1)?.[0]).toBeNull();
  });
});

describe("combobox: disabled", () => {
  it("disables the input and does not open", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    renderInRoot(<Single disabled onValueChange={onValueChange} />);
    const input = screen.getByRole("combobox");

    expect(input).toBeDisabled();
    await user.click(input);
    await user.keyboard("{ArrowDown}");

    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe("combobox: empty list", () => {
  it("shows the empty message and no options", async () => {
    const user = userEvent.setup();
    renderInRoot(<Single items={[]} />);

    await user.click(screen.getByRole("combobox"));

    await waitFor(() => expect(screen.getByText("No options")).toBeInTheDocument());
    expect(screen.queryAllByRole("option")).toHaveLength(0);
  });
});

describe("combobox: input decorations", () => {
  it("shows the chevron by default and hides it with showTrigger={false}", () => {
    const { container, rerender } = renderInRoot(<Single />);
    const wrap = container.querySelector('[data-slot="combobox-input-wrap"]')!;
    expect(wrap.querySelector("svg.lucide-chevron-down")).not.toBeNull();

    rerender(<Single showTrigger={false} />);
    expect(wrap.querySelector("svg.lucide-chevron-down")).toBeNull();
  });
});

describe("combobox: groups, labels, separators and collections", () => {
  type Group = { value: string; items: string[] };
  const groups: Group[] = [
    { value: "Fruit", items: ["apple", "pear"] },
    { value: "Veg", items: ["leek"] },
  ];

  it("renders grouped options under their labels and selects from a group", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    renderInRoot(
      <Combobox items={groups} onValueChange={onValueChange}>
        <ComboboxInput aria-label="Food" />
        <ComboboxContent>
          <ComboboxList>
            {(group: Group) => (
              <React.Fragment key={group.value}>
                <ComboboxGroup items={group.items}>
                  <ComboboxLabel>{group.value}</ComboboxLabel>
                  <ComboboxCollection>
                    {(item: string) => (
                      <ComboboxItem key={item} value={item}>
                        {item}
                      </ComboboxItem>
                    )}
                  </ComboboxCollection>
                </ComboboxGroup>
                <ComboboxSeparator />
              </React.Fragment>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>,
    );

    await user.click(screen.getByRole("combobox"));

    const fruit = await screen.findByRole("group", { name: "Fruit" });
    expect(
      within(fruit)
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["apple", "pear"]);
    expect(screen.getByRole("group", { name: "Veg" })).toBeInTheDocument();
    expect(root.querySelectorAll('[data-slot="combobox-separator"]')).toHaveLength(2);

    await user.click(within(fruit).getByRole("option", { name: "pear" }));
    expect(onValueChange.mock.calls[0]?.[0]).toBe("pear");
  });

  it("filters the options as the user types", async () => {
    const user = userEvent.setup();
    renderInRoot(
      <Combobox items={FRUITS}>
        <ComboboxInput aria-label="Fruit" />
        <ComboboxContent>
          <ComboboxEmpty>No options</ComboboxEmpty>
          <ComboboxList>
            {(item: string) => (
              <ComboboxItem key={item} value={item}>
                {item}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>,
    );

    await user.type(screen.getByRole("combobox"), "plu");
    await waitFor(() =>
      expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["plum"]),
    );

    await user.type(screen.getByRole("combobox"), "x");
    await waitFor(() => expect(screen.queryAllByRole("option")).toHaveLength(0));
    expect(await screen.findByText("No options")).toBeInTheDocument();
  });
});

describe("combobox: trigger and value", () => {
  it("opens from a standalone trigger and shows the chosen value", async () => {
    const user = userEvent.setup();
    function Picker() {
      const [value, setValue] = React.useState<string | null>("apple");
      return (
        <Combobox items={FRUITS} value={value} onValueChange={setValue}>
          <ComboboxTrigger aria-label="Pick fruit">
            <ComboboxValue />
          </ComboboxTrigger>
          <ComboboxContent>
            <ComboboxList>
              {(item: string) => (
                <ComboboxItem key={item} value={item}>
                  {item}
                </ComboboxItem>
              )}
            </ComboboxList>
          </ComboboxContent>
        </Combobox>
      );
    }
    renderInRoot(<Picker />);
    const trigger = screen.getByRole("combobox", { name: "Pick fruit" });
    expect(trigger).toHaveTextContent("apple");

    await user.click(trigger);
    await user.click(await screen.findByRole("option", { name: "plum" }));

    await waitFor(() => expect(trigger).toHaveTextContent("plum"));
  });
});

describe("combobox: chips (multiple)", () => {
  function Multi({ onValueChange }: { onValueChange: (value: string[]) => void }) {
    const anchor = useComboboxAnchor();
    const [value, setValue] = React.useState<string[]>(["apple"]);
    return (
      <Combobox
        items={FRUITS}
        multiple
        value={value}
        onValueChange={(next: string[]) => {
          setValue(next);
          onValueChange(next);
        }}
      >
        <ComboboxChips ref={anchor}>
          <ComboboxValue>
            {(selected: string[]) =>
              selected.map((item) => <ComboboxChip key={item}>{item}</ComboboxChip>)
            }
          </ComboboxValue>
          <ComboboxChipsInput aria-label="Fruits" />
        </ComboboxChips>
        <ComboboxContent anchor={anchor}>
          <ComboboxList>
            {(item: string) => (
              <ComboboxItem key={item} value={item}>
                {item}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    );
  }

  it("adds a chip per selected option and removes one with its remove button", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const { container } = renderInRoot(<Multi onValueChange={onValueChange} />);
    const chips = () =>
      [...container.querySelectorAll('[data-slot="combobox-chip"]')].map((c) => c.textContent);
    expect(chips()).toEqual(["apple"]);

    await user.click(screen.getByRole("combobox", { name: "Fruits" }));
    await user.click(await screen.findByRole("option", { name: "pear" }));
    expect(onValueChange).toHaveBeenLastCalledWith(["apple", "pear"]);
    expect(chips()).toEqual(["apple", "pear"]);

    const remove = container.querySelector<HTMLElement>('[data-slot="combobox-chip-remove"]')!;
    await user.click(remove);
    expect(onValueChange).toHaveBeenLastCalledWith(["pear"]);
    expect(chips()).toEqual(["pear"]);
  });

  it("marks the popup as anchored to the chips", async () => {
    const user = userEvent.setup();
    renderInRoot(<Multi onValueChange={() => {}} />);
    await user.click(screen.getByRole("combobox", { name: "Fruits" }));
    const popup = (await screen.findByRole("listbox")).closest('[data-slot="combobox-content"]');
    expect(popup).toHaveAttribute("data-chips", "true");
  });

  it("hides the remove button with showRemove={false}", () => {
    const { container } = renderInRoot(
      <Combobox items={FRUITS} multiple defaultValue={["plum"]}>
        <ComboboxChips>
          <ComboboxChip showRemove={false}>plum</ComboboxChip>
          <ComboboxChipsInput aria-label="Fruits" />
        </ComboboxChips>
      </Combobox>,
    );
    expect(container.querySelector('[data-slot="combobox-chip"]')).toHaveTextContent("plum");
    expect(container.querySelector('[data-slot="combobox-chip-remove"]')).toBeNull();
  });
});
