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
import { getFormFieldsForNodeType } from "../../../src/core";
import {
  buildFormValues,
  buildTaskFromDraft,
  computeDraftChanges,
  fieldHoldsValue,
} from "../../../src/side-panel/forms/draft";
import type { EnumField } from "../../../src/core/schemaToFormFields";
import { getNestedValue, setNestedPath } from "../../../src/core/taskDraft";
import {
  ADD_FIELDS_WORKFLOW,
  EMPTY_MAPS_WORKFLOW,
  RUN_PROCESS_TYPES_WORKFLOW,
  TRY_CATCH_BACKOFF_RICH_WORKFLOW,
} from "../../fixtures/workflows";
import { readSentinels } from "../../../src/side-panel/forms/sentinels";
import { nodeAt, parseFixture } from "../../test-utils";

type Task = Record<string, unknown>;

const fields = getFormFieldsForNodeType("run");
const task = nodeAt(parseFixture(RUN_PROCESS_TYPES_WORKFLOW), "/do/buildImage").data.task as Task;
const withoutLifetime = (): Task => {
  const copy = structuredClone(task) as { run: { container: Task } };
  delete copy.run.container.lifetime;
  return copy;
};

describe("buildFormValues", () => {
  it("holds a copy of the task and the variant each one-of has committed", () => {
    const values = buildFormValues(fields, task);

    expect(values.run).toEqual(task.run);
    expect(values.run).not.toBe(task.run);
    expect(getNestedValue(values, "__oneof__.run.__self__")).toBe("Run Container");
  });

  it("pads the paths only the previous task had, so mounted controls empty", () => {
    const values = buildFormValues(fields, withoutLifetime(), { previousTask: task });

    expect(getNestedValue(values, "run.container.lifetime")).toEqual({ cleanup: "", after: "" });
  });

  it("pads with plain objects, which RHF clones (it shares any other kind with its defaults)", () => {
    const grpc = nodeAt(parseFixture(EMPTY_MAPS_WORKFLOW), "/do/greet").data.task as Task;
    const withoutProto = structuredClone(grpc) as { with: Task };
    delete withoutProto.with.proto;

    const values = buildFormValues(getFormFieldsForNodeType("call"), withoutProto, {
      previousTask: grpc,
    });

    expect(Object.getPrototypeOf(getNestedValue(values, "with.proto"))).toBe(Object.prototype);
  });

  it("pads nothing without a previous task", () => {
    const values = buildFormValues(fields, withoutLifetime());

    expect(getNestedValue(values, "run.container.lifetime")).toBeUndefined();
  });
});

// A task replaced under an open form (`setContent`, undo) resets with the form's live
// sentinels, so an option the user chose with nothing committed stays chosen (#603).
describe("buildFormValues with live sentinels", () => {
  const withExternalSchema = (): Task => ({
    ...structuredClone(task),
    input: { schema: { resource: { endpoint: "https://example.com/schema.json" } } },
  });
  const schemaOption = (values: Record<string, unknown>) =>
    getNestedValue(values, "__oneof__.input.schema.__self__");

  it("opens on the option the new task's data matches, not the one the old task showed", () => {
    const liveSentinels = readSentinels(buildFormValues(fields, task));
    expect(liveSentinels["input.schema"]).toBe("Schema Inline");

    const values = buildFormValues(fields, withExternalSchema(), {
      previousTask: task,
      liveSentinels,
    });

    expect(schemaOption(values)).toBe("Schema External");
  });

  it("keeps the live option where the new task has no value", () => {
    const liveSentinels = { ...readSentinels(buildFormValues(fields, task)) };
    liveSentinels["input.schema"] = "Schema External";

    const values = buildFormValues(fields, task, { previousTask: task, liveSentinels });

    expect(schemaOption(values)).toBe("Schema External");
  });
});

