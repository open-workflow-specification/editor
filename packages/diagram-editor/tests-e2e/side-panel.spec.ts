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

import { test, expect, type Download, type Locator } from "@playwright/test";
import { ALL_TASK_TYPES_NODES, allTaskTypesNode, type NodeRef } from "./fixtures/nodes";
import {
  STORIES,
  applyButton,
  type BoundingBox,
  expectNoEditingControls,
  nodePanel,
  nodes,
  openStory,
  openWorkflowDetails,
  readDownload,
  selectNode,
  sidebar,
  taskForm,
} from "./test-utils";

/** One node per edit form shape: a leaf task, ordered cases, a loop container, a try/catch container. */
const EDIT_FORM_SHAPES: readonly NodeRef[] = [
  "callHttpTask",
  "switchTask",
  "forTask",
  "tryTask",
].map(allTaskTypesNode);

test.describe("side panel", () => {
  test("in edit mode, a node of each form shape opens its edit form", async ({ page }) => {
    await openStory(page, STORIES.allTaskTypes);

    for (const node of EDIT_FORM_SHAPES) {
      await test.step(node.name, async () => {
        await selectNode(page, node);
        await expect(taskForm(page)).toBeVisible();
        await expect(applyButton(page)).toBeDisabled();
      });
    }
  });

  test("in read-only mode, every node shows its details and nothing can be edited", async ({
    page,
  }) => {
    await openStory(page, STORIES.allTaskTypes, { isReadOnly: true });

    await openWorkflowDetails(page);
    await expect(page.getByTestId("workflow-info")).toContainText("all-task-types");
    await expectNoEditingControls(sidebar(page));

    for (const node of ALL_TASK_TYPES_NODES) {
      await test.step(node.name, async () => {
        await selectNode(page, node);
        await expect(page.getByTestId("node-details")).toBeVisible();
        await expectNoEditingControls(nodePanel(page));
      });
    }

    await test.step("the diagram ignores Delete and drags", async () => {
      const nodeCount: number = await nodes(page).count();
      await page.keyboard.press("Delete");
      await expect(nodes(page)).toHaveCount(nodeCount);

      const dragged: Locator = page.getByTestId(allTaskTypesNode("raiseErrorTask").testId);
      const before: BoundingBox | null = await dragged.boundingBox();
      if (before === null) throw new Error("The dragged node has no box");
      await page.mouse.move(before.x + 12, before.y + 8);
      await page.mouse.down();
      await page.mouse.move(before.x + 112, before.y + 108, { steps: 5 });
      await page.mouse.up();
      expect(await dragged.boundingBox()).toEqual(before);
    });
  });

  test("downloads the workflow as a Mermaid file", async ({ page }) => {
    await openStory(page, STORIES.allTaskTypes);
    await openWorkflowDetails(page);

    const downloadPromise: Promise<Download> = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download as Mermaid File" }).click();
    const download: Download = await downloadPromise;

    expect(download.suggestedFilename()).toBe("all-task-types.mmd");
    const content: string = await readDownload(download);
    expect(content).toContain("flowchart");
    expect(content).toContain("callHttpTask");
  });
});
