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

import { describe, expect, it } from "vitest";
import {
  unflattenValues,
  applyDirtyValues,
  flattenTask,
  setNestedPath,
} from "../../src/core/taskDraft";
import { switchCase } from "../test-utils";
import { ROOT_ONE_OF_PATH } from "../../src/core";
import { ADD_FIELDS_WORKFLOW, SET_EXAMPLE_WORKFLOW } from "../fixtures/workflows";

describe("unflattenValues", () => {
  it.each(["__proto__.polluted", "a.__proto__.polluted", "a.prototype.x", "constructor.x"])(
    "skips the unsafe path %s without polluting prototypes",
    (path) => {
      expect(unflattenValues({ [path]: "x", call: "http" })).toEqual({ call: "http" });
      expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
    },
  );

  it("keeps keys that only resemble unsafe names", () => {
    expect(unflattenValues({ "a.Constructor": "x" })).toEqual({ a: { Constructor: "x" } });
  });

  it("reconstructs a single-level object", () => {
    expect(unflattenValues({ call: "http" })).toEqual({ call: "http" });
  });

  it("reconstructs nested dot-notation paths", () => {
    expect(unflattenValues({ "for.each": "${items}", "for.in": "${data}" })).toEqual({
      for: { each: "${items}", in: "${data}" },
    });
  });

  it("handles deeply nested paths", () => {
    expect(unflattenValues({ "call.http.endpoint": "https://example.com" })).toEqual({
      call: { http: { endpoint: "https://example.com" } },
    });
  });

  it("omits empty-string values", () => {
    expect(unflattenValues({ call: "http", "with.method": "" })).toEqual({ call: "http" });
  });

  it("keeps null values: a map entry can hold one, callers drop the nulls that clear a field", () => {
    expect(unflattenValues({ "set.a": 1, "set.b": null })).toEqual({ set: { a: 1, b: null } });
  });

  it("replaces a null that a deeper path runs through", () => {
    expect(unflattenValues({ "set.a": null, "set.a.b": 1 })).toEqual({ set: { a: { b: 1 } } });
  });

  it("omits undefined values", () => {
    expect(unflattenValues({ call: "http", "with.method": undefined })).toEqual({ call: "http" });
  });

  it("preserves number and boolean values", () => {
    expect(unflattenValues({ "with.retries": 3, "with.redirect": false })).toEqual({
      with: { retries: 3, redirect: false },
    });
  });

  it("preserves arrays at their path", () => {
    const items = [{ step1: {} }];
    expect(unflattenValues({ do: items })).toEqual({ do: items });
  });

  it("returns an empty object for an empty input", () => {
    expect(unflattenValues({})).toEqual({});
  });
});

