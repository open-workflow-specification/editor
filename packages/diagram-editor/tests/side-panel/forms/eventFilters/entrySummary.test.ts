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
 * What an event filter's row says: its first identifying value as title, the others as detail,
 * and how many of its own fields are set.
 */

import { describe, it, expect } from "vitest";
import type { EventFilterListField } from "../../../../src/core/schemaToFormFields";
import { entrySummary } from "../../../../src/side-panel/forms/eventFilters/entrySummary";

const list: EventFilterListField = {
  kind: "event-filter-list",
  path: "listen.to.all",
  label: "All",
  required: false,
  itemLabel: "Event Filter",
  itemFields: [
    {
      kind: "object",
      path: "with",
      label: "With",
      required: true,
      children: [
        {
          kind: "string",
          path: "with.type",
          label: "Type",
          required: false,
          multiline: false,
          isRuntimeExpression: false,
        },
        {
          kind: "string",
          path: "with.source",
          label: "Source",
          required: false,
          multiline: false,
          isRuntimeExpression: false,
        },
      ],
    },
    {
      kind: "keyed-objects",
      path: "correlate",
      label: "Correlate",
      required: false,
      itemFields: [],
    },
  ],
};

describe("entrySummary", () => {
  it("takes the type as title and the source as detail", () => {
    expect(entrySummary(list, { with: { type: "order.created", source: "/shop" } })).toEqual({
      title: "order.created",
      detail: ["/shop"],
      setCount: 1,
    });
  });

  it("promotes the source to title when there is no type", () => {
    expect(entrySummary(list, { with: { source: "/shop" } })).toEqual({
      title: "/shop",
      detail: [],
      setCount: 1,
    });
  });

  it("skips empty strings and non-scalar values", () => {
    const summary = entrySummary(list, { with: { type: "", source: { uri: "/shop" } } });
    expect(summary.title).toBeUndefined();
    expect(summary.detail).toEqual([]);
  });

  it("stringifies numbers and booleans", () => {
    expect(entrySummary(list, { with: { type: 7, source: false } })).toMatchObject({
      title: "7",
      detail: ["false"],
    });
  });

  it("has no title for an empty entry, and counts no field", () => {
    expect(entrySummary(list, {})).toEqual({ detail: [], setCount: 0 });
  });

  it.each([[undefined], [null], ["text"], [[{ with: { type: "x" } }]]])(
    "treats a non-object entry (%j) as empty",
    (entry) => {
      expect(entrySummary(list, entry)).toEqual({ detail: [], setCount: 0 });
    },
  );

  it("counts each of the entry's set top-level fields", () => {
    const summary = entrySummary(list, {
      with: { type: "a" },
      correlate: { orderId: { from: ".id" } },
    });
    expect(summary.setCount).toBe(2);
  });
});
