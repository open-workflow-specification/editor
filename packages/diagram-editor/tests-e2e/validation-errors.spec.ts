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

import { test, expect, type Locator } from "@playwright/test";
import { CHARGE_PAYMENT } from "./fixtures/nodes";
import { STORIES, errorMarkers, openStory, selectNode, sidebar } from "./test-utils";

test.describe("validation errors", () => {
  test("a workflow-level error is listed from the side panel's error badge", async ({ page }) => {
    await openStory(page, STORIES.documentError);

    // An unsupported DSL version belongs to no task, so it is a general error.
    const badge: Locator = page.getByTestId("sidebar-errors-badge");
    await expect(badge).toHaveText("1");
    await badge.click();

    await expect(sidebar(page)).toHaveAttribute("data-state", "expanded");
    await expect(page.getByTestId("sidebar-errors")).toContainText("does not satisfy");
  });

  test("a nested task's error marks that task and is listed when it is selected", async ({
    page,
  }) => {
    await openStory(page, STORIES.nestedNodeError, { isReadOnly: true });

    await expect(page.getByTestId(`${CHARGE_PAYMENT.testId}-error`)).toBeVisible();
    await expect(errorMarkers(page)).toHaveCount(1);

    await selectNode(page, CHARGE_PAYMENT);
    await expect(page.getByTestId("node-details").getByTestId("sidebar-errors")).toContainText(
      "must have required property 'endpoint'",
    );
  });
});
