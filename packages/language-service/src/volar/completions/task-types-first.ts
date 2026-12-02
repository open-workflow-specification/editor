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

import type { CompletionList, LanguageServicePlugin } from "@volar/language-service";
import { workflowSchema } from "@openworkflowspec/sdk";
import { transformCompletions } from "./transform-completions";

type Schema = { $ref?: string; oneOf?: Schema[]; properties?: Record<string, unknown> };

const DEFS = (workflowSchema as { $defs: Record<string, Schema> }).$defs;

/** The task type keys (`call`, `do`…), one per task definition (`callTask`…). */
const TASK_TYPES = new Set(
  (DEFS.task?.oneOf ?? []).map((task) => task.$ref?.split("/").pop()?.replace(/Task$/, "")),
);

/** The fields every task can have (`if`, `input`, `then`…). */
const COMMON_FIELDS = new Set(Object.keys(DEFS.taskBase?.properties ?? {}));

/**
 * Wraps a schema plugin so that, while a task's type is still to be chosen, its completions list
 * the task types first, then the fields every task has, then those of one type (`catch`, `with`…).
 */
export function withTaskTypesFirst(plugin: LanguageServicePlugin): LanguageServicePlugin {
  return transformCompletions(plugin, (list) => (offersTaskTypes(list) ? grouped(list) : list));
}

/** Whether `list` offers a choice of task type: the task's type is still to be chosen. */
export function offersTaskTypes(list: CompletionList): boolean {
  return list.items.filter((item) => TASK_TYPES.has(item.label)).length > 1;
}

function grouped(list: CompletionList): CompletionList {
  const group = (label: string) => (TASK_TYPES.has(label) ? 0 : COMMON_FIELDS.has(label) ? 1 : 2);
  return {
    ...list,
    items: list.items.map((item) => ({
      ...item,
      sortText: `${group(item.label)}${item.sortText ?? item.label}`,
    })),
  };
}
