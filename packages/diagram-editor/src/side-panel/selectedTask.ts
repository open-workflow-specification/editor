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

import * as React from "react";
import type * as RF from "@xyflow/react";
import { GraphNodeType } from "@openworkflowspec/sdk";
import type { BaseNodeData } from "@/react-flow/nodes/Nodes";
import { CATCH_CONTAINER_NODE_TYPE } from "@/core/schemaWalker";
import { findTask } from "@/core/workflowEditing";
import { getTaskTypeKey } from "@/core/taskTypes";
import { useDiagramEditorContext } from "@/store/DiagramEditorContext";

/**
 * Returns the task id used to locate and update the task in the workflow model. The Try and Catch
 * nodes (and the catch container) edit their try/catch task, the parent node.
 */
export function resolveTaskId(node: RF.Node<BaseNodeData>): string {
  if (
    (node.type === GraphNodeType.Try ||
      node.type === GraphNodeType.Catch ||
      node.type === CATCH_CONTAINER_NODE_TYPE) &&
    node.parentId !== undefined
  ) {
    return node.parentId;
  }
  return node.id;
}

/**
 * Resolves the effective form node type for the given node and task.
 * Derives the type directly from the workflow task so the form and its fields update
 * synchronously when the task type changes in the model, without waiting for diagram layout.
 * Falls back to `node.type` when the task type cannot be determined.
 */
export function resolveFormNodeType(
  node: RF.Node<BaseNodeData>,
  task: Record<string, unknown> | undefined,
): string | undefined {
  return (task ? getTaskTypeKey(task) : undefined) ?? node.type;
}

/**
 * The task the side panel edits for `node`, read from the workflow model. The node's own copy
 * (`node.data.task`) is only refreshed once the diagram has laid out a changed workflow, so right
 * after an Apply, undo/redo or content change it still holds the previous task: a form built from
 * it would show that task, then drop any edit made meanwhile when the copy caught up.
 * Falls back to the node's copy when the model doesn't have the task (yet).
 */
export function useSelectedTask(node: RF.Node<BaseNodeData>): Record<string, unknown> | undefined {
  const { model } = useDiagramEditorContext();
  const taskId = resolveTaskId(node);
  const nodeTask = node.data.task;
  return React.useMemo(() => {
    if (nodeTask === undefined) return undefined;
    const fromModel = model === null ? undefined : findTask(model, taskId);
    // Plain data, like the node's copy: the model holds SDK class instances
    return fromModel === undefined
      ? (nodeTask as Record<string, unknown>)
      : (structuredClone(fromModel) as Record<string, unknown>);
  }, [model, taskId, nodeTask]);
}
