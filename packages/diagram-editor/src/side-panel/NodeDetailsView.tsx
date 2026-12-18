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
import { dump } from "js-yaml";
import { useI18n } from "@openworkflowspec/i18n";
import type { BaseNodeData } from "@/react-flow/nodes/Nodes";
import { YamlField } from "./Fields";
import { TaskForm } from "./forms/TaskForm";
import { useDiagramEditorContext } from "@/store/DiagramEditorContext";
import { getNodeErrors, type ValidationError } from "@/core";
import { ErrorSection, type ErrorItem } from "./ErrorsSection";
import { useTaskValidation } from "./forms/validation";
import { resolveFormNodeType, useSelectedTask } from "./selectedTask";

type NodeDetailsViewProps = {
  node: RF.Node<BaseNodeData>;
};

/**
 * The reference of the task the node edits. The Try and Catch nodes have none of their own: they
 * edit their try/catch task, the parent node, so its errors are theirs too.
 */
function resolveTaskReference(node: RF.Node<BaseNodeData>, nodes: RF.Node[]): string | undefined {
  if (node.data.taskReference !== undefined) return node.data.taskReference;
  if (node.data.task === undefined || node.parentId === undefined) return undefined;
  const parent: RF.Node | undefined = nodes.find((candidate) => candidate.id === node.parentId);
  const parentData: Partial<BaseNodeData> | undefined = parent?.data;
  return parentData?.taskReference;
}

export function NodeDetailsView({ node }: NodeDetailsViewProps) {
  const { t } = useI18n();
  const { errors, taskReferences, isReadOnly, nodes } = useDiagramEditorContext();
  const { taskValidation } = useTaskValidation();
  const task = useSelectedTask(node);
  const taskReference = resolveTaskReference(node, nodes);
  const formNodeType = resolveFormNodeType(node, task);

  /* Layout-only nodes (entry/exit/start/end) have no taskReference. Only read-only mode lists them all */
  const nodeErrors: ValidationError[] =
    isReadOnly && taskReference ? getNodeErrors(errors, taskReference, taskReferences) : [];
  /* The list shows messages only, so errors that differ only by schema path would read as duplicates */
  const readOnlyErrorItems: ErrorItem[] = [
    ...new Set(nodeErrors.map((error) => error.message)),
  ].map((message) => ({ message }));
  /* In edit mode the form shows every error it can place; only the unplaced ones are listed here */
  const unplacedErrorItems: ErrorItem[] = Object.entries(taskValidation.unplacedErrors).map(
    ([field, message]) => (field === "" ? { message } : { message, field }),
  );
  const errorItems: ErrorItem[] = isReadOnly ? readOnlyErrorItems : unplacedErrorItems;

  const hasTask = task !== undefined && formNodeType !== undefined;

  if (errorItems.length === 0 && !hasTask) {
    return <p className="dec-sidebar-hint-text">{t("sidebar.noDetails")}</p>;
  }

  /* The whole task's YAML, so it belongs to the top level, not to a drilled-in level */
  const source = isReadOnly && task !== undefined && (
    <>
      <div className="dec-sidebar-section-spacer" />
      <YamlField
        yaml={dump(task, { indent: 2, lineWidth: -1 })}
        summary={t("sidebar.viewSource")}
      />
    </>
  );

  return (
    <div data-testid="node-details">
      <ErrorSection items={errorItems} />

      {hasTask && formNodeType !== undefined ? (
        <TaskForm
          nodeType={formNodeType}
          task={task}
          nodeId={node.id}
          taskReference={taskReference}
          topLevelFooter={source}
        />
      ) : (
        source
      )}
    </div>
  );
}