describe("applyDirtyValues", () => {
  const base = { set: { startEvent: "${x}" } };

  it("returns a clone of the original when nothing is dirty", () => {
    const allValues = { "set.startEvent": "${x}", "output.schema.document": "" };
    const result = applyDirtyValues(base, allValues, new Set());
    expect(result).toEqual(base);
    // must be a clone, not the same reference
    expect(result).not.toBe(base);
  });

  it("applies a dirty scalar value onto the clone", () => {
    const allValues = { "set.startEvent": "${newValue}", "output.schema.document": "" };
    const result = applyDirtyValues(base, allValues, new Set(["set.startEvent"]));
    expect(result).toEqual({ set: { startEvent: "${newValue}" } });
  });

  it("does not inject optional sections that are untouched", () => {
    // Even though allValues contains these paths, they are not dirty
    const allValues = {
      "set.startEvent": "${x}",
      "output.as": "",
      "output.schema.document": "",
      "input.schema.document": "",
    };
    const result = applyDirtyValues(base, allValues, new Set(["set.startEvent"]));
    expect(result).toEqual({ set: { startEvent: "${x}" } });
    expect(result).not.toHaveProperty("output");
    expect(result).not.toHaveProperty("input");
  });

  it("removes a field when the user clears it (dirty + empty value)", () => {
    const original = { set: { startEvent: "${x}" }, if: "some-condition" };
    const allValues = { "set.startEvent": "${x}", if: "" };
    const result = applyDirtyValues(original, allValues, new Set(["if"]));
    expect(result).toEqual({ set: { startEvent: "${x}" } });
  });

  it("removes a nested field and cleans up empty parents", () => {
    const original = { set: { startEvent: "${x}" }, output: { as: "${.result}" } };
    const allValues = { "set.startEvent": "${x}", "output.as": "" };
    const result = applyDirtyValues(original, allValues, new Set(["output.as"]));
    expect(result).toEqual({ set: { startEvent: "${x}" } });
    expect(result).not.toHaveProperty("output");
  });

  it("applies a dirty map field (KeyValueMapField leaf path pattern)", () => {
    // KeyValueMapField registers paths like "set.newKey" directly
    const allValues = { "set.startEvent": "${x}", "set.newKey": "newVal" };
    const result = applyDirtyValues(base, allValues, new Set(["set.newKey"]));
    expect(result).toEqual({ set: { startEvent: "${x}", newKey: "newVal" } });
  });

  it("clears a path whose dirty leaf is deeper than the allValues path (Case 2 — structured-value field)", () => {
    // When a structured-value field previously held an object, RHF expanded it
    // into leaf dirty paths (e.g. "emit.event.with.data.client.firstName").
    // After the user switches variant, allValues carries the parent path with ""
    // ("emit.event.with.data" = ""). isDirtyPath Case 2 must match because
    // the dirty key starts with dotPath + ".".
    const original = {
      emit: { event: { with: { data: { client: { firstName: "Alice" } } } } },
    };
    const allValues = { "emit.event.with.data": "" };
    const dirtyPaths = new Set(["emit.event.with.data.client.firstName"]);
    const result = applyDirtyValues(original, allValues, dirtyPaths);
    // The parent path "emit.event.with.data" should be deleted (empty value + dirty).
    // Its now-empty ancestors are also pruned.
    expect(result).not.toHaveProperty("emit.event.with.data");
  });

  it("preserves edited Data value after Data→Expression→Data round-trip (sentinel + independently dirty)", () => {
    // Scenario: sentinel path "emit.event.with.data" is dirty (variant changed),
    // AND the Controller at that path also marked "emit.event.with.data.key" dirty
    // (user edited the textarea after switching back).
    // The sentinel alone would delete; the independent dirty must prevent that.
    const original = { emit: { event: { with: { data: { key: "val" } } } } };
    // allValues from getValues() — may contain stale default leaf keys due to RHF fallback,
    // but the independently dirty Controller path proves the user edited it.
    const allValues = { "emit.event.with.data.key": "edited" };
    const dirtyPaths = new Set(["emit.event.with.data.key"]); // Controller marked this dirty
    const sentinelPaths = new Set(["emit.event.with.data"]); // sentinel also dirty
    const result = applyDirtyValues(original, allValues, dirtyPaths, {
      sentinelPaths,
    });
    // The independently dirty leaf must win — edited value is preserved.
    expect(result).toEqual({ emit: { event: { with: { data: { key: "edited" } } } } });
  });

  it("deletes Data path when Expression is selected with empty field (sentinel dirty, no independent dirty)", () => {
    // Scenario: user switched to Expression, typed nothing, clicked Apply.
    // Only the sentinel is dirty; no Controller at that path was independently dirtied.
    // getValues() may return default-value leaf keys via RHF fallback — those must NOT
    // prevent deletion.
    const original = { emit: { event: { with: { data: { key: "val" } } } } };
    // allValues may contain stale defaults from getValues() fallback — ignored for sentinel paths.
    const allValues = { "emit.event.with.data.key": "${ .issue }" }; // stale default
    const dirtyPaths = new Set<string>(); // no independent dirty from Controller
    const sentinelPaths = new Set(["emit.event.with.data"]);
    const result = applyDirtyValues(original, allValues, dirtyPaths, {
      sentinelPaths,
    });
    expect(result).not.toHaveProperty("emit.event.with.data");
    // Only the switched key goes: the containers around it stay, so the task is still an emit task.
    expect(result).toEqual({ emit: { event: { with: {} } } });
  });

  it("keeps the containers around a switched variant that commits no value", () => {
    const original = { raise: { error: { type: "${ .errorType }" } } };
    const result = applyDirtyValues(
      original,
      { "raise.error.type": undefined },
      new Set<string>(),
      {
        sentinelPaths: new Set(["raise.error.type"]),
      },
    );
    expect(result).toEqual({ raise: { error: {} } });
  });

  // A switch pads the new option's fields with "" (dirty); clearing them must not leave the
  // old option's value behind. The empty container commits and the SDK reports what's missing.
  it("replaces a value with an empty object when switched to an object option left empty", () => {
    const original = { with: { proto: { endpoint: "file://app/greet.proto" } } };
    const result = applyDirtyValues(
      original,
      { "with.proto.endpoint.uri": "", "with.proto.endpoint.authentication.use": "" },
      new Set(["with.proto.endpoint.uri", "with.proto.endpoint.authentication.use"]),
      { sentinelPaths: new Set(["with.proto.endpoint"]) },
    );
    expect(result).toEqual({ with: { proto: { endpoint: {} } } });
  });

  // A visit to the object option can leave its fields flagged dirty; a value the user then
  // wrote at the one-of's own path (a non-object option) is what commits.
  it.each([
    ["a string", "file://app/other.proto"],
    ["an array", ["a", "b"]],
  ])("keeps %s written at the one-of's path despite stale dirty fields under it", (_l, value) => {
    const original = { with: { proto: { endpoint: { uri: "file://app/greet.proto" } } } };
    const result = applyDirtyValues(
      original,
      { "with.proto.endpoint": value, "with.proto.endpoint.uri": "" },
      new Set(["with.proto.endpoint", "with.proto.endpoint.uri"]),
      { sentinelPaths: new Set(["with.proto.endpoint"]) },
    );
    expect(result).toEqual({ with: { proto: { endpoint: value } } });
  });

  // `run` tells its process types apart by which key is present, so a switch that
  // commits nothing must still write that key or the selection is lost on Apply.
  it.each([
    [
      "the sentinel's own value was deleted",
      { run: { await: false, shell: { command: "ls" } } },
      { "run.shell.command": undefined, "run.container.image": undefined },
      new Set<string>(),
      { run: { await: false, container: {} } },
    ],
    [
      "a cleared field kept the switch supplied",
      { run: { shell: { command: "ls" } } },
      { "run.shell.command": "" },
      new Set(["run.shell.command"]),
      { run: { container: {} } },
    ],
  ])(
    "writes the presence key of a switched variant when %s",
    (_l, original, values, dirty, expected) => {
      const result = applyDirtyValues(original, values, dirty, {
        sentinelPaths: new Set(["run"]),
        sentinelStalePaths: new Map([["run", ["run.shell.command"]]]),
        sentinelPresenceKeys: new Map([["run", "container"]]),
      });
      expect(result).toEqual(expected);
    },
  );

  it("never overwrites a presence key the edit supplied", () => {
    const result = applyDirtyValues(
      { run: { shell: { command: "ls" } } },
      { "run.container.image": "nginx" },
      new Set(["run.container.image"]),
      {
        sentinelPaths: new Set(["run"]),
        sentinelStalePaths: new Map([["run", ["run.shell.command"]]]),
        sentinelPresenceKeys: new Map([["run", "container"]]),
      },
    );
    expect(result).toEqual({ run: { container: { image: "nginx" } } });
  });

  it.each([
    {
      name: "restores the presence key of a selected variant whose last value was cleared",
      original: { run: { shell: { command: "ls" } } },
      cleared: "run.shell.command",
      presenceKey: ["run", "shell"],
      expected: { run: { shell: {} } },
    },
    {
      name: "restores a nested presence key that pruning took its parents with",
      original: {
        call: "http",
        with: { endpoint: { uri: "https://a", authentication: { bearer: { token: "t" } } } },
      },
      cleared: "with.endpoint.authentication.bearer.token",
      presenceKey: ["with.endpoint.authentication", "bearer"],
      expected: {
        call: "http",
        with: { endpoint: { uri: "https://a", authentication: { bearer: {} } } },
      },
    },
  ] as const)("$name", ({ original, cleared, presenceKey, expected }) => {
    const result = applyDirtyValues(
      structuredClone(original),
      { [cleared]: "" },
      new Set([cleared]),
      {
        sentinelPresenceKeys: new Map([presenceKey]),
      },
    );
    expect(result).toEqual(expected);
  });

  it("never writes the presence key of a selected variant the task did not have", () => {
    const result = applyDirtyValues(
      { run: { shell: { command: "ls" } } },
      { "run.shell.command": "pwd" },
      new Set(["run.shell.command"]),
      {
        sentinelPresenceKeys: new Map([
          ["run", "shell"],
          ["input.schema", "document"],
        ]),
      },
    );
    expect(result).toEqual({ run: { shell: { command: "pwd" } } });
  });

  it("never removes the key that gives the task its type", () => {
    const original = { raise: { error: { type: "https://example.com/errors/boom" } } };
    const result = applyDirtyValues(
      original,
      { "raise.error.type": "" },
      new Set(["raise.error.type"]),
    );
    expect(result).toEqual({ raise: {} });
  });

  it("keeps a nested selectors value when an ancestor path has the change", () => {
    // Scenario: raise.error held an error name and the user switched it to an inline
    // definition, so react-hook-form marks the ancestor `raise.error` dirty - its type changed from string to object.
    // The nested type/title selectors mounted with the switch and are sentinel-dirty too,
    // but the values beneath them arrived with the ancestor's change and must survive.

    const original = { raise: { error: "notImplemented" } };
    const allValues = {
      "raise.error.type": "https://example.com/errors/nope",
      "raise.error.status": 418,
    };

    const dirtyPaths = new Set(["raise.error"]);
    const sentinelPaths = new Set(["raise.error", "raise.error.type", "raise.error.title"]);
    const result = applyDirtyValues(original, allValues, dirtyPaths, {
      sentinelPaths,
    });

    expect(result).toEqual({
      raise: { error: { type: "https://example.com/errors/nope", status: 418 } },
    });
  });

  describe("applyDirtyValues with array values", () => {
    // The switch-case editor registers `switch.0.<name>.when`, but `flattenTask`
    // collapses an array to a single key — so the whole list arrives here as one dirty value
    const original = {
      switch: [
        switchCase("electronicOrder", "fulfillElectronic", "${ .type == 'e' }"),
        switchCase("fallback", "reject"),
      ],
    };

    it("writes an edited entry without disturbing its siblings", () => {
      const edited = [
        switchCase("electronicOrder", "fulfillElectronic", "${ .type == 'digital' }"),
        switchCase("fallback", "reject"),
      ];

      const result = applyDirtyValues(original, { switch: edited }, new Set(["switch"]));

      expect(result).toEqual({ switch: edited });
    });

    it("removes a key the user cleared inside an entry it was told to prune", () => {
      const edited = [
        switchCase("electronicOrder", "fulfillElectronic", ""),
        switchCase("fallback", "reject"),
      ];

      const result = applyDirtyValues(original, { switch: edited }, new Set(["switch"]), {
        formListPaths: new Set(["switch"]),
      });

      expect(result).toEqual({
        switch: [
          switchCase("electronicOrder", "fulfillElectronic"),
          switchCase("fallback", "reject"),
        ],
      });
    });

    it("keeps an empty value in an array it was not told to prune", () => {
      const authored = { listen: { to: { all: [{ with: { type: "" } }] } } };
      const edited = [{ with: { type: "" } }];

      const result = applyDirtyValues(
        authored,
        { "listen.to.all": edited },
        new Set(["listen.to.all"]),
      );

      expect(result).toEqual({ listen: { to: { all: [{ with: { type: "" } }] } } });
    });

    it("leaves the draft it was given untouched", () => {
      const edited = [switchCase("electronicOrder", "fulfillElectronic", "")];

      applyDirtyValues(original, { switch: edited }, new Set(["switch"]));

      expect(edited[0]!.electronicOrder).toHaveProperty("when", "");
    });
  });

  it("does not mutate the original object", () => {
    const original = { set: { startEvent: "${x}" } };
    const allValues = { "set.startEvent": "${changed}" };
    applyDirtyValues(original, allValues, new Set(["set.startEvent"]));
    expect(original.set.startEvent).toBe("${x}");
  });

  it("writes constWrites for a sentinel-dirty root one-of path (call type change)", () => {
    // Simulates: CallHTTP task, user switches to CallMCP, clicks Apply.
    // The sentinel ROOT_ONE_OF_PATH is dirty; constWrites = { call: "mcp" }.
    const original = { call: "http", with: { method: "GET", endpoint: "https://example.com" } };
    const allValues = {
      call: "http",
      "with.method": "GET",
      "with.endpoint": "https://example.com",
    };
    const dirtyPaths = new Set<string>();
    const sentinelPaths = new Set([ROOT_ONE_OF_PATH]);
    const sentinelConstWrites = new Map([[ROOT_ONE_OF_PATH, { call: "mcp" }]]);
    const result = applyDirtyValues(original, allValues, dirtyPaths, {
      sentinelPaths,
      sentinelConstWrites,
    });
    // The call property must be updated to the new variant's value.
    expect(result.call).toBe("mcp");
  });

  it("constWrites for ROOT_ONE_OF_PATH are placed at root level (not under ROOT_ONE_OF_PATH key)", () => {
    const original = { call: "http", with: { method: "GET" } };
    const allValues = { "with.method": "GET" };
    const sentinelPaths = new Set([ROOT_ONE_OF_PATH]);
    const sentinelConstWrites = new Map([[ROOT_ONE_OF_PATH, { call: "grpc" }]]);
    const result = applyDirtyValues(original, allValues, new Set(), {
      sentinelPaths,
      sentinelConstWrites,
    });
    expect(result).not.toHaveProperty(ROOT_ONE_OF_PATH);
    expect(result.call).toBe("grpc");
  });

  it("constWrites are applied even when sentinelPath is independently dirty", () => {
    // When the user edits a field in the new variant AND changes the variant,
    // both the independent dirty path and the constWrites must be applied.
    const original = { call: "http", with: { method: "GET" } };
    const allValues = { "with.method": "POST" };
    const dirtyPaths = new Set(["with.method"]);
    const sentinelPaths = new Set([ROOT_ONE_OF_PATH]);
    const sentinelConstWrites = new Map([[ROOT_ONE_OF_PATH, { call: "grpc" }]]);
    const result = applyDirtyValues(original, allValues, dirtyPaths, {
      sentinelPaths,
      sentinelConstWrites,
    });
    expect(result.call).toBe("grpc");
    expect((result.with as Record<string, unknown>).method).toBe("POST");
  });

  it("empty constWrites map leaves existing properties unchanged", () => {
    const original = { call: "http", with: { method: "GET" } };
    const allValues = { "with.method": "GET" };
    const sentinelPaths = new Set([ROOT_ONE_OF_PATH]);
    const sentinelConstWrites = new Map<string, Record<string, unknown>>();
    const result = applyDirtyValues(original, allValues, new Set(), {
      sentinelPaths,
      sentinelConstWrites,
    });
    expect(result.call).toBe("http");
  });
});

