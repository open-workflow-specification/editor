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

/**
 * A container's lifetime asks for `after` only while `cleanup` is `eventually` (#625): the
 * schema requires it then and forbids it otherwise.
 */

import { describe, it, expect, vi } from "vitest";
import { screen } from "@testing-library/react";

vi.mock("../../src/side-panel/forms/ui/combobox", async () => {
  const { createComboboxStub } = await import("../test-utils/combobox-stub");
  return createComboboxStub();
});

const { RUN_PROCESS_TYPES_WORKFLOW } = await import("../fixtures/workflows");
const { parseFixture } = await import("../test-utils");
const { renderTaskPanel, panel } = await import("../test-utils/panel-helpers");

/** `buildImage`'s lifetime starts as `{ cleanup: eventually, after: PT10M }`. */
const NODE_ID = "/do/buildImage";

const lifetimeOf = (task: unknown) =>
  (task as { run: { container: { lifetime?: unknown } } }).run.container.lifetime;

async function openLifetime() {
  const p = await renderTaskPanel(parseFixture(RUN_PROCESS_TYPES_WORKFLOW), NODE_ID);
  await panel.drillInto(p.user, "Lifetime");
  return p;
}

const afterRow = () => screen.queryByRole("button", { name: /^Open after/ });

describe("container lifetime's after", () => {
  it.each(["always", "never"])(
    "is neither shown nor offered when cleanup is %s",
    async (cleanup) => {
      const { user } = await openLifetime();

      await panel.choose(user, cleanup);

      expect(afterRow()).toBeNull();
      expect(panel.chip("after")).toBeNull();
    },
  );

  it("is not committed once cleanup leaves eventually", async () => {
    const { user, committedTask } = await openLifetime();

    await panel.choose(user, "always");
    // cleanup, and the after it drops
    expect(panel.status()).toBe("2 changed");
    await user.click(panel.apply());

    expect(lifetimeOf(committedTask())).toEqual({ cleanup: "always" });
  });

  it("comes back with its value when cleanup returns to eventually", async () => {
    const { user } = await openLifetime();

    await panel.choose(user, "never");
    await panel.choose(user, "eventually");

    expect(afterRow()).not.toBeNull();
    expect(panel.status()).toBe("");
  });

  it("is required, so never offered for removal, while cleanup is eventually", async () => {
    await openLifetime();

    expect(afterRow()).not.toBeNull();
    expect(screen.queryByRole("button", { name: /^Remove after$/i })).toBeNull();
  });
});
