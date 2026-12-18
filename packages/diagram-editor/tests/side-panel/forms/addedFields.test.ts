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
 * The added-fields store behind "Fields you can add": add, drop (with nested paths), shift after a
 * list entry is removed, and clear.
 */

import { describe, it, expect, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useAddedFields, useAddedFieldsState } from "../../../src/side-panel/forms/addedFields";

function setup() {
  return renderHook(() => useAddedFieldsState());
}

const entries = (map: ReadonlyMap<string, string>) => [...map.entries()];

describe("useAddedFieldsState", () => {
  it("starts empty", () => {
    const { result } = setup();
    expect(result.current.added.size).toBe(0);
  });

  it("add records a path with its label, and re-adding updates the label", () => {
    const { result } = setup();
    act(() => result.current.add("timeout", "Timeout"));
    act(() => result.current.add("output", "Output"));
    act(() => result.current.add("timeout", "Timeout (ISO)"));

    expect(entries(result.current.added)).toEqual([
      ["timeout", "Timeout (ISO)"],
      ["output", "Output"],
    ]);
  });

  it("add never mutates the previous map", () => {
    const { result } = setup();
    const before = result.current.added;
    act(() => result.current.add("timeout", "Timeout"));

    expect(before.size).toBe(0);
    expect(result.current.added).not.toBe(before);
  });

  it("drop removes the path and every path below it, but not siblings sharing a prefix", () => {
    const { result } = setup();
    act(() => {
      result.current.add("output", "Output");
      result.current.add("output.as", "As");
      result.current.add("output.as.x", "X");
      result.current.add("outputs", "Outputs");
      result.current.add("input", "Input");
    });
    act(() => result.current.drop("output"));

    expect([...result.current.added.keys()]).toEqual(["outputs", "input"]);
  });

  it("drop of a path that was never added leaves the store as it was", () => {
    const { result } = setup();
    act(() => result.current.add("output", "Output"));
    act(() => result.current.drop("timeout"));

    expect(entries(result.current.added)).toEqual([["output", "Output"]]);
  });

  it("shift drops the removed entry's paths and renumbers later entries", () => {
    const { result } = setup();
    act(() => {
      result.current.add("listen.to.all.0.correlate", "Correlate");
      result.current.add("listen.to.all.1.correlate", "Correlate");
      result.current.add("listen.to.all.2.with.data", "Data");
      result.current.add("timeout", "Timeout");
    });
    act(() => result.current.shift("listen.to.all", 1));

    expect(entries(result.current.added)).toEqual([
      ["listen.to.all.0.correlate", "Correlate"],
      ["listen.to.all.1.with.data", "Data"],
      ["timeout", "Timeout"],
    ]);
  });

  it("shift of another list leaves the paths alone", () => {
    const { result } = setup();
    act(() => result.current.add("listen.to.all.1.correlate", "Correlate"));
    act(() => result.current.shift("listen.to.any", 0));

    expect([...result.current.added.keys()]).toEqual(["listen.to.all.1.correlate"]);
  });

  it("clear empties the store", () => {
    const { result } = setup();
    act(() => {
      result.current.add("a", "A");
      result.current.add("b", "B");
    });
    act(() => result.current.clear());

    expect(result.current.added.size).toBe(0);
  });

  it("keeps the same actions across renders, and the same value while nothing changes", () => {
    const { result, rerender } = setup();
    const first = result.current;
    rerender();

    expect(result.current).toBe(first);
    act(() => result.current.add("a", "A"));
    expect(result.current.add).toBe(first.add);
    expect(result.current.drop).toBe(first.drop);
    expect(result.current.shift).toBe(first.shift);
  });
});

describe("useAddedFields", () => {
  it("throws outside an EditSessionProvider", () => {
    // React logs the error thrown during render; keep the output clean.
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => renderHook(() => useAddedFields())).toThrow(
      "useAddedFields must be used within an EditSessionProvider",
    );
    spy.mockRestore();
  });
});
