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
import { waitForDiagram, waitForSidebar } from "./helpers";

/*
 * Clicking below a field blurs it first, and the error its validation shows pushes the content
 * down. The error must not appear before the click is over, or the click misses its target.
 */
test("a field added right after leaving an invalid field is added", async ({ page }) => {
  await page.goto("/iframe.html?id=examples-workflows--emit&args=isReadOnly:false");
  await waitForDiagram(page);
  await page.getByTestId("rf__node-/do/emitEvent").click();
  await waitForSidebar(page);
  const form = page.locator(".dec-task-form");
  await expect(form).toBeVisible();

  // An invalid time: leaving the field shows an error above the "Fields you can add" chips.
  await form.locator('[data-add-field="emit.event.with.time"]').click();
  const time = page.getByLabel("Time", { exact: true });
  await time.fill("not a date");

  // The click blurs the time field and lands on the chip below it.
  await form.locator('[data-add-field="emit.event.with.dataschema"]').click();

  await expect(page.getByLabel("Dataschema", { exact: true })).toBeVisible();
  await expect(form.getByRole("alert").filter({ hasText: "date-time" })).toBeVisible();
});