describe("buildTaskFromDraft", () => {
  /** The draft after an edit: the baseline values with `edit` applied, and its dirty paths. */
  function draft(edit: (values: Task) => void, dirtyFields: object) {
    const values = buildFormValues(fields, task);
    edit(values);
    return buildTaskFromDraft({
      task,
      fields,
      values,
      dirtyFields,
      liveValue: (path) => getNestedValue(values, path),
    });
  }

  it.each<[string, (values: Task) => void, object, unknown]>([
    ["an untouched draft commits the task unchanged", () => {}, {}, task.run],
    [
      "an edited field merges onto the task",
      (values) => {
        (getNestedValue(values, "run.container") as Task).image = "nginx:1.27";
      },
      { run: { container: { image: true } } },
      {
        ...(task.run as Task),
        container: { ...(task.run as { container: Task }).container, image: "nginx:1.27" },
      },
    ],
    [
      "a switched process type replaces the old one and keeps the shared `await`",
      (values) => {
        (values.__oneof__ as { run: Task }).run.__self__ = "Run Shell";
        (values.run as Task).shell = { command: "ls" };
      },
      { __oneof__: { run: { __self__: true } }, run: { shell: { command: true } } },
      { await: false, shell: { command: "ls" } },
    ],
  ])("%s", (_name, edit, dirtyFields, expectedRun) => {
    expect(draft(edit, dirtyFields).task.run).toEqual(expectedRun);
  });
});

describe("computeDraftChanges", () => {
  const subflow = nodeAt(parseFixture(RUN_PROCESS_TYPES_WORKFLOW), "/do/runSubflow").data
    .task as Task;

  /** The changes after `edit`, against `base`, the task the form was reset to. */
  function changes(edit: (values: Task) => void, dirtyFields: object, base: Task = task) {
    const defaultValues = buildFormValues(fields, base);
    const values = structuredClone(defaultValues);
    edit(values);
    return computeDraftChanges({
      task: base,
      fields,
      values,
      dirtyFields,
      defaultValues,
      liveValue: (path) => getNestedValue(values, path),
    });
  }
  const switchTo = (label: string) => (values: Task) => {
    (values.__oneof__ as { run: Task }).run.__self__ = label;
  };
  const SWITCHED = { __oneof__: { run: { __self__: true } } };

  it.each<[string, (values: Task) => void, object, string[]]>([
    ["an untouched draft", () => {}, {}, []],
    // RHF keeps a switch's flags after the user switches back, so they prove nothing.
    [
      "a switch away and back, which leaves paths flagged",
      () => {},
      { run: { script: { code: true, language: true } } },
      [],
    ],
    [
      "an edited field",
      (values) => {
        (getNestedValue(values, "run.container") as Task).image = "nginx:1.27";
      },
      { run: { container: { image: true } } },
      ["run.container.image"],
    ],
    ["a switch alone, which counts once", switchTo("Run Shell"), SWITCHED, ["run"]],
    [
      "a switch and a field edited after it",
      (values) => {
        switchTo("Run Shell")(values);
        (values.run as Task).shell = { command: "ls" };
      },
      { ...SWITCHED, run: { shell: { command: true } } },
      ["run", "run.shell.command"],
    ],
  ])("%s", (_name, edit, dirtyFields, expected) => {
    const result = changes(edit, dirtyFields);
    expect(result.paths).toEqual(expected);
    expect(result.hasChanges).toBe(expected.length > 0);
  });

  it("counts a JSON value once however many of its keys change", () => {
    const result = changes(
      (values) => {
        (getNestedValue(values, "run.workflow") as Task).input = { order: { id: 7 }, note: "x" };
      },
      { run: { workflow: { input: { order: { id: true }, note: true } } } },
      subflow,
    );
    expect(result.paths).toEqual(["run.workflow.input"]);
  });

  const script = nodeAt(parseFixture(RUN_PROCESS_TYPES_WORKFLOW), "/do/transform").data
    .task as Task;

  // A map is one field to the user: adding, editing or removing entries is one change to it.
  it.each<[string, Task, (values: Task) => void, object, string[]]>([
    [
      "a map once however many of its entries change",
      script,
      (values) => {
        const env = getNestedValue(values, "run.script.environment") as Task;
        env.LOG_LEVEL = "debug";
        env.REGION = "eu";
        env.TZ = "UTC";
      },
      { run: { script: { environment: { LOG_LEVEL: true, REGION: true, TZ: true } } } },
      ["run.script.environment"],
    ],
    [
      "a map edited under a switch as one edit",
      task,
      (values) => {
        switchTo("Run Script")(values);
        (values.run as Task).script = { environment: { A: "1", B: "2" } };
      },
      { ...SWITCHED, run: { script: { environment: { A: true, B: true } } } },
      ["run", "run.script.environment"],
    ],
  ])("counts %s", (_name, base, edit, dirtyFields, expected) => {
    expect(changes(edit, dirtyFields, base).paths).toEqual(expected);
  });

  // Apply keeps the selected process type, so the cleared task is `{ run: { shell: {} } }`:
  // the emptied container is part of the cleared field, not a change of its own.
  it("counts a cleared only field once, without its emptied container", () => {
    const cleanUp = nodeAt(parseFixture(RUN_PROCESS_TYPES_WORKFLOW), "/do/cleanUp").data
      .task as Task;
    const result = changes(
      (values) => {
        (getNestedValue(values, "run.shell") as Task).command = "";
      },
      { run: { shell: { command: true } } },
      cleanUp,
    );
    expect(result.paths).toEqual(["run.shell.command"]);
  });
});

