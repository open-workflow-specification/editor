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
import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  ROOT_ONE_OF_PATH,
  type FormFieldDescriptor,
  type OneOfField,
  type OneOfVariant,
} from "../../../src/core/schemaToFormFields";
import { getNestedValue, setNestedPath } from "../../../src/core/taskDraft";
import { SENTINEL_SELF_KEY, sentinelPath } from "../../../src/side-panel/forms/sentinels";
import {
  VariantSnapshotsContext,
  changesDiscriminator,
  collectSelectedVariants,
  collectShownLeafKinds,
  computeSentinelDefaults,
  dropSnapshotsBelow,
  filterReadOnlyFields,
  selectedVariantIndex,
  switchVariant,
  useVariantSnapshots,
  variantSnapshotKey,
  type VariantSnapshots,
} from "../../../src/side-panel/forms/taskFormContext";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function str(path: string, isRuntimeExpression = false): FormFieldDescriptor {
  return {
    kind: "string",
    path,
    label: path,
    required: false,
    multiline: false,
    isRuntimeExpression,
  };
}

function variant(
  label: string,
  fields: FormFieldDescriptor[],
  constWrites: Record<string, unknown> = {},
  matches = false,
): OneOfVariant {
  return { label, fields, matchesData: () => matches, constWrites };
}

function oneOf(path: string, variants: OneOfVariant[]): OneOfField {
  return { kind: "one-of", path, label: path, required: false, variants };
}

type SwitchForm = Parameters<typeof switchVariant>[0]["form"];

type SetCall = { path: string; value: unknown; dirty: boolean | undefined };

/** A minimal form over a nested value object that records every `setValue`. */
function fakeForm(initial: Record<string, unknown>) {
  const values: Record<string, unknown> = structuredClone(initial);
  const calls: SetCall[] = [];
  const clearErrors = vi.fn<(paths: string[]) => void>();
  return {
    values,
    calls,
    clearErrors,
    // Only the overloads switchVariant uses are implemented.
    form: {
      getValues: () => values,
      setValue: (path: string, value: unknown, options?: { shouldDirty?: boolean }) => {
        calls.push({ path, value, dirty: options?.shouldDirty });
        setNestedPath(values, path, value);
      },
      clearErrors,
    } as unknown as SwitchForm,
  };
}

// The call task's root one-of: HTTP and gRPC write different `call` constants;
// "Http (expr)" shares HTTP's constant but types `endpoint` as an expression.
const http = variant("Http", [str("endpoint"), str("method")], { call: "http" });
const grpc = variant("Grpc", [str("service"), str("method")], { call: "grpc" });
const httpExpr = variant("Http (expr)", [str("endpoint", true)], { call: "http" });
const httpPlain = variant("Http (plain)", [str("endpoint")], { call: "http" });
const callField = oneOf(ROOT_ONE_OF_PATH, [http, grpc, httpExpr, httpPlain]);

// ---------------------------------------------------------------------------
// switchVariant
// ---------------------------------------------------------------------------

