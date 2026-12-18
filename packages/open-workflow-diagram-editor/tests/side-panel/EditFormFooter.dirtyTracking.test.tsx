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
 * Apply builds the task from what react-hook-form marks dirty. These tests drive real edits, so
 * the dirty state is the form's own, and assert the committed task.
 */

import { describe, it, expect, vi } from "vitest";
import { screen } from "@testing-library/react";
import type { Specification } from "@openworkflowspec/sdk";
import {
  ADD_FIELDS_WORKFLOW,
  TRY_CATCH_BACKOFF_RICH_WORKFLOW,
  TRY_CATCH_BACKOFF_WORKFLOW,
} from "../fixtures/workflows";
import { parseFixture } from "../test-utils";
import { panel, renderTaskPanel } from "../test-utils/panel-helpers";
import { leaveLevel, openLevel } from "../test-utils/drill-helpers";

vi.mock("../../src/side-panel/forms/ui/combobox", async () => {
  const { createComboboxStub } = await import("../test-utils/combobox-stub");
  return createComboboxStub();
});

type User = Awaited<ReturnType<typeof renderTaskPanel>>["user"];

const TRY_ID = "/do/tryGetPet";
const TRY_LIST = [
  { getPet: { call: "http", with: { method: "get", endpoint: "https://example.com" } } },
];

/** `retry: default`, a reference to `use.retries`. */
const RETRY_REFERENCE_WORKFLOW = {
  document: { dsl: "1.0.3", namespace: "test", name: "retry-ref", version: "0.1.0" },
  use: { retries: { default: { delay: { seconds: 3 }, backoff: { exponential: {} } } } },
  do: [{ tryGetPet: { try: TRY_LIST, catch: { as: "error", retry: "default" } } }],
};

const byId = (id: string) => document.querySelector<HTMLInputElement>(`#${id}`)!;
const whenInput = () => byId("field-catch-retry-when");
const secondsInput = () => byId("field-catch-retry-delay-seconds");
const backoffText = (key: string) => screen.getByRole("textbox", { name: key });
const button = (name: string) => screen.getByRole("button", { name });

async function renderTry(workflow: object) {
  const rendered = await renderTaskPanel(parseFixture(workflow), TRY_ID);
  await openLevel(rendered.user, "retry");
  return {
    ...rendered,
    retry: () => (rendered.committedTask() as { catch: { retry?: unknown } }).catch.retry,
  };
}

async function toDefinition(user: User) {
  await user.click(button("Retry Policy Definition"));
}

async function typeInto(user: User, input: HTMLInputElement | HTMLElement, text: string) {
  await user.clear(input);
  await user.type(input, text);
}

/** The retry edits, each run from the retry level and leaving the form there. */
const edits: Record<"when" | "backoff" | "delay", (user: User) => Promise<void>> = {
  when: async (user) => {
    await user.click(button("Add When"));
    await typeInto(user, whenInput(), "${{ .retryable }");
  },
  backoff: async (user) => {
    await user.click(button("Add Backoff"));
    await user.click(button("exponential"));
  },
  delay: async (user) => {
    await user.click(button("Add Delay"));
    await user.click(button("Add Seconds"));
    await user.type(secondsInput(), "3");
    await leaveLevel(user);
  },
};

const ALL_ADDED = {
  when: "${ .retryable }",
  backoff: { exponential: {} },
  delay: { seconds: 3 },
};

const ORDERS: (keyof typeof edits)[][] = [
  ["when", "backoff", "delay"],
  ["when", "delay", "backoff"],
  ["backoff", "when", "delay"],
  ["backoff", "delay", "when"],
  ["delay", "when", "backoff"],
  ["delay", "backoff", "when"],
];

describe("a retry reference switched to a definition", () => {
  it.each(ORDERS)("writes every field, edited in the order %s, %s, %s", async (...order) => {
    const { user, retry } = await renderTry(RETRY_REFERENCE_WORKFLOW);
    await toDefinition(user);
    for (const step of order) await edits[step](user);
    await user.click(panel.apply());

    expect(retry()).toEqual(ALL_ADDED);
  });

  it("keeps an edit made again to When after the nested delay change", async () => {
    const { user, retry } = await renderTry(RETRY_REFERENCE_WORKFLOW);
    await toDefinition(user);
    await edits.when(user);
    await edits.delay(user);
    await typeInto(user, whenInput(), "${{ .again }");
    await edits.backoff(user);
    await user.click(panel.apply());

    expect(retry()).toEqual({ ...ALL_ADDED, when: "${ .again }" });
  });

  it("writes the reference again when switched back", async () => {
    const { user, retry } = await renderTry(RETRY_REFERENCE_WORKFLOW);
    await toDefinition(user);
    await edits.when(user);
    await user.click(button("Retry Policy Reference"));
    await typeInto(user, byId("field-catch-retry"), "other");
    await user.click(panel.apply());

    expect(retry()).toBe("other");
  });
});

