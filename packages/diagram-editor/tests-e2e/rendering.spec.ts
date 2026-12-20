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
import { allTaskTypesNode } from "./fixtures/nodes";
import { STORIES, edges, errorMarkers, errorPage, isLaidOutInside, openStory } from "./test-utils";

test.describe("diagram rendering", () => {
  test("renders a valid workflow's start, end, edges, nested tasks and edge labels, with no errors", async ({
    page,
  }) => {
    await openStory(page, STORIES.allTaskTypes);

    await expect(page.getByTestId("start-node-root-entry-node")).toBeVisible();
    await expect(page.getByTestId("end-node-root-exit-node")).toBeVisible();
    await expect(edges(page)).not.toHaveCount(0);
    await expect(page.getByText("verified", { exact: true })).toBeVisible();

    const container: Locator = page.getByTestId(allTaskTypesNode("forTask").testId);
    const nested: Locator = page.getByTestId(allTaskTypesNode("assignRole").testId);
    await expect.poll(() => isLaidOutInside(nested, container)).toBe(true);

    await expect(errorPage(page)).toHaveCount(0);
    await expect(page.getByTestId("sidebar-errors-badge")).toHaveCount(0);
    await expect(errorMarkers(page)).toHaveCount(0);
  });
});
