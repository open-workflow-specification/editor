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

import { workflowSchema, type Specification } from "@openworkflowspec/sdk";
import { isObjectNotArray } from "./utils";

// Keys shared by all run process types (await, return)
let runSharedKeys: ReadonlySet<string> | undefined;

// Returns process type, skipping shared keys
export function getRunSharedKeys(): ReadonlySet<string> {
  if (runSharedKeys === undefined) {
    const defs = (workflowSchema as Record<string, unknown>).$defs;
    const runTask = isObjectNotArray(defs) ? defs.runTask : undefined;
    const parts = isObjectNotArray(runTask) && Array.isArray(runTask.allOf) ? runTask.allOf : [];
    const run = parts
      .map((part: unknown) => {
        if (!isObjectNotArray(part)) return undefined;
        const { properties } = part;
        return isObjectNotArray(properties) ? properties.run : undefined;
      })
      .find(isObjectNotArray);

    runSharedKeys = new Set(isObjectNotArray(run?.properties) ? Object.keys(run.properties) : []);
  }

  return runSharedKeys;
}

// Keys a listen strategy may hold beside the one naming it (until)
let listenModifierKeys: ReadonlySet<string> | undefined;

/** Each consumption strategy's optional properties, read from the raw schema. */
function getListenModifierKeys(): ReadonlySet<string> {
  if (listenModifierKeys === undefined) {
    const defs = (workflowSchema as Record<string, unknown>).$defs;
    const strategy = isObjectNotArray(defs) ? defs.eventConsumptionStrategy : undefined;
    const options =
      isObjectNotArray(strategy) && Array.isArray(strategy.oneOf) ? strategy.oneOf : [];
    listenModifierKeys = new Set(
      options.flatMap((option: unknown) => {
        if (!isObjectNotArray(option) || !isObjectNotArray(option.properties)) return [];
        const required = Array.isArray(option.required) ? option.required : [];
        return Object.keys(option.properties).filter((key) => !required.includes(key));
      }),
    );
  }
  return listenModifierKeys;
}

/* Not the first key, the shared keys (i.e await, return) may be written first */
export function getRunSubType(task: Specification.RunTask): string | undefined {
  const run: unknown = task.run;
  if (!isObjectNotArray(run)) {
    return undefined;
  }
  const shared = getRunSharedKeys();
  return Object.keys(run).find((key) => !shared.has(key));
}

/* Not the first key: `until` may be written before the strategy (any) */
export function getListenSubType(task: Specification.ListenTask): string | undefined {
  const to: unknown = task.listen?.to;
  if (!isObjectNotArray(to)) return undefined;
  const modifiers = getListenModifierKeys();
  return Object.keys(to).find((key) => !modifiers.has(key));
}

export function getCallSubType(task: Specification.CallTask): string | undefined {
  return typeof task.call === "string" ? task.call : undefined;
}
