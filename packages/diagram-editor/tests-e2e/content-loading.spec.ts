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

import { test, expect } from "@playwright/test";
import {
  MALFORMED_JSON,
  MALFORMED_YAML,
  UNDRAWABLE,
  VALID_YAML,
  type MalformedContent,
} from "./fixtures/workflows";
import { STORIES, errorPage, gotoStory, nodes, uploadContent } from "./test-utils";

test.describe("content loading", () => {
  test("empty content shows the empty state", async ({ page }) => {
    await gotoStory(page, STORIES.editor, { content: "" });

    await expect(page.getByText("Your diagram will appear here")).toBeVisible();
    await expect(nodes(page)).toHaveCount(0);
    await expect(errorPage(page)).toHaveCount(0);
  });

  for (const { format, fileName, content } of [
    { format: "YAML", fileName: "workflow.yaml", content: MALFORMED_YAML },
    { format: "JSON", fileName: "workflow.json", content: MALFORMED_JSON },
  ] satisfies { format: string; fileName: string; content: MalformedContent }[]) {
    test(`malformed ${format} shows the Parsing Error page, and valid content brings the diagram back`, async ({
      page,
    }) => {
      await gotoStory(page, STORIES.dragAndDrop);

      await uploadContent(page, fileName, content.text);
      await expect(errorPage(page)).toContainText("Parsing Error");
      await expect(errorPage(page)).toContainText(content.snippet);
      await expect(nodes(page)).toHaveCount(0);

      await uploadContent(page, "workflow.yaml", VALID_YAML.text);
      await expect(page.getByTestId(VALID_YAML.node)).toBeVisible();
      await expect(errorPage(page)).toHaveCount(0);
    });
  }

  test("content that parses but can't be drawn shows the Workflow Error page", async ({ page }) => {
    await gotoStory(page, STORIES.dragAndDrop);

    await uploadContent(page, "workflow.yaml", UNDRAWABLE.text);
    await expect(errorPage(page)).toContainText("Workflow Error");
    await expect(errorPage(page)).toContainText(UNDRAWABLE.message);
    await expect(nodes(page)).toHaveCount(0);
  });
});
