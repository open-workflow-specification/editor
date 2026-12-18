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

import { test, expect, type Page } from "@playwright/test";
import { waitForDiagram, waitForSidebar } from "./helpers";

const FOR_NODE = "for-node-/do/checkup";
// The array option's schema message
const ARRAY_EXPECTED = "must be array";

async function openCheckup(page: Page) {
  await page.goto("/iframe.html?id=examples-workflows--for&args=isReadOnly:!false");
  await waitForDiagram(page);
  await page.getByTestId(FOR_NODE).click({ position: { x: 20, y: 10 } });
  await waitForSidebar(page);
}

/** Waits for the layout, then reselects the task so the form is rebuilt from the saved task. */
async function reselectCheckup(page: Page) {
  await page.waitForTimeout(1000);
  await page.getByTestId("diagram-container").click({ position: { x: 30, y: 30 } });
  await page.getByTestId(FOR_NODE).click({ position: { x: 20, y: 10 } });
}

/** The In picker: named "In" while it shows the Inline Array, "In option" when compact. */
const inPicker = (page: Page) =>
  page
    .locator(".dec-task-form")
    .getByRole("combobox", { name: /^In( option)?$/ })
    .first();

async function chooseInlineArray(page: Page) {
  await inPicker(page).click();
  await page.getByRole("option", { name: "For In Inline Array", exact: true }).click();
}

const inError = (page: Page) =>
  page.locator('[data-field-item="for.in"]').getByText(ARRAY_EXPECTED, { exact: false });

test("the inline array of for.in reports a value that is not an array, and saves it as an expression when applied anyway", async ({
  page,
}) => {
  await openCheckup(page);
  await chooseInlineArray(page);
  const text = page.locator("#field-for-in");

  for (const value of ["hello", "a: 1"]) {
    await text.fill(value);
    await text.blur();
    await expect(inError(page)).toBeVisible();
    await expect(page.locator('[data-field-item="for.in"]')).not.toContainText("must be string");
  }

  // Applied anyway, it is saved as the text typed, an expression
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  await page.getByRole("button", { name: /apply anyway/i }).click();
  await expect(inPicker(page)).toHaveValue("For In Expression");
  await expect(text).toHaveValue("a: 1");
  await expect(inError(page)).toHaveCount(0);

  // Reselected, the form shows the saved expression
  await reselectCheckup(page);
  await expect(inPicker(page)).toHaveValue("For In Expression");
  await expect(text).toHaveValue("a: 1");
});

test("the inline array of for.in saves an array", async ({ page }) => {
  await openCheckup(page);
  await chooseInlineArray(page);
  const text = page.locator("#field-for-in");
  await text.fill("[1, 2]");
  await text.blur();
  await expect(inError(page)).toHaveCount(0);

  await page.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(page.getByRole("button", { name: "Apply", exact: true })).toBeDisabled();

  await reselectCheckup(page);
  await expect(inPicker(page)).toHaveValue("For In Inline Array");
  await expect(text).toHaveValue("- 1\n- 2");
});