describe("drafts with unparseable inner-object text", () => {
  const tryNode = nodeAt(parseFixture(TRY_CATCH_BACKOFF_RICH_WORKFLOW), "/do/tryGetPet/try");
  const tryFields = getFormFieldsForNodeType(tryNode.type!, "yaml");
  const tryTask = tryNode.data.task as Task;

  /** `catch.as` edited and the backoff payload left as malformed YAML. */
  function malformedDraft() {
    const defaultValues = buildFormValues(tryFields, tryTask);
    const values = structuredClone(defaultValues) as Task & { catch: Task };
    values.catch.as = "err";
    (values.catch.retry as Task).backoff = "exponential";
    (getNestedValue(values, "__innertext__.catch.retry") as Task).backoff = "rate: [";
    return {
      task: tryTask,
      fields: tryFields,
      values,
      dirtyFields: {
        catch: { as: true, retry: { backoff: true } },
        __innertext__: { catch: { retry: { backoff: true } } },
      },
      defaultValues,
      liveValue: (path: string) => getNestedValue(values, path),
    };
  }

  it("names the field whose text does not parse and leaves it as committed", () => {
    const { task: built, unparsed } = buildTaskFromDraft(malformedDraft());

    expect(unparsed).toEqual(["catch.retry.backoff"]);
    expect(built.catch).toEqual({ ...(tryTask.catch as Task), as: "err" });
  });

  it("still counts the other edits beside the unparseable field", () => {
    expect(computeDraftChanges(malformedDraft())).toEqual({
      hasChanges: true,
      paths: ["catch.as", "catch.retry.backoff"],
    });
  });
});

describe("computeDraftChanges at a one-of's own path", () => {
  const callFields = getFormFieldsForNodeType("call");
  const grpc = nodeAt(parseFixture(EMPTY_MAPS_WORKFLOW), "/do/greet").data.task as Task;

  // Endpoint Configuration > URI / Expression with a new URI typed: one change to the endpoint
  it("counts a value typed at the switched one-of's path with the switch", () => {
    const base = structuredClone(grpc) as { with: { proto: Task } };
    base.with.proto.endpoint = { uri: "file://app/old.proto" };
    const defaultValues = buildFormValues(callFields, base);
    const values = structuredClone(defaultValues) as Task & { with: { proto: Task } };
    (getNestedValue(values, "__oneof__.with.proto.endpoint") as Task).__self__ = "URI / Expression";
    values.with.proto.endpoint = "file://app/new.proto";

    const result = computeDraftChanges({
      task: base,
      fields: callFields,
      values,
      dirtyFields: {
        __oneof__: { with: { proto: { endpoint: { __self__: true } } } },
        with: { proto: { endpoint: true } },
      },
      defaultValues,
      liveValue: (path) => getNestedValue(values, path),
    });
    expect(result.paths).toEqual(["with.proto.endpoint"]);
  });
});

