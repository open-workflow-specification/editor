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
import { GET_PET } from "./fixtures/nodes";
import {
  STORIES,
  applyButton,
  clearSelection,
  openStory,
  readToolbarContent,
  selectNode,
  taskForm,
} from "./test-utils";

test.describe("task editing", () => {
  test("an applied edit is saved, shown on reselect, and undone and redone from the toolbar", async ({
    page,
  }) => {
    await openStory(page, STORIES.undoRedo);
    await selectNode(page, GET_PET);

    const method: Locator = taskForm(page).getByRole("textbox", { name: "Method", exact: true });
    await expect(method).toHaveValue("get");
    await method.fill("post");
    await applyButton(page).click();
    await expect(applyButton(page)).toBeDisabled();
    expect(await readToolbarContent(page)).toMatch(/method:\s*post/);

    await clearSelection(page);
    await selectNode(page, GET_PET);
    await expect(method).toHaveValue("post");

    // Undo and redo are checked on the saved content, which is what they change.
    for (const { button, value } of [
      { button: "Undo", value: "get" },
      { button: "Redo", value: "post" },
    ]) {
      await test.step(button, async () => {
        await page.getByRole("button", { name: button }).click();
        await expect
          .poll(() => readToolbarContent(page))
          .toMatch(new RegExp(`method:\\s*${value}`));
      });
    }
  });
});
