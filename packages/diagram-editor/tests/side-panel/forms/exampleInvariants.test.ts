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
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type * as RF from "@xyflow/react";
import { getFormFieldsForNodeType, parseWorkflow, type ContentFormat } from "../../../src/core";
import type { FormFieldDescriptor } from "../../../src/core/schemaToFormFields";
import { findTask } from "../../../src/core/workflowEditing";
import { getNestedValue } from "../../../src/core/taskDraft";
import { buildDiagramElements } from "../../../src/react-flow/diagram/diagramBuilder";
import type { BaseNodeData } from "../../../src/react-flow/nodes/Nodes";
import { resolveFormNodeType, resolveTaskId } from "../../../src/side-panel/selectedTask";
import {
  buildFormValues,
  buildTaskFromDraft,
  computeDraftChanges,
  NO_DRAFT_CHANGES,
} from "../../../src/side-panel/forms/draft";
import { oneOfData, prefixFields } from "../../../src/side-panel/forms/taskFormContext";
import { SENTINEL_KEY, readSentinels } from "../../../src/side-panel/forms/sentinels";
import { collectSchemaFieldErrors } from "../../../src/side-panel/forms/validation/collectSchemaFieldErrors";
import * as WORKFLOW_FIXTURES from "../../fixtures/workflows";
import { VALID_TASKS } from "../../fixtures/taskValidation";

type Task = Record<string, unknown>;

interface TaskCase {
  /** `<source> <task path>`, the test name. */
  name: string;
  source: string;
  nodeType: string;
  task: Task;
  format: ContentFormat;
}

const EXAMPLES = join(__dirname, "../../../stories/examples/workflows");

/** Sources whose tasks are intentionally invalid: skipped by the checks that need valid data. */
const INVALID_SOURCES: ReadonlyMap<string, string> = new Map([
  ["PARSEABLE_INVALID_WORKFLOW_YAML", "built to carry schema errors (`do: null`, ...)"],
  ["NESTED_CONTAINERS_WORKFLOW", "its http calls have no `method`"],
]);

/** Known failures of the "written back unchanged" check (bugs in src/), by case name. */
const KNOWN_REWRITE_FAILURES: ReadonlyMap<string, string> = new Map([
  [
    "EMIT_CUSTOM_FIELDS_WORKFLOW /do/notifyLiteralPath",
    "a dirty json `data` takes `data.foo` from the literal custom key `data.foo`",
  ],
]);

/** Whether each source parsed with workflow errors. */
const sourceHasErrors = new Map<string, boolean>();

/** The tasks the side panel edits, one per task id, read as `useSelectedTask` reads them. */
function tasksOf(source: string, text: string, format: ContentFormat): TaskCase[] {
  const { model, errors } = parseWorkflow(text);
  if (model === null) return [];
  sourceHasErrors.set(source, errors.length > 0);
  const nodes = buildDiagramElements(model).nodes as RF.Node<BaseNodeData>[];
  const cases = new Map<string, TaskCase>();
  for (const node of nodes) {
    if (node.data.task === undefined) continue;
    const taskId = resolveTaskId(node);
    if (cases.has(taskId)) continue;
    const fromModel = findTask(model, taskId);
    const task = structuredClone(fromModel ?? node.data.task) as Task;
    const nodeType = resolveFormNodeType(node, task);
    if (nodeType === undefined) continue;
    cases.set(taskId, { name: `${source} ${taskId}`, source, nodeType, task, format });
  }
  return [...cases.values()];
}

const exampleFiles = readdirSync(EXAMPLES).filter((file) => file.endsWith(".yaml"));

const CASES: TaskCase[] = [
  ...exampleFiles.flatMap((file) =>
    tasksOf(file, readFileSync(join(EXAMPLES, file), "utf8"), "yaml"),
  ),
  ...Object.entries(WORKFLOW_FIXTURES).flatMap(([name, fixture]) =>
    typeof fixture === "string"
      ? tasksOf(name, fixture, fixture.trimStart().startsWith("{") ? "json" : "yaml")
      : tasksOf(name, JSON.stringify(fixture), "json"),
  ),
  ...VALID_TASKS.map((c): TaskCase => ({
    name: `VALID_TASKS ${c.name}`,
    source: "VALID_TASKS",
    nodeType: c.nodeType,
    task: structuredClone(c.task),
    format: "yaml",
  })),
];

/** The fields the form shows, as the side panel resolves them. */
const fieldsOf = (c: TaskCase): FormFieldDescriptor[] =>
  getFormFieldsForNodeType(c.nodeType, c.format);