describe("computeDraftChanges for removed and added fields", () => {
  const listenFields = getFormFieldsForNodeType("listen");
  const awaitPayment = nodeAt(parseFixture(ADD_FIELDS_WORKFLOW), "/do/awaitPayment").data
    .task as Task;
  const changes = (values: Record<string, unknown>, dirtyFields: object) => {
    const defaultValues = buildFormValues(listenFields, awaitPayment);
    return computeDraftChanges({
      task: awaitPayment,
      fields: listenFields,
      values,
      dirtyFields,
      defaultValues,
      liveValue: (path) => getNestedValue(values, path),
    });
  };

  it("a removed object counts as one change", () => {
    const values = { ...buildFormValues(listenFields, awaitPayment), input: undefined };
    expect(changes(values, { input: true })).toEqual({ hasChanges: true, paths: ["input"] });
  });

  it("an untouched added field is no change", () => {
    expect(changes(buildFormValues(listenFields, awaitPayment), {}).hasChanges).toBe(false);
  });
});

describe("buildTaskFromDraft: a set entry changed to null", () => {
  // A literal `a.b` key is also written below `a` (the known dotted-key limit, all maps); setting
  // `a` to null must not make the draft throw while it does.
  it("doesn't throw when another key's path runs through it", () => {
    const setFields = getFormFieldsForNodeType("set");
    const setTask: Task = { set: { a: 1, "a.b": 2 } };
    const values = buildFormValues(setFields, setTask);
    (values.set as Task).a = null;

    expect(() =>
      buildTaskFromDraft({
        task: setTask,
        fields: setFields,
        values,
        dirtyFields: { set: { a: true } },
        liveValue: (path) => getNestedValue(values, path),
      }),
    ).not.toThrow();
  });
});

describe("buildTaskFromDraft: added fields left empty", () => {
  const callFields = getFormFieldsForNodeType("call");
  const createPet = nodeAt(parseFixture(ADD_FIELDS_WORKFLOW), "/do/createPet").data.task as Task;
  const build = (added: string[]) => {
    const values = buildFormValues(callFields, createPet);
    return buildTaskFromDraft({
      task: createPet,
      fields: callFields,
      values,
      dirtyFields: {},
      liveValue: (path) => getNestedValue(values, path),
      added,
    }).task;
  };

  it("writes nothing for an added field with nothing required inside", () => {
    expect(build(["with.query", "export"])).toEqual(createPet);
  });

  it("commits an added one-of whose option requires a field, so the SDK reports it", () => {
    expect(build(["input", "input.schema"])).toHaveProperty("input.schema", {});
  });

  // A ✕ then a re-add restores the committed value: an explicit `{}` the task had stays.
  it("keeps an empty value the task already had", () => {
    const greet = nodeAt(parseFixture(EMPTY_MAPS_WORKFLOW), "/do/greet").data.task as Task;
    const grpcFields = getFormFieldsForNodeType("call");
    const values = buildFormValues(grpcFields, greet);
    const built = buildTaskFromDraft({
      task: greet,
      fields: grpcFields,
      values,
      dirtyFields: {},
      liveValue: (path) => getNestedValue(values, path),
      added: ["with.arguments"],
    }).task;
    expect(built).toHaveProperty("with.arguments", {});
  });

  // `lifetime` (required `cleanup`) exists only in run's Container option: added there, then
  // the option switched to Script, it must not come back under a container the task no longer has.
  it("never commits an added field of an option no longer chosen", () => {
    const runFields = getFormFieldsForNodeType("run");
    const transform = nodeAt(parseFixture(RUN_PROCESS_TYPES_WORKFLOW), "/do/transform").data
      .task as Task;
    const values = buildFormValues(runFields, transform);
    const built = buildTaskFromDraft({
      task: transform,
      fields: runFields,
      values,
      dirtyFields: {},
      liveValue: (path) => getNestedValue(values, path),
      added: ["run.container.lifetime"],
    }).task;
    expect(built).toEqual(transform);
  });
});

