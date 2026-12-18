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

async function clickNode(page: Page, testId: string) {
  const node = page.getByTestId(testId);
  await expect(node).toBeVisible();
  await node.click();
}

async function getContentYaml(page: Page): Promise<string> {
  await page.getByRole("button", { name: "Get Content" }).click();
  const textarea = page.locator("textarea[readonly]");
  await expect(textarea).toBeVisible();
  const content = await textarea.inputValue();
  await page.getByRole("button", { name: "Close" }).click();
  return content;
}

test("switching CallHTTP→CallMCP without selecting method clears the old method from the model", async ({
  page,
}) => {
  await page.goto("/iframe.html?id=features-undo-redo--undo-redo");
  await waitForDiagram(page);

  await clickNode(page, "call-node-/do/getPet");
  await waitForSidebar(page);

  const form = page.locator(".dec-task-form");
  await expect(form).toBeVisible();

  // Switch from CallHTTP to CallMCP
  const rootComboInput = form.locator('[data-slot="combobox-input"]').first();
  await rootComboInput.click();
  const mcpOption = page.getByRole("option", { name: "CallMCP" });
  await expect(mcpOption).toBeVisible();
  await mcpOption.click();

  // Do NOT select a method — leave it empty.
  // First click triggers task validation; second click bypasses with "Apply anyway".
  const applyButton = page.getByRole("button", { name: /apply/i });
  await expect(applyButton).toBeEnabled();
  await applyButton.click();
  const applyAnywayButton = page.getByRole("button", { name: /apply anyway/i });
  await expect(applyAnywayButton).toBeVisible();
  await applyAnywayButton.click();
  await page.waitForTimeout(500);

  // Deselect the node so getContent reflects the committed model
  const container = page.getByTestId("diagram-container");
  await container.click({ position: { x: 50, y: 50 } });
  await page.waitForTimeout(300);

  const yaml = await getContentYaml(page);
  expect(yaml).toContain("call: mcp");
  expect(yaml).not.toMatch(/method:\s*get/i);
});

test("clearing an expression field and clicking Apply does not restore the old value", async ({
  page,
}) => {
  await page.goto("/iframe.html?id=features-undo-redo--undo-redo");
  await waitForDiagram(page);

  // Select the getPet call task
  await clickNode(page, "call-node-/do/getPet");
  await waitForSidebar(page);

  const form = page.locator(".dec-task-form");
  await expect(form).toBeVisible();

  // Change call type from CallHTTP to CallMCP
  const rootComboInput = form.locator('[data-slot="combobox-input"]').first();
  await expect(rootComboInput).toBeVisible();
  await rootComboInput.click();
  const mcpOption = page.getByRole("option", { name: "CallMCP" });
  await expect(mcpOption).toBeVisible();
  await mcpOption.click();

  // Set method to prompts/get
  const methodInput = form.locator('[data-slot="combobox-input"]').nth(1);
  await expect(methodInput).toBeVisible();
  await methodInput.click();
  const methodOption = page.getByRole("option", { name: "prompts/get" });
  await expect(methodOption).toBeVisible();
  await methodOption.click();

  await openLevel(page, "Transport");
  await openLevel(page, "Mcp Http Transport");
  // An endpoint can be a whole configuration, so it is always a level of its own.
  await openLevel(page, "Endpoint");

  // A URI and an expression share one text field.
  const endpointInput = form.getByRole("textbox", { name: "URI / Expression", exact: true });
  await expect(endpointInput).toBeVisible();
  await endpointInput.fill("${test}");

  // Apply
  const applyButton = page.getByRole("button", { name: /apply/i });
  await expect(applyButton).toBeEnabled();
  await applyButton.click();
  await page.waitForTimeout(500);

  // Deselect and reselect
  const container = page.getByTestId("diagram-container");
  await container.click({ position: { x: 50, y: 50 } });
  await page.waitForTimeout(300);
  await clickNode(page, "call-node-/do/getPet");
  await waitForSidebar(page);
  await expect(form).toBeVisible();

  await openLevel(page, "Transport");
  await openLevel(page, "Mcp Http Transport");
  // An endpoint can be a whole configuration, so it is always a level of its own.
  await openLevel(page, "Endpoint");

  // Verify the field shows the committed value, styled as an expression
  const endpointInputAfterReselect = form.getByRole("textbox", {
    name: "URI / Expression",
    exact: true,
  });
  await expect(endpointInputAfterReselect).toHaveValue("${test}");
  await expect(endpointInputAfterReselect).toHaveClass(/dec-form-expression-input/);

  // Clear the field and Apply
  await endpointInputAfterReselect.fill("");
  await expect(applyButton).toBeEnabled();
  await applyButton.click();
  await page.waitForTimeout(1000);

  // The field must be empty — not showing the old value
  await expect(form.getByRole("textbox", { name: "URI / Expression", exact: true })).toHaveValue(
    "",
    { timeout: 5000 },
  );
});
