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

import { expect, type Locator, type Page } from "@playwright/test";
import { nodes } from "./diagram-helpers";

/** Storybook story ids the suite runs against. */
export const STORIES = {
  allTaskTypes: "examples-workflows--all-task-types",
  editor: "diagram-editor--component",
  dragAndDrop: "diagram-editor-drag-n-drop--component",
  undoRedo: "features-undo-redo--undo-redo",
  documentError: "features-validation-errors--document-error",
  nestedNodeError: "features-validation-errors--nested-node-error",
} as const;

type StoryId = (typeof STORIES)[keyof typeof STORIES];

/** Story args passed through the URL; booleans become `!true` / `!false`, strings stay as they are. */
type StoryArgs = Readonly<Record<string, boolean | string>>;

/** Opens a story without waiting for a diagram. */
export async function gotoStory(page: Page, storyId: StoryId, args: StoryArgs = {}): Promise<void> {
  const query: string = Object.entries(args)
    .map(([name, value]: [string, boolean | string]) =>
      typeof value === "boolean" ? `${name}:!${value}` : `${name}:${value}`,
    )
    .join(";");
  await page.goto(`/iframe.html?id=${storyId}${query ? `&args=${query}` : ""}`);
}

/** Opens a story and waits until the diagram has rendered its nodes. */
export async function openStory(page: Page, storyId: StoryId, args: StoryArgs = {}): Promise<void> {
  await gotoStory(page, storyId, args);
  await expect(page.getByTestId("diagram-container")).toBeVisible();
  await expect(nodes(page).first()).toBeVisible();
}

/** Feeds text to the drag-and-drop story's upload input, which hands it to the editor's `content` prop. */
export async function uploadContent(page: Page, fileName: string, text: string): Promise<void> {
  await page.getByTestId("story-workflow-file-upload").setInputFiles({
    name: fileName,
    mimeType: "text/plain",
    buffer: Buffer.from(text),
  });
}

/** Reads the serialised workflow through the story toolbar's Get Content dialog. */
export async function readToolbarContent(page: Page): Promise<string> {
  await page.getByRole("button", { name: "Get Content" }).click();
  const content: Locator = page.locator("textarea[readonly]");
  await expect(content).toBeVisible();
  const text: string = await content.inputValue();
  await page.getByRole("button", { name: "Close" }).click();
  await expect(content).toHaveCount(0);
  return text;
}