describe("switchVariant", () => {
  it("clears the old option's values and writes the new constant when the discriminator changes", () => {
    const { form, values, clearErrors } = fakeForm({
      call: "http",
      endpoint: "https://x",
      method: "get",
    });
    const snapshots: VariantSnapshots = new Map();

    switchVariant({ field: callField, from: 0, to: 1, form, snapshots });

    expect(getNestedValue(values, sentinelPath(ROOT_ONE_OF_PATH))).toBe("Grpc");
    expect(values.call).toBe("grpc");
    // `method` is shared by name, but a new discriminator means nothing carries over.
    expect(values.method).toBe("");
    expect(values.service).toBe("");
    expect(values.endpoint).toBeUndefined();
    expect(clearErrors).toHaveBeenCalledWith(["endpoint", "method"]);
    // The HTTP values are parked for a switch back.
    expect(snapshots.get(variantSnapshotKey(callField))?.get(0)).toEqual({
      endpoint: "https://x",
      method: "get",
    });
  });

  it("restores the parked values when switching back", () => {
    const { form, values } = fakeForm({ call: "http", endpoint: "https://x", method: "get" });
    const snapshots: VariantSnapshots = new Map();

    switchVariant({ field: callField, from: 0, to: 1, form, snapshots });
    setNestedPath(values, "service", "svc");
    switchVariant({ field: callField, from: 1, to: 0, form, snapshots });

    expect(values).toMatchObject({ call: "http", endpoint: "https://x", method: "get" });
    expect(values.service).toBeUndefined();
  });

  it("restores the deepest paths first so a parent value is written last", () => {
    const field = oneOf("with", [variant("A", [str("with.a")]), variant("B", [str("with.b")])]);
    const snapshots: VariantSnapshots = new Map([
      [variantSnapshotKey(field), new Map([[1, { with: { b: "whole" }, "with.b": "deep" }]])],
    ]);
    const { form, calls } = fakeForm({ with: { a: "1" } });

    switchVariant({ field, from: 0, to: 1, form, snapshots });

    const restoredOrder = calls.filter((c) => c.dirty === true).map((c) => c.path);
    expect(restoredOrder.indexOf("with.b")).toBeLessThan(restoredOrder.indexOf("with"));
  });

  it("keeps a shared path of the same kind and resets one whose kind changes", () => {
    const keep = fakeForm({ call: "http", endpoint: "https://x", method: "get" });
    switchVariant({ field: callField, from: 0, to: 3, form: keep.form, snapshots: null });
    expect(keep.values.endpoint).toBe("https://x");
    // `method` exists only in the old option.
    expect(keep.values.method).toBeUndefined();

    const reset = fakeForm({ call: "http", endpoint: "https://x" });
    switchVariant({ field: callField, from: 0, to: 2, form: reset.form, snapshots: null });
    expect(reset.values.endpoint).toBe("");
  });

  it("clears every old path and records an empty label for an unknown target", () => {
    const { form, values } = fakeForm({ call: "http", endpoint: "https://x", method: "get" });

    switchVariant({ field: callField, from: 0, to: 99, form, snapshots: null });

    expect(getNestedValue(values, sentinelPath(ROOT_ONE_OF_PATH))).toBe("");
    expect(values.endpoint).toBeUndefined();
    expect(values.method).toBeUndefined();
    expect(values.call).toBe("http");
  });

  it("saves nothing and clears no errors for an unknown source", () => {
    const { form, values, clearErrors } = fakeForm({});
    const snapshots: VariantSnapshots = new Map();

    switchVariant({ field: callField, from: -1, to: 1, form, snapshots });

    expect(snapshots.get(variantSnapshotKey(callField))?.size).toBe(0);
    expect(values).toMatchObject({ call: "grpc", service: "", method: "" });
    expect(clearErrors).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// Small helpers around variants
// ---------------------------------------------------------------------------

describe("changesDiscriminator", () => {
  it("is false when either side is missing", () => {
    expect(changesDiscriminator(undefined, grpc)).toBe(false);
    expect(changesDiscriminator(http, undefined)).toBe(false);
  });

  it("compares the constant writes", () => {
    expect(changesDiscriminator(http, grpc)).toBe(true);
    expect(changesDiscriminator(http, httpExpr)).toBe(false);
  });
});

describe("dropSnapshotsBelow", () => {
  it("drops only one-ofs strictly below the path", () => {
    const at = oneOf("auth", [variant("A", [])]);
    const below = oneOf("auth.basic", [variant("B", [])]);
    const elsewhere = oneOf("other", [variant("C", [])]);
    const snapshots: VariantSnapshots = new Map(
      [at, below, elsewhere].map((f) => [variantSnapshotKey(f), new Map()]),
    );

    dropSnapshotsBelow(snapshots, "auth");

    expect([...snapshots.keys()]).toEqual([variantSnapshotKey(at), variantSnapshotKey(elsewhere)]);
  });
});

describe("selectedVariantIndex", () => {
  const field = oneOf("with", [variant("A", []), variant("B", [], {}, true)]);

  it("ignores a sentinel naming no known option and falls back to the data match", () => {
    expect(selectedVariantIndex(field, "Ghost", { with: {} })).toBe(1);
  });

  it("falls back to the first option when nothing matches", () => {
    expect(selectedVariantIndex(oneOf("with", [variant("A", [])]), "", {})).toBe(0);
  });
});

describe("useVariantSnapshots", () => {
  it("throws outside a TaskForm", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => renderHook(() => useVariantSnapshots())).toThrow(
      "useVariantSnapshots must be used within a TaskForm",
    );
    vi.restoreAllMocks();
  });

  it("returns the provided snapshots", () => {
    const snapshots: VariantSnapshots = new Map();
    const wrapper = ({ children }: { children: React.ReactNode }) =>
      React.createElement(VariantSnapshotsContext.Provider, { value: snapshots }, children);

    const { result } = renderHook(() => useVariantSnapshots(), { wrapper });

    expect(result.current).toBe(snapshots);
  });
});

// ---------------------------------------------------------------------------
// collectSelectedVariants
// ---------------------------------------------------------------------------

describe("collectSelectedVariants", () => {
  // An auth policy: a Reference/Policy selector and, inside Policy, a Basic/Bearer selector at
  // the same path (so both read the same sentinel).
  const basic = variant("Basic", [str("auth.basic.username")]);
  const bearer = variant("Bearer", [str("auth.bearer.token")]);
  const scheme = oneOf("auth", [basic, bearer]);
  const nestedElsewhere = oneOf("auth.use", [variant("X", [])]);
  const reference = variant("Reference", [str("auth.use"), nestedElsewhere]);
  const policy = variant("Policy", [scheme]);
  const authField = oneOf("auth", [reference, policy]);

  it("records the selected option and walks into it", () => {
    const result = collectSelectedVariants([authField], {
      [sentinelPath("auth")]: "Reference",
      [sentinelPath("auth.use")]: "X",
    });

    expect(result.get("auth")?.variant).toBe(reference);
    expect(result.get("auth.use")?.variant.label).toBe("X");
  });

  it("falls back to a same-path nested one-of when the label names no outer option", () => {
    const result = collectSelectedVariants([authField], { [sentinelPath("auth")]: "Bearer" });

    expect(result.get("auth")).toEqual({ field: scheme, variant: bearer });
    // One-ofs at other paths inside unselected options are skipped.
    expect(result.has("auth.use")).toBe(false);
  });

  it("records nothing when no option matches at any level", () => {
    expect(collectSelectedVariants([authField], {}).size).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// One-ofs with no options and empty lists
// ---------------------------------------------------------------------------

describe("one-of with no options", () => {
  const empty = oneOf("with", []);

  it("contributes no leaves to the shown kinds", () => {
    expect(collectShownLeafKinds([empty, str("name")], {}).size).toBe(1);
  });

  it("is shown read-only when the task has a value at its path", () => {
    expect(filterReadOnlyFields([empty], { with: { a: 1 } })).toEqual([empty]);
  });

  it("gets an empty sentinel default", () => {
    expect(computeSentinelDefaults([empty], {})).toEqual({ with: { [SENTINEL_SELF_KEY]: "" } });
  });
});

describe("filterReadOnlyFields: event-filter lists", () => {
  const list: FormFieldDescriptor = {
    kind: "event-filter-list",
    path: "listen.to.any",
    label: "Any",
    required: false,
    itemFields: [],
    itemLabel: "Event Filter",
  };

  it.each([
    ["an empty list", []],
    ["a non-array value", { a: 1 }],
  ])("hides %s", (_label, value) => {
    expect(filterReadOnlyFields([list], { listen: { to: { any: value } } })).toEqual([]);
  });

  it("shows a list with entries", () => {
    expect(filterReadOnlyFields([list], { listen: { to: { any: [{}] } } })).toEqual([list]);
  });
});

describe("computeSentinelDefaults: live labels", () => {
  const field = oneOf("with", [variant("A", [], {}, false), variant("B", [], {}, true)]);
  const labelOf = (data: Record<string, unknown>, live: Record<string, string>) =>
    (computeSentinelDefaults([field], data, live).with as Record<string, string>)[
      SENTINEL_SELF_KEY
    ];

  it("drops a live label of an unknown option and follows the data", () => {
    expect(labelOf({ with: { x: 1 } }, { with: "Ghost" })).toBe("B");
  });

  it("drops a live label whose option no longer fits the data", () => {
    expect(labelOf({ with: { x: 1 } }, { with: "A" })).toBe("B");
  });

  it("keeps a live label while the task has no value there", () => {
    expect(labelOf({}, { with: "A" })).toBe("A");
  });
});
