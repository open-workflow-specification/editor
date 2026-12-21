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

import type { Locator, Page } from "@playwright/test";

/** A rendered element's box on the page. */
export type BoundingBox = NonNullable<Awaited<ReturnType<Locator["boundingBox"]>>>;

/** Every rendered node. */
export const nodes = (page: Page): Locator => page.locator('[data-testid^="rf__node-"]');

/** Every rendered edge; edges are SVG groups, so assert on their count, not their visibility. */
export const edges = (page: Page): Locator => page.locator('[data-testid^="rf__edge-"]');

/** Every node error marker. */
export const errorMarkers = (page: Page): Locator => page.locator('[data-testid$="-error"]');

/** The editor's error page; nothing else on a page without an open edit form has the alert role. */
export const errorPage = (page: Page): Locator => page.getByRole("alert");

/** Whether `inner` lies within `outer` on the page; nested nodes are canvas siblings of their container. */
export async function isLaidOutInside(inner: Locator, outer: Locator): Promise<boolean> {
  const innerBox: BoundingBox | null = await inner.boundingBox();
  const outerBox: BoundingBox | null = await outer.boundingBox();
  return (
    innerBox !== null &&
    outerBox !== null &&
    innerBox.x >= outerBox.x &&
    innerBox.y >= outerBox.y &&
    innerBox.x + innerBox.width <= outerBox.x + outerBox.width &&
    innerBox.y + innerBox.height <= outerBox.y + outerBox.height
  );
}