// ---------------------------------------------------------------------------
// flattenTask
// ---------------------------------------------------------------------------

/** The `initialize` task body from the Set Example workflow. */
const initializeTask = SET_EXAMPLE_WORKFLOW.do[0]!["initialize"]! as Record<string, unknown>;
const tasks = [{ step1: {} }];

describe("flattenTask", () => {
  it.each([
    ["null", null, undefined, {}],
    ["undefined", undefined, undefined, {}],
    ["a string at the root", "hello", undefined, {}],
    ["a number at the root", 42, undefined, {}],
    ["a boolean at the root", true, undefined, {}],
    ["a string under a prefix", "hello", "name", { name: "hello" }],
    ["zero under a prefix", 0, "count", { count: 0 }],
    ["false under a prefix", false, "flag", { flag: false }],
    ["an array at the root", [1, 2, 3], undefined, {}],
    ["an array under a prefix, kept whole", tasks, "do", { do: tasks }],
    ["a nested array, kept whole at its key", { do: tasks }, undefined, { do: tasks }],
    [
      "the Set Example task",
      initializeTask,
      undefined,
      { "set.startEvent": "${ $workflow.input[0] }" },
    ],
    ["a single-level object", { call: "http" }, undefined, { call: "http" }],
    [
      "two levels",
      { for: { each: "${items}", in: "${data}" } },
      undefined,
      { "for.each": "${items}", "for.in": "${data}" },
    ],
    [
      "deep nesting",
      { call: { http: { endpoint: "https://example.com" } } },
      undefined,
      { "call.http.endpoint": "https://example.com" },
    ],
    ["an object under a prefix", { method: "GET" }, "with", { "with.method": "GET" }],
    [
      "numbers and booleans as leaves",
      { with: { retries: 3, redirect: false } },
      undefined,
      { "with.retries": 3, "with.redirect": false },
    ],
    ["an empty object", {}, undefined, {}],
    ["an empty nested object, which is dropped", { output: {} }, undefined, {}],
    // { exponential: {} }: recursing yields no leaves, so the object is kept as the leaf itself.
    [
      "a discriminator object whose children are all empty, kept as a leaf",
      { catch: { retry: { backoff: { exponential: {} } } } },
      undefined,
      { "catch.retry.backoff": { exponential: {} } },
    ],
    [
      "a discriminator beside a scalar sibling",
      { retry: { backoff: { exponential: {} }, delay: { seconds: 2 } } },
      undefined,
      { "retry.backoff": { exponential: {} }, "retry.delay.seconds": 2 },
    ],
  ] as const)("flattens %s", (_name, value, prefix, expected) => {
    expect(flattenTask(value, prefix)).toEqual(expected);
  });
});

