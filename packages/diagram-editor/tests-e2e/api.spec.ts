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
  INCOMPLETE,
  MALFORMED_JSON,
  MALFORMED_YAML,
  UNDO_REDO_WORKFLOW_NAME,
  UNDRAWABLE,
  VALID_JSON,
  VALID_YAML,
} from "./fixtures/workflows";
import { STORIES, editorApi, errorPage, openStory, type EditorApi } from "./test-utils";

test.describe("editor API", () => {
  test("setContent, getContent, undo and redo move between loaded workflows", async ({ page }) => {
    await openStory(page, STORIES.undoRedo);
    const api: EditorApi = editorApi(page);
    const undoButton: Locator = page.getByRole("button", { name: "Undo" });
    const redoButton: Locator = page.getByRole("button", { name: "Redo" });
    expect(await api.getContent()).toContain(UNDO_REDO_WORKFLOW_NAME);

    await api.setContent(VALID_YAML.text);
    await expect(page.getByTestId(VALID_YAML.node)).toBeVisible();
    await expect.poll(api.getContent).toContain(VALID_YAML.name);
    await expect(undoButton).toBeEnabled();

    await api.setContent(VALID_JSON.text);
    await expect(page.getByTestId(VALID_JSON.node)).toBeVisible();
    await expect.poll(api.getContent).toMatch(/^\{/);
    await expect.poll(api.getContent).toContain(VALID_JSON.name);

    await api.undo();
    await expect(page.getByTestId(VALID_YAML.node)).toBeVisible();
    await expect.poll(api.getContent).toContain(VALID_YAML.name);

    await api.undo();
    await expect(page.getByTestId(GET_PET.testId)).toBeVisible();
    await expect.poll(api.getContent).toContain(UNDO_REDO_WORKFLOW_NAME);
    await expect(undoButton).toBeDisabled();
    await expect(redoButton).toBeEnabled();

    await api.redo();
    await expect(page.getByTestId(VALID_YAML.node)).toBeVisible();
    await expect.poll(api.getContent).toContain(VALID_YAML.name);
  });

  test("setContent ignores content it can't parse or draw, and loads incomplete content", async ({
    page,
  }) => {
    await openStory(page, STORIES.undoRedo);
    const api: EditorApi = editorApi(page);
    const original: string = await api.getContent();

    for (const { label, text } of [
      { label: "empty", text: "" },
      { label: "malformed YAML", text: MALFORMED_YAML.text },
      { label: "malformed JSON", text: MALFORMED_JSON.text },
      { label: "task with no type", text: UNDRAWABLE.text },
    ]) {
      await test.step(`ignores ${label} content`, async () => {
        await api.setContent(text);
        await expect(page.getByTestId(GET_PET.testId)).toBeVisible();
        expect(await api.getContent()).toBe(original);
        expect(await api.canUndo()).toBe(false);
        await expect(errorPage(page)).toHaveCount(0);
      });
    }

    await test.step("loads incomplete content, and undo brings the previous workflow back", async () => {
      await api.setContent(INCOMPLETE.text);
      await expect(page.getByTestId(INCOMPLETE.node)).toBeVisible();
      await expect(page.getByTestId(GET_PET.testId)).toHaveCount(0);
      await expect.poll(api.canUndo).toBe(true);

      await api.undo();
      await expect(page.getByTestId(GET_PET.testId)).toBeVisible();
      await expect.poll(api.getContent).toBe(original);
    });
  });
});
