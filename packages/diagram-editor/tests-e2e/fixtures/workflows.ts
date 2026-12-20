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
 * Workflow texts the e2e tests load through the `content` prop and `setContent()`.
 */

/** The undo-redo story's workflow name, as `getContent()` serialises it. */
export const UNDO_REDO_WORKFLOW_NAME: string = "bearer-auth";

const DOCUMENT: string = `document:
  dsl: '1.0.3'
  namespace: e2e
  name: NAME
  version: '1.0.0'
`;

const documentNamed = (name: string): string => DOCUMENT.replace("NAME", name);

/** A workflow that loads: its text, its document name and the test id of its only node. */
type LoadableWorkflow = {
  readonly text: string;
  readonly name: string;
  readonly node: string;
};

/** Text that can't be parsed, and a piece of it the Parsing Error snippet shows. */
export type MalformedContent = { readonly text: string; readonly snippet: string };

/** A valid YAML workflow with one set task. */
export const VALID_YAML: LoadableWorkflow = {
  text: `${documentNamed("yaml-workflow")}do:
  - greet:
      set:
        hello: world
`,
  name: "yaml-workflow",
  node: "set-node-/do/greet",
};

/** A valid JSON workflow with one wait task. */
export const VALID_JSON: LoadableWorkflow = {
  text: JSON.stringify({
    document: { dsl: "1.0.3", namespace: "e2e", name: "json-workflow", version: "1.0.0" },
    do: [{ pause: { wait: { seconds: 1 } } }],
  }),
  name: "json-workflow",
  node: "wait-node-/do/pause",
};

/** YAML with a flow sequence that is never closed. */
export const MALFORMED_YAML: MalformedContent = {
  text: `${documentNamed("malformed")}do:
  - greet: [unclosed
`,
  snippet: "[unclosed",
};

/** JSON cut off inside the task list. */
export const MALFORMED_JSON: MalformedContent = {
  text: '{"document": {"dsl": "1.0.3", "name": "malformed"}, "do": [',
  snippet: '"do": [',
};

/** Parses, but its only task has no type, so it can't be drawn. */
export const UNDRAWABLE: { readonly text: string; readonly message: string } = {
  text: `${documentNamed("undrawable")}do:
  - hello:
`,
  message: "Unable to defined task type of task named 'hello'",
};

/** Parses and draws, but its call task misses the required endpoint. */
export const INCOMPLETE: { readonly text: string; readonly node: string } = {
  text: `${documentNamed("incomplete")}do:
  - incompleteCall:
      call: http
      with:
        method: get
`,
  node: "call-node-/do/incompleteCall",
};