describe("applyDirtyValues: removed fields", () => {
  const awaitPayment = ADD_FIELDS_WORKFLOW.do[1]!.awaitPayment as Record<string, unknown>;
  const createPet = ADD_FIELDS_WORKFLOW.do[0]!.createPet as Record<string, unknown>;
  const removed = { input: undefined };
  const dirty = new Set(["input"]);

  it("deletes an object removed with undefined", () => {
    expect(applyDirtyValues(awaitPayment, removed, dirty)).not.toHaveProperty("input");
  });

  it("does not revive a presence key under a removed path", () => {
    const result = applyDirtyValues(awaitPayment, removed, dirty, {
      sentinelPaths: new Set(["input.schema"]),
      sentinelPresenceKeys: new Map([["input.schema", "document"]]),
    });
    expect(result).not.toHaveProperty("input");
  });

  it("does not revive a selected variant's presence key when its one-of was not switched", () => {
    const result = applyDirtyValues(awaitPayment, removed, dirty, {
      sentinelPresenceKeys: new Map([["input.schema", "document"]]),
    });
    expect(result).not.toHaveProperty("input");
  });

  it("does not write const discriminators under a removed path", () => {
    const result = applyDirtyValues(awaitPayment, removed, dirty, {
      sentinelPaths: new Set(["input.schema"]),
      sentinelConstWrites: new Map([["input.schema", { format: "json" }]]),
    });
    expect(result).not.toHaveProperty("input");
  });

  it("never deletes the task type key", () => {
    const result = applyDirtyValues(createPet, { with: undefined }, new Set(["with"]));
    expect(result).toHaveProperty("call", "http");
  });
});

