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

import { expect, type Download, type Locator, type Page } from "@playwright/test";
import type { NodeRef } from "../fixtures/nodes";

/** The side panel, which carries its open state in `data-state`. */
export const sidebar = (page: Page): Locator => page.locator('[data-slot="sidebar"]');

/** The side panel showing a selected node. */
export const nodePanel = (page: Page): Locator =>
  page.getByRole("complementary", { name: "Node details panel" });

/** The edit form of the selected task. */
export const taskForm = (page: Page): Locator =>
  page.getByRole("form", { name: "Task properties" });

/** The edit form's Apply button. */
export const applyButton = (page: Page): Locator =>
  page.getByRole("button", { name: "Apply", exact: true });

/** Opens the side panel on the workflow details. */
export async function openWorkflowDetails(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Toggle Sidebar" }).click();
  await expect(sidebar(page)).toHaveAttribute("data-state", "expanded");
  await expect(page.getByTestId("workflow-info")).toBeVisible();
}

/**
 * Selects a node and waits until the side panel header names it. The details view stays mounted
 * across selections, so only the header proves the panel shows the new node.
 */
export async function selectNode(page: Page, node: NodeRef): Promise<void> {
  // Containers hold their nested nodes in the middle, so click the node's own top-left corner.
  await page.getByTestId(node.testId).click({ position: { x: 12, y: 8 } });
  const header: Locator = nodePanel(page).locator('[data-slot="sidebar-header"]');
  await expect(header.getByText(node.name, { exact: true })).toBeVisible();
  await expect(header.getByText(node.type, { exact: true })).toBeVisible();
}

/** Clears the selection by clicking empty canvas, which brings back the workflow details. */
export async function clearSelection(page: Page): Promise<void> {
  await page.locator(".react-flow__pane").click({ position: { x: 5, y: 5 } });
  await expect(page.getByTestId("workflow-info")).toBeVisible();
}

/** Asserts that nothing inside `scope` can change the workflow; drill rows and help buttons only navigate. */
export async function expectNoEditingControls(scope: Locator): Promise<void> {
  await expect(
    scope.locator(
      "input:not([disabled]):not([readonly]), textarea:not([disabled]):not([readonly]), " +
        "[contenteditable='true'], [role='combobox']:not([disabled]), [role='switch']:not([disabled])",
    ),
  ).toHaveCount(0);
  await expect(scope.getByRole("button", { name: /^(Apply|Cancel)\b/ })).toHaveCount(0);
  await expect(scope.getByRole("button", { name: /^Add / })).toHaveCount(0);
  await expect(scope.getByRole("button", { name: /remove|delete/i })).toHaveCount(0);
}

/** Reads a finished download as text. */
export async function readDownload(download: Download): Promise<string> {
  const stream: NodeJS.ReadableStream = await download.createReadStream();
  let text: string = "";
  for await (const chunk of stream) {
    text += chunk.toString();
  }
  return text;
}