describe("buildTaskFromDraft: for.in's inline array holding something else", () => {
  const forFields = getFormFieldsForNodeType("for");
  const forTask: Task = { for: { each: "pet", in: ".pets" }, do: [] };
  const build = (value: unknown, typed: unknown, option = "For In Inline Array") => {
    const values = buildFormValues(forFields, forTask);
    (values.__oneof__ as { for: { in: Task } }).for.in.__self__ = option;
    (values.for as Task).in = value;
    if (typed !== undefined) values.__innertext__ = { for: { in: typed } };
    return buildTaskFromDraft({
      task: forTask,
      fields: forFields,
      values,
      dirtyFields: { __oneof__: { for: { in: { __self__: true } } }, for: { in: true } },
      liveValue: (path) => getNestedValue(values, path),
    });
  };

  // Applied anyway, a non-array is saved as the text typed: an expression.
  it.each<[string, unknown, string]>([
    ["an object", { a: 1 }, "a: 1"],
    ["a scalar", "hello", "hello"],
    ["unparseable text", "[1, 2", "[1, 2"],
  ])("saves %s as the text typed", (_name, value, typed) => {
    const { task, asExpression } = build(value, typed);
    expect(task).toHaveProperty("for.in", typed);
    expect(asExpression).toEqual(["for.in"]);
  });

  it("saves the text typed without the space around it", () => {
    expect(build("hello", "  hello \n").task).toHaveProperty("for.in", "hello");
  });

  it.each<[string, unknown]>([
    ["no text was typed", undefined],
    ["the text typed is blank", "  "],
  ])("writes the value out as text when %s", (_name, typed) => {
    const { task, asExpression } = build({ a: 1 }, typed);
    expect(task).toHaveProperty("for.in", "a: 1");
    expect(asExpression).toEqual(["for.in"]);
  });

  it.each<[string, unknown]>([
    ["an array", [1, 2]],
    ["an empty value", ""],
    ["no value", undefined],
  ])("leaves %s as it is", (_name, value) => {
    const { asExpression } = build(value, undefined);
    expect(asExpression).toEqual([]);
  });

  it.each<[string, string]>([
    ["JSON empty quotes", '""'],
    ["YAML empty quotes", "''"],
  ])("saves %s as an expression even though it parses to an empty string", (_name, typed) => {
    const { task, asExpression } = build("", typed);
    expect(task).toHaveProperty("for.in", typed);
    expect(asExpression).toEqual(["for.in"]);
  });

  it("ignores stale inner text that does not parse to the current empty value", () => {
    const { asExpression } = build("", "[1, 2]");
    expect(asExpression).toEqual([]);
  });

  it("saves an array as it is", () => {
    const { task, asExpression } = build([1, 2], "[1, 2]");
    expect(task).toHaveProperty("for.in", [1, 2]);
    expect(asExpression).toEqual([]);
  });

  it("leaves the expression option alone", () => {
    const { task, asExpression } = build("${ .pets }", "typed", "For In Expression");
    expect(task).toHaveProperty("for.in", "${ .pets }");
    expect(asExpression).toEqual([]);
  });
});

describe("computeDraftChanges: an inline array saved as the committed expression", () => {
  const forFields = getFormFieldsForNodeType("for");
  const forTask: Task = { for: { each: "pet", in: "a: 1" }, do: [] };

  it("still has changes, so Apply can reset the selected option", () => {
    const values = buildFormValues(forFields, forTask);
    (values.__oneof__ as { for: { in: Task } }).for.in.__self__ = "For In Inline Array";
    (values.for as Task).in = { a: 1 };
    values.__innertext__ = { for: { in: "a: 1" } };

    const result = computeDraftChanges({
      task: forTask,
      fields: forFields,
      values,
      dirtyFields: { __oneof__: { for: { in: { __self__: true } } }, for: { in: true } },
      defaultValues: buildFormValues(forFields, forTask),
      liveValue: (path) => getNestedValue(values, path),
    });

    expect(result.hasChanges).toBe(true);
    expect(result.paths).toContain("for.in");
  });
});

