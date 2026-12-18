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
import { openLevel, waitForDiagram, waitForSidebar } from "./helpers";

const TRY_CATCH_NODE = "try-catch-node-/do/tryGetPet";

async function selectTryCatch(page: Page) {
  await page.getByTestId(TRY_CATCH_NODE).click({ position: { x: 20, y: 10 } });
  await waitForSidebar(page);
}

// `retry: default` (a reference) switched to a definition, then a backoff chosen before a
// sub-level is edited: every value must be saved, the backoff included (`{ exponential: {} }`).
test("a retry definition keeps when, backoff and delay after Apply", async ({ page }) => {
  await page.goto(
    "/iframe.html?id=examples-workflows--try-catch-retry-reusable&args=isReadOnly:!false",
  );
  await waitForDiagram(page);
  await selectTryCatch(page);
  const form = page.locator(".dec-task-form");

  await openLevel(page, "retry");
  await form.getByRole("combobox", { name: "retry", exact: true }).click();
  await page.getByRole("option", { name: "Retry Policy Definition", exact: true }).click();

  await form.getByRole("button", { name: "Add When", exact: true }).click();
  await form.locator("#field-catch-retry-when").fill("${ .retryable }");

  await form.getByRole("button", { name: "Add Backoff", exact: true }).click();
  await form.locator("#field-catch-retry-backoff").click();
  await page.getByRole("option", { name: "exponential", exact: true }).click();

  await form.getByRole("button", { name: "Add Delay", exact: true }).click();
  await form.getByRole("button", { name: "Add Seconds", exact: true }).click();
  await form.locator("#field-catch-retry-delay-seconds").fill("3");
  await form.getByRole("button", { name: "Up one level" }).click();

  await page.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(page.getByRole("button", { name: "Apply", exact: true })).toBeDisabled();

  // Select the task again at once: the form is rebuilt from the saved model. Selected before the
  // diagram has laid out the applied workflow, it first shows the previous task, then must settle
  // on the saved retry definition (not keep the previous task's Reference option).
  await page.getByTestId("diagram-container").click({ position: { x: 30, y: 30 } });
  await selectTryCatch(page);
  await openLevel(page, "retry");
  await expect(form.getByRole("combobox", { name: "retry", exact: true })).toHaveValue(
    "Retry Policy Definition",
  );
  await expect(form.locator("#field-catch-retry-when")).toHaveValue("${ .retryable }");
  await expect(form.locator("#field-catch-retry-backoff")).toHaveValue("exponential");
  await expect(form.getByRole("button", { name: /^Open Delay,/ })).toBeVisible();
});
