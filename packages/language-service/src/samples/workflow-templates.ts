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

import { parse } from "yaml";
import { HELLO_WORLD_SAMPLE, HELLO_WORLD_YAML_SAMPLE } from "./hello-world";
import conditionalTask from "../../../diagram-editor/stories/examples/workflows/conditional-task.yaml?raw";
import doSingle from "../../../diagram-editor/stories/examples/workflows/do-single.yaml?raw";
import forEach from "../../../diagram-editor/stories/examples/workflows/for.yaml?raw";
import callHttp from "../../../diagram-editor/stories/examples/workflows/call-http-query-headers-expressions.yaml?raw";
import callOpenApi from "../../../diagram-editor/stories/examples/workflows/call-openapi.yaml?raw";
import listenToOne from "../../../diagram-editor/stories/examples/workflows/listen-to-one.yaml?raw";
import runShell from "../../../diagram-editor/stories/examples/workflows/run-shell-stdin-and-arguments.yaml?raw";
import scheduleEventDriven from "../../../diagram-editor/stories/examples/workflows/schedule-event-driven.yaml?raw";
import tryCatchRetry from "../../../diagram-editor/stories/examples/workflows/try-catch-retry-inline.yaml?raw";

export type WorkflowTemplate = {
  id: string;
  name: string;
  category: string;
  yaml: string;
  json: string;
};

const workflowTemplateMetadata = [
  {
    id: "call-http-query-headers-expressions",
    name: "HTTP Query, Headers, and Expressions",
    category: "Calls and integrations",
  },
  { id: "call-openapi", name: "OpenAPI Call", category: "Calls and integrations" },
  { id: "conditional-task", name: "Conditional Task", category: "Control flow" },
  { id: "do-single", name: "Single Task", category: "Basics" },
  { id: "for", name: "For Each", category: "Control flow" },
  { id: "listen-to-one", name: "Listen to One Event", category: "Events and schedules" },
  { id: "run-shell-stdin-and-arguments", name: "Run a Shell Command", category: "Run commands" },
  { id: "schedule-event-driven", name: "Event-Driven Schedule", category: "Events and schedules" },
  { id: "try-catch-retry-inline", name: "Inline Try, Catch, and Retry", category: "Control flow" },
] as const;

const workflowFiles: Record<(typeof workflowTemplateMetadata)[number]["id"], string> = {
  "conditional-task": conditionalTask,
  "do-single": doSingle,
  for: forEach,
  "listen-to-one": listenToOne,
  "run-shell-stdin-and-arguments": runShell,
  "schedule-event-driven": scheduleEventDriven,
  "try-catch-retry-inline": tryCatchRetry,
  "call-http-query-headers-expressions": callHttp,
  "call-openapi": callOpenApi,
};

const toJson = (yaml: string) => JSON.stringify(parse(yaml), null, 2);
const stripStorySchemaDirective = (yaml: string) =>
  yaml.replace(/^#\s*yaml-language-server:\s*\$schema=.*(?:\r?\n|$)/gm, "");

export const WORKFLOW_TEMPLATES: WorkflowTemplate[] = [
  {
    id: "hello-world",
    name: "Hello World",
    category: "Getting started",
    yaml: HELLO_WORLD_YAML_SAMPLE,
    json: HELLO_WORLD_SAMPLE,
  },
  ...workflowTemplateMetadata.map((template) => {
    const yaml = stripStorySchemaDirective(workflowFiles[template.id]);
    return { ...template, yaml, json: toJson(yaml) };
  }),
];
