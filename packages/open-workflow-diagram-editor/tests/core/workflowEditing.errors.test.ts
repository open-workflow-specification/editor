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

// `then` is an Open Workflow Spec field throughout these fixtures.
/* oxlint-disable unicorn/no-thenable */

import { describe, expect, it } from "vitest";
import { Classes, type Specification } from "@openworkflowspec/sdk";
import {
  addTask,
  deleteTask,
  findTask,
  getSiblingTaskNames,
  replaceTask,
  updateTask,
} from "../../src/core/workflowEditing";

type TaskEntry = Record<string, Specification.Task>;

const DOCUMENT = { dsl: "1.0.3", name: "test", version: "1.0.0", namespace: "default" };

function makeWorkflow(doList: unknown[]): Specification.Workflow {
  const data: object = { document: DOCUMENT, do: doList };
  return new Classes.Workflow(data) as Specification.Workflow;
}

/** The task list at `path` (alternating task names and list keys) under the root `do`. */
function listAt(workflow: Specification.Workflow, ...path: string[]): TaskEntry[] {
  let list = workflow.do as unknown as TaskEntry[];
  for (let i = 0; i < path.length; i += 2) {
    const entry = list.find((e) => Object.hasOwn(e, path[i]!))!;
    list = (entry[path[i]!] as unknown as Record<string, TaskEntry[]>)[path[i + 1]!]!;
  }
  return list;
}

describe("malformed new task entries", () => {
  const workflow = makeWorkflow([{ a: { set: { x: 1 } } }]);

  it("addTask rejects an entry with no name", () => {
    expect(() => addTask(workflow, {}, "/do")).toThrow("Malformed task entry: no task name found");
  });

  it("replaceTask rejects an entry with no name", () => {
    expect(() => replaceTask(workflow, "/do/a", {})).toThrow(
      "Malformed task entry: no task name found",
    );
  });

  it("addTask rejects an entry with several names", () => {
    const entry = { b: { set: {} }, c: { set: {} } } as unknown as TaskEntry;
    expect(() => addTask(workflow, entry, "/do")).toThrow(
      "Malformed task entry: expected exactly one key but got 2 (b, c)",
    );
  });
});

describe("invalid parent ids", () => {
  const workflow = makeWorkflow([{ a: { set: { x: 1 } } }]);
  const task = { b: { set: { y: 2 } } };

  it.each([
    ["an empty id", ""],
    ["a root slash", "/"],
    ["a missing list", "/missing"],
    ["a non-list property of the root", "/document"],
    ["a path through an unknown task", "/do/ghost/do"],
    ["a property of a non-task object", "/document/dsl"],
    ["a property the task does not have", "/do/a/do"],
  ])("rejects %s", (_label, parentId) => {
    expect(() => addTask(workflow, task, parentId)).toThrow(`Invalid parent: ${parentId}`);
  });

  it("rejects an afterTaskId from another parent", () => {
    expect(() => addTask(workflow, task, "/do", "/other/a")).toThrow(
      'afterTaskId "/other/a" does not belong to parent "/do"',
    );
  });

  it("rejects an afterTaskId missing from the list", () => {
    expect(() => addTask(workflow, task, "/do", "/do/ghost")).toThrow("Task not found: /do/ghost");
  });
});

describe("unresolvable task ids", () => {
  const workflow = makeWorkflow([{ a: { set: { x: 1 } } }]);

  it.each([
    ["a single segment", "/do"],
    ["a scalar owner", "/document/dsl/do/x"],
    ["a non-list container", "/document/name"],
    ["an unknown task", "/do/ghost"],
    ["a path through an unknown task", "/do/ghost/do/x"],
  ])("rejects %s", (_label, taskId) => {
    expect(() => updateTask(workflow, taskId, { set: {} })).toThrow(`Task not found: ${taskId}`);
    expect(() => deleteTask(workflow, taskId)).toThrow(`Task not found: ${taskId}`);
    expect(findTask(workflow, taskId)).toBeUndefined();
    expect(getSiblingTaskNames(workflow, taskId)).toEqual([]);
  });
});

describe("malformed switch items", () => {
  // The SDK turns non-object items and cases into empty objects on load, so the shapes left
  // are an empty item and an item holding several cases.
  const malformedSwitch = [
    {},
    { first: { then: "target" }, second: { then: "target" } },
    { good: { then: "target" } },
  ];

  const build = () =>
    makeWorkflow([{ router: { switch: malformedSwitch } }, { target: { set: { x: 1 } } }]);

  it("renaming the target rewrites only the first case of each item", () => {
    const result = replaceTask(build(), "/do/target", { renamed: { set: { x: 1 } } });
    const items = (listAt(result)[0]!.router as { switch: unknown[] }).switch;

    expect(items[0]).toEqual({});
    expect(items[1]).toEqual({ first: { then: "renamed" }, second: { then: "target" } });
    expect(items[2]).toEqual({ good: { then: "renamed" } });
  });

  it("deleting the target keeps an empty item it cannot read", () => {
    const result = deleteTask(build(), "/do/target");
    const items = (listAt(result)[0]!.router as { switch: unknown[] }).switch;

    expect(items).toEqual([{}]);
  });
});

describe("then rewrites across nested scopes", () => {
  const build = () =>
    makeWorkflow([
      { step: { set: { x: 1 }, then: "inner" } },
      {
        outer: {
          do: [
            { first: { set: { a: 1 }, then: "inner" } },
            { inner: { set: { b: 2 } } },
            { router: { switch: [{ go: { then: "inner" } }] } },
          ],
        },
      },
    ]);

  it("renaming a nested task rewrites its own scope only", () => {
    const result = replaceTask(build(), "/do/outer/do/inner", { renamed: { set: { b: 2 } } });

    const nested = listAt(result, "outer", "do");
    expect(nested.map((e) => Object.keys(e)[0])).toEqual(["first", "renamed", "router"]);
    expect(nested[0]!.first).toMatchObject({ then: "renamed" });
    expect(nested[2]!.router).toMatchObject({ switch: [{ go: { then: "renamed" } }] });
    // The root task naming `inner` lives in another scope and is left alone.
    expect(listAt(result)[0]!.step).toMatchObject({ then: "inner" });
  });

  it("keeping the name rewrites no references", () => {
    const result = replaceTask(build(), "/do/outer/do/inner", { inner: { set: { b: 3 } } });

    expect(listAt(result, "outer", "do")[0]!.first).toMatchObject({ then: "inner" });
  });
});