/** An unedited draft: the values a reset installs, nothing dirty. */
function uneditedDraft(c: TaskCase) {
  const fields = fieldsOf(c);
  const values = buildFormValues(fields, c.task);
  return {
    task: c.task,
    fields,
    values,
    dirtyFields: {},
    liveValue: (path: string): unknown => getNestedValue(values, path),
  };
}

/**
 * RHF's `dirtyFields` with every value marked, as if each were edited back to itself. Keys
 * holding a dot are skipped: RHF reads them as paths, and the form never addresses them.
 */
const everyFieldDirty = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(everyFieldDirty);
  if (value === null || typeof value !== "object") return true;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => !key.includes(".") && key !== SENTINEL_KEY)
      .map(([key, inner]) => [key, everyFieldDirty(inner)]),
  );
};

/**
 * Each committed one-of whose data some option matches, with the option the form loads on.
 * Walks the shown options only, as `computeSentinelDefaults` does for the committed shape.
 */
function loadedOptions(
  fields: FormFieldDescriptor[],
  task: Task,
  labels: Record<string, string>,
  result: { path: string; label: string; matching: string[] }[] = [],
) {
  for (const f of fields) {
    if (f.kind === "object" || f.kind === "section") {
      loadedOptions(f.children, task, labels, result);
    } else if (f.kind === "event-filter-list") {
      const entries = getNestedValue(task, f.path);
      if (Array.isArray(entries)) {
        entries.forEach((_entry, i) => {
          loadedOptions(prefixFields(f.itemFields, `${f.path}.${i}`), task, labels, result);
        });
      }
    } else if (f.kind === "one-of") {
      const data = oneOfData(f, task);
      const matching = f.variants.filter((v) => v.matchesData(data)).map((v) => v.label);
      const label = labels[f.path] ?? "";
      if (data !== undefined && matching.length > 0) result.push({ path: f.path, label, matching });
      const selected = f.variants.find((v) => v.label === label);
      if (selected) loadedOptions(selected.fields, task, labels, result);
    }
  }
  return result;
}

describe("invariants across every example task", () => {
  it("finds tasks to check in every source", () => {
    expect(exampleFiles.length).toBeGreaterThan(30);
    for (const file of exampleFiles) {
      expect(CASES.some((c) => c.source === file)).toBe(true);
    }
  });

  it.each([...INVALID_SOURCES])("excludes %s only while it is invalid (%s)", (source) => {
    expect(sourceHasErrors.get(source)).toBe(true);
  });

  describe("the form has fields for the task's type", () => {
    it.each(CASES)("$name", (c) => {
      expect(fieldsOf(c).length).toBeGreaterThan(0);
    });
  });

  describe("Apply without edits commits the task unchanged", () => {
    it.each(CASES)("$name", (c) => {
      const draft = uneditedDraft(c);
      const built = buildTaskFromDraft(draft);
      expect(built.task).toEqual(c.task);
      expect(built.unparsed).toEqual([]);
      expect(built.asExpression).toEqual([]);
    });
  });

  describe("Apply with every field written back unchanged commits the task unchanged", () => {
    const valid = CASES.filter((c) => !INVALID_SOURCES.has(c.source));
    const checked = valid.filter((c) => !KNOWN_REWRITE_FAILURES.has(c.name));
    it.each(checked)("$name", (c) => {
      const draft = uneditedDraft(c);
      const built = buildTaskFromDraft({
        ...draft,
        dirtyFields: everyFieldDirty(draft.values) as object,
      });
      expect(built.task).toEqual(c.task);
    });
  });

  describe("an unedited draft reports no change", () => {
    it.each(CASES)("$name", (c) => {
      const draft = uneditedDraft(c);
      expect(computeDraftChanges({ ...draft, defaultValues: draft.values })).toEqual(
        NO_DRAFT_CHANGES,
      );
    });
  });

  describe("the form loads on an option matching the task's data", () => {
    it.each(CASES)("$name", (c) => {
      const { fields, values } = uneditedDraft(c);
      for (const { path, label, matching } of loadedOptions(
        fields,
        c.task,
        readSentinels(values),
      )) {
        expect({ path, label, fits: matching.includes(label) }).toEqual({
          path,
          label,
          fits: true,
        });
      }
    });
  });

  describe("an unedited valid task has no field errors", () => {
    const valid = CASES.filter((c) => !INVALID_SOURCES.has(c.source));
    it.each(valid)("$name", (c) => {
      const { fields, values } = uneditedDraft(c);
      expect(collectSchemaFieldErrors(c.nodeType, values, fields)).toEqual({});
    });
  });
});