describe("buildTaskFromDraft: retry policy (try/catch)", () => {
  const tryFields = getFormFieldsForNodeType("try");
  const TRY_LIST = [
    { getPet: { call: "http", with: { method: "get", endpoint: "https://example.com" } } },
  ];
  const tryTask = (retry: unknown): Task => ({ try: TRY_LIST, catch: { retry } });
  const build = (
    task: Task,
    edit: (values: Task) => void,
    dirtyFields: object,
    added: string[] = [],
  ) => {
    const values = buildFormValues(tryFields, task);
    edit(values);
    return buildTaskFromDraft({
      task,
      fields: tryFields,
      values,
      dirtyFields,
      liveValue: (path) => getNestedValue(values, path),
      added,
    }).task;
  };
  // The form stores the chosen key; Apply writes `{ [key]: <inner object> }`. An empty inner
  // object is a valid payload, so an added backoff must not be dropped as "left empty".
  it("commits an added backoff with an empty payload", () => {
    const built = build(
      tryTask({ delay: { seconds: 2 } }),
      (values) => {
        setNestedPath(values, "catch.retry.backoff", "exponential");
        setNestedPath(values, "__innertext__.catch.retry.backoff", "");
      },
      { catch: { retry: { backoff: true } } },
      ["catch.retry.backoff"],
    );
    expect(built).toHaveProperty("catch.retry", {
      delay: { seconds: 2 },
      backoff: { exponential: {} },
    });
  });

  // `retry: default` (a reference, a string) switched to a definition: RHF's dirty state for the
  // path can collapse to the last edited leaf only (`{ delay: { seconds: true } }`), as it does
  // after a backoff is chosen and a delay is then typed. Every value of the new option is written.
  it("writes every value of a one-of switched from a reference, whatever RHF marks dirty", () => {
    const built = build(
      tryTask("default"),
      (values) => {
        setNestedPath(values, "__oneof__.catch.retry.__self__", "Retry Policy Definition");
        setNestedPath(values, "catch.retry", {
          when: "${ .retryable }",
          backoff: "exponential",
          delay: { seconds: 3 },
        });
        setNestedPath(values, "__innertext__.catch.retry.backoff", "");
      },
      {
        __oneof__: { catch: { retry: { __self__: true } } },
        catch: { retry: { delay: { seconds: true } } },
      },
      ["catch.retry.when", "catch.retry.backoff", "catch.retry.delay", "catch.retry.delay.seconds"],
    );
    expect(built).toHaveProperty("catch.retry", {
      when: "${ .retryable }",
      backoff: { exponential: {} },
      delay: { seconds: 3 },
    });
  });

  // A definition switched back to a reference: the old fields are not marked, the string is written.
  it("writes the reference when a definition is switched back to one", () => {
    const built = build(
      tryTask({ when: "${ .retryable }", delay: { seconds: 2 } }),
      (values) => {
        setNestedPath(values, "catch.retry", "default");
        setNestedPath(values, "__oneof__.catch.retry.__self__", "Retry Policy Reference");
      },
      { __oneof__: { catch: { retry: { __self__: true } } }, catch: { retry: true } },
    );
    expect(built).toHaveProperty("catch.retry", "default");
  });

  // The task already holds an object at the one-of's path: RHF's dirty state is trusted there.
  it("writes only the edited field of a definition the task already holds", () => {
    const built = build(
      tryTask({ when: "${ .retryable }", delay: { seconds: 2 } }),
      (values) => setNestedPath(values, "catch.retry.delay.seconds", 5),
      { catch: { retry: { delay: { seconds: true } } } },
    );
    expect(built).toHaveProperty("catch.retry", { when: "${ .retryable }", delay: { seconds: 5 } });
  });
});

describe("fieldHoldsValue: enums", () => {
  const plain: EnumField = {
    kind: "enum",
    path: "with.method",
    label: "Method",
    required: false,
    options: ["get", "post"],
  };
  const valueMap: EnumField = {
    ...plain,
    path: "catch.retry.backoff",
    options: ["exponential"],
    valueMap: { exponential: { exponential: {} } },
  };
  const at = (path: string, value: unknown): Task => {
    const values: Task = {};
    setNestedPath(values, path, value);
    return values;
  };

  it.each([
    ["a plain enum with a key", plain, "get", true],
    ["a plain enum left empty", plain, "", false],
    ["a plain enum never set", plain, undefined, false],
    ["a value-map enum with an empty payload", valueMap, { exponential: {} }, true],
    ["a value-map enum with a payload", valueMap, { exponential: { rate: 2 } }, true],
    ["a value-map enum with no key chosen", valueMap, {}, false],
    ["a value-map enum holding the chosen key", valueMap, "exponential", true],
    ["a value-map enum holding an empty key", valueMap, "", false],
  ])("%s", (_label, field, value, expected) => {
    expect(fieldHoldsValue(field, at(field.path, value))).toBe(expected);
  });
});