describe("a retry definition the task already holds", () => {
  it.each([
    ["delay then backoff", true],
    ["backoff then delay", false],
  ])("writes both edits, %s", async (_label, delayFirst) => {
    const { user, retry } = await renderTry(TRY_CATCH_BACKOFF_WORKFLOW);
    const editDelay = async () => {
      await openLevel(user, "Delay");
      await typeInto(user, secondsInput(), "5");
      await leaveLevel(user);
    };
    const editBackoff = () => user.click(button("linear"));
    if (delayFirst) {
      await editDelay();
      await editBackoff();
    } else {
      await editBackoff();
      await editDelay();
    }
    await user.click(panel.apply());

    expect(retry()).toEqual({ delay: { seconds: 5 }, backoff: { linear: {} } });
  });
});

describe("value-map enum (backoff)", () => {
  const RICH = { exponential: { rate: 2, max: { seconds: 30 } } };

  it("switches to another option with a payload of its own", async () => {
    const { user, retry } = await renderTry(TRY_CATCH_BACKOFF_RICH_WORKFLOW);
    await user.click(button("constant"));
    await typeInto(user, backoffText("constant"), "rate: 1");
    await user.click(panel.apply());

    expect(retry()).toEqual({ delay: { seconds: 2 }, backoff: { constant: { rate: 1 } } });
  });

  it("clears the field and keeps the other ones", async () => {
    const { user, retry } = await renderTry(TRY_CATCH_BACKOFF_RICH_WORKFLOW);
    await user.click(button("—"));
    await user.click(panel.apply());

    expect(retry()).toEqual({ delay: { seconds: 2 } });
  });

  it("removed with its remove button is deleted", async () => {
    const { user, retry } = await renderTry(TRY_CATCH_BACKOFF_RICH_WORKFLOW);
    await user.click(button("Remove Backoff"));
    await user.click(panel.apply());

    expect(retry()).toEqual({ delay: { seconds: 2 } });
  });

  it("malformed payload text blocks Apply, even beside a valid edit", async () => {
    const { user, commitWorkflow } = await renderTry(TRY_CATCH_BACKOFF_RICH_WORKFLOW);
    await typeInto(user, backoffText("exponential"), "[[unclosed");
    await openLevel(user, "Delay");
    await typeInto(user, secondsInput(), "4");
    await leaveLevel(user);
    await user.click(panel.apply());

    expect(commitWorkflow).not.toHaveBeenCalled();
  });

  it("switching away and back commits the edited payload", async () => {
    const { user, retry } = await renderTry(TRY_CATCH_BACKOFF_RICH_WORKFLOW);
    await typeInto(user, backoffText("exponential"), "rate: 4");
    await user.click(button("constant"));
    await user.click(button("exponential"));
    await user.click(panel.apply());

    expect(retry()).toEqual({ delay: { seconds: 2 }, backoff: { exponential: { rate: 4 } } });
  });

  it("switching away and back with no payload edit keeps the committed payload", async () => {
    const { user, retry } = await renderTry(TRY_CATCH_BACKOFF_RICH_WORKFLOW);
    await user.click(button("constant"));
    await user.click(button("exponential"));
    await openLevel(user, "Delay");
    await typeInto(user, secondsInput(), "4");
    await leaveLevel(user);
    await user.click(panel.apply());

    expect(retry()).toEqual({ delay: { seconds: 4 }, backoff: RICH });
  });

  it("cleared then chosen again commits the option with its payload", async () => {
    const { user, retry } = await renderTry(TRY_CATCH_BACKOFF_RICH_WORKFLOW);
    await user.click(button("—"));
    await user.click(button("exponential"));
    await openLevel(user, "Delay");
    await typeInto(user, secondsInput(), "4");
    await leaveLevel(user);
    await user.click(panel.apply());

    expect(retry()).toEqual({ delay: { seconds: 4 }, backoff: RICH });
  });

  it("cleared, chosen again and given a new payload commits that payload", async () => {
    const { user, retry } = await renderTry(TRY_CATCH_BACKOFF_RICH_WORKFLOW);
    await user.click(button("—"));
    await user.click(button("linear"));
    await typeInto(user, backoffText("linear"), "rate: 7");
    await user.click(panel.apply());

    expect(retry()).toEqual({ delay: { seconds: 2 }, backoff: { linear: { rate: 7 } } });
  });
});