describe("path helpers inside lists", () => {
  const task = { listen: { to: { all: [{ with: { type: "a" } }, { with: { type: "b" } }] } } };

  it("setNestedPath writes into an entry, copying the list, never replacing it", () => {
    const target = structuredClone(task);
    const before = target.listen.to.all;
    setNestedPath(target, "listen.to.all.1.with.type", "c");
    expect(target.listen.to.all).toHaveLength(2);
    expect(target.listen.to.all[1]).toEqual({ with: { type: "c" } });
    expect(target.listen.to.all).not.toBe(before);
    expect(before[1]).toEqual({ with: { type: "b" } });
  });
});

describe("applyDirtyValues: emptied objects inside event-filter-list entries", () => {
  const original = {
    listen: {
      to: {
        all: [
          { with: { type: "a" }, correlate: { k: { from: ".a" } } },
          { with: { type: "b" }, correlate: {} },
        ],
      },
    },
  };
  const values = {
    "listen.to.all": [
      { with: { type: "a" }, correlate: { k: undefined } },
      { with: { type: "b" }, correlate: {} },
    ],
  };
  const apply = (options: Parameters<typeof applyDirtyValues>[3]) =>
    applyDirtyValues(original, values, new Set(["listen.to.all"]), options);

  const options = {
    formListPaths: new Set(["listen.to.all"]),
    eventFilterLists: new Map([["listen.to.all", ["with", "correlate"]]]),
  };

  it("drops an object the draft emptied, keeping a committed {} the user didn't touch", () => {
    const result = apply(options);
    expect((result.listen as typeof original.listen).to.all).toEqual([
      { with: { type: "a" } },
      { with: { type: "b" }, correlate: {} },
    ]);
  });

  it("keeps a JSON value or an extension attribute the user set to {}: only the form's containers go", () => {
    const committed = { listen: { to: { all: [{ with: { type: "a", data: { x: 1 } } }] } } };
    const draft = { "listen.to.all": [{ with: { type: "a", data: {}, ext: {} } }] };
    const result = applyDirtyValues(committed, draft, new Set(["listen.to.all"]), options);
    expect((result.listen as typeof committed.listen).to.all).toEqual([
      { with: { type: "a", data: {}, ext: {} } },
    ]);
  });

  it("leaves other form lists (switch cases) as they were: an emptied case keeps its name", () => {
    const result = applyDirtyValues(
      { switch: [{ caseA: { when: "${ .a }" } }] },
      { switch: [{ caseA: { when: undefined } }] },
      new Set(["switch"]),
      { formListPaths: new Set(["switch"]) },
    );
    expect(result.switch).toEqual([{ caseA: {} }]);
  });
});
