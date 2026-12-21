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

/*
 * Diagram nodes the e2e tests select, with the name and type label their side panel header shows.
 */

/** A diagram node: its test id, and the name and type label its side panel header shows. */
export type NodeRef = {
  readonly testId: string;
  readonly name: string;
  readonly type: string;
};

/** Every selectable node of the all-task-types story, one or more per task type and container. */
export const ALL_TASK_TYPES_NODES: readonly NodeRef[] = [
  { testId: "call-node-/do/callHttpTask", name: "callHttpTask", type: "CALL" },
  { testId: "set-node-/do/setContextTask", name: "setContextTask", type: "SET" },
  { testId: "run-node-/do/runScriptTask", name: "runScriptTask", type: "RUN" },
  { testId: "wait-node-/do/waitTask", name: "waitTask", type: "WAIT" },
  { testId: "fork-node-/do/forkTask", name: "forkTask", type: "FORK" },
  { testId: "call-node-/do/forkTask/fork/branches/notifyEmail", name: "notifyEmail", type: "CALL" },
  { testId: "call-node-/do/forkTask/fork/branches/notifySlack", name: "notifySlack", type: "CALL" },
  { testId: "listen-node-/do/listenTask", name: "listenTask", type: "LISTEN" },
  { testId: "emit-node-/do/emitTask", name: "emitTask", type: "EMIT" },
  { testId: "for-node-/do/forTask", name: "forTask", type: "FOR" },
  { testId: "call-node-/do/forTask/do/assignRole", name: "assignRole", type: "CALL" },
  { testId: "try-catch-node-/do/tryTask", name: "tryTask", type: "TRY...CATCH" },
  { testId: "try-node-/do/tryTask/try", name: "tryTask (try)", type: "TRY" },
  { testId: "call-node-/do/tryTask/try/fetchPreferences", name: "fetchPreferences", type: "CALL" },
  { testId: "catch-container-node-/do/tryTask/catch/do", name: "tryTask (catch)", type: "CATCH" },
  {
    testId: "set-node-/do/tryTask/catch/do/setDefaultPreferences",
    name: "setDefaultPreferences",
    type: "SET",
  },
  { testId: "switch-node-/do/switchTask", name: "switchTask", type: "SWITCH" },
  { testId: "do-node-/do/doNestedTask", name: "doNestedTask", type: "DO" },
  { testId: "call-node-/do/doNestedTask/do/enrichProfile", name: "enrichProfile", type: "CALL" },
  { testId: "set-node-/do/doNestedTask/do/storeProfile", name: "storeProfile", type: "SET" },
  { testId: "raise-node-/do/raiseErrorTask", name: "raiseErrorTask", type: "RAISE" },
];

/** Looks up an all-task-types node by name, failing loudly when it isn't in the list. */
export function allTaskTypesNode(name: string): NodeRef {
  const node: NodeRef | undefined = ALL_TASK_TYPES_NODES.find(
    (candidate: NodeRef) => candidate.name === name,
  );
  if (node === undefined) throw new Error(`No all-task-types node named "${name}"`);
  return node;
}

/** The only task of the undo-redo story's workflow. */
export const GET_PET: NodeRef = { testId: "call-node-/do/getPet", name: "getPet", type: "CALL" };

/** The task with the error in the nested-node-error story. */
export const CHARGE_PAYMENT: NodeRef = {
  testId: "call-node-/do/processItems/do/chargePayment",
  name: "chargePayment",
  type: "CALL",
};