describe("an added optional field", () => {
  it("left empty is dropped", async () => {
    const { user, retry } = await renderTry(TRY_CATCH_BACKOFF_WORKFLOW);
    await user.click(button("Add When"));
    await user.click(button("linear"));
    await user.click(panel.apply());

    expect(retry()).toEqual({ delay: { seconds: 2 }, backoff: { linear: {} } });
  });

  it("left empty, removed and added back empty is dropped", async () => {
    const { user, retry } = await renderTry(TRY_CATCH_BACKOFF_WORKFLOW);
    await user.click(button("Add When"));
    await user.click(button("Remove When"));
    await user.click(button("Add When"));
    await user.click(button("linear"));
    await user.click(panel.apply());

    expect(retry()).toEqual({ delay: { seconds: 2 }, backoff: { linear: {} } });
  });

  it("left empty, removed and added back with a value writes the value", async () => {
    const { user, retry } = await renderTry(TRY_CATCH_BACKOFF_WORKFLOW);
    await user.click(button("Add When"));
    await user.click(button("Remove When"));
    await user.click(button("Add When"));
    await typeInto(user, whenInput(), "${{ .ok }");
    await user.click(panel.apply());

    expect(retry()).toEqual({
      when: "${ .ok }",
      delay: { seconds: 2 },
      backoff: { exponential: {} },
    });
  });

  it("typed, removed and added back empty is dropped", async () => {
    const { user, retry } = await renderTry(TRY_CATCH_BACKOFF_WORKFLOW);
    await user.click(button("Add When"));
    await typeInto(user, whenInput(), "${{ .ok }");
    await user.click(button("Remove When"));
    await user.click(button("Add When"));
    await user.clear(whenInput());
    await user.click(button("linear"));
    await user.click(panel.apply());

    expect(retry()).toEqual({ delay: { seconds: 2 }, backoff: { linear: {} } });
  });

  it("removed from the task and added back keeps the committed object", async () => {
    const { user, retry } = await renderTry(TRY_CATCH_BACKOFF_WORKFLOW);
    await user.click(button("Remove Delay"));
    await user.click(button("Add Delay"));
    await leaveLevel(user);
    await user.click(button("linear"));
    await user.click(panel.apply());

    expect(retry()).toEqual({ delay: { seconds: 2 }, backoff: { linear: {} } });
  });
});

describe("a field edited back to its committed value", () => {
  it("keeps the committed value beside another edit", async () => {
    const { user, retry } = await renderTry(TRY_CATCH_BACKOFF_WORKFLOW);
    await openLevel(user, "Delay");
    await typeInto(user, secondsInput(), "5");
    await typeInto(user, secondsInput(), "2");
    await leaveLevel(user);
    await user.click(button("linear"));
    await user.click(panel.apply());

    expect(retry()).toEqual({ delay: { seconds: 2 }, backoff: { linear: {} } });
  });

  it("is no change on its own", async () => {
    const { user } = await renderTry(TRY_CATCH_BACKOFF_WORKFLOW);
    await openLevel(user, "Delay");
    await typeInto(user, secondsInput(), "5");
    await typeInto(user, secondsInput(), "2");

    expect(panel.apply()).toBeDisabled();
  });

  it("a backoff switched away and back is no change on its own", async () => {
    const { user } = await renderTry(TRY_CATCH_BACKOFF_RICH_WORKFLOW);
    await user.click(button("constant"));
    await user.click(button("exponential"));

    expect(panel.apply()).toBeDisabled();
  });

  it("a value typed back under a switched-from-reference definition is still written", async () => {
    const { user, retry } = await renderTry(RETRY_REFERENCE_WORKFLOW);
    await toDefinition(user);
    await edits.delay(user);
    await openLevel(user, "Delay");
    await typeInto(user, secondsInput(), "9");
    await typeInto(user, secondsInput(), "3");
    await leaveLevel(user);
    await edits.when(user);
    await user.click(panel.apply());

    expect(retry()).toEqual({ when: "${ .retryable }", delay: { seconds: 3 } });
  });

  it("a call method typed back beside another edit is kept", async () => {
    const { user, committedTask } = await renderTaskPanel(
      parseFixture(ADD_FIELDS_WORKFLOW),
      "/do/createPet",
    );
    const method = screen.getByLabelText(/^Method$/i);
    await typeInto(user, method, "get");
    await typeInto(user, method, "post");
    await panel.add(user, "Redirect");
    await user.click(screen.getByRole("switch", { name: "Redirect" }));
    await user.click(panel.apply());

    const task = committedTask() as unknown as Specification.CallHTTP;
    expect(task.with).toEqual({
      method: "post",
      endpoint: "https://petstore.example.com/pets",
      redirect: true,
      headers: { "content-type": "application/json" },
    });
  });
});
