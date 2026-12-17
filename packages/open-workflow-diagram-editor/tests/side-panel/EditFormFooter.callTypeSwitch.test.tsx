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
 * Switching a call task between call types. Call Function is the only option whose `call` is a
 * form field (the function's name); the others write `call` as a constant. A call task must never
 * be committed without its `call`: the graph cannot be built and the editor fails.
 */

import { describe, it, expect, vi } from "vitest";
import { screen } from "@testing-library/react";
import { CALL_TYPES_WORKFLOW } from "../fixtures/workflows";
import { parseFixture } from "../test-utils";
import { applyButton, clickApply } from "../test-utils/edit-helpers";
import { panel, renderTaskPanel } from "../test-utils/panel-helpers";

vi.mock("../../src/side-panel/forms/ui/combobox", async () => {
  const { createComboboxStub } = await import("../test-utils/combobox-stub");
  return createComboboxStub();
});

const HTTP_NODE = "/do/getPet";
const FUNCTION_NODE = "/do/notify";

const functionName = () => screen.getByRole("textbox", { name: /^call/ });

describe("call type switch: the task keeps its call", () => {
  it("HTTP → Function → HTTP leaves nothing to apply", async () => {
    const { user } = await renderTaskPanel(parseFixture(CALL_TYPES_WORKFLOW), HTTP_NODE);

    await panel.choose(user, "Call Function");
    await panel.choose(user, "CallHTTP");

    expect(panel.status()).toBe("");
    expect(applyButton()).toBeDisabled();
  });

  // gRPC has no `call` field, so the switch back to HTTP never passes `call` on its way out.
  it("HTTP → Function → gRPC → HTTP leaves nothing to apply", async () => {
    const { user } = await renderTaskPanel(parseFixture(CALL_TYPES_WORKFLOW), HTTP_NODE);

    await panel.choose(user, "Call Function");
    await panel.choose(user, "CallGRPC");
    await panel.choose(user, "CallHTTP");

    expect(panel.status()).toBe("");
    expect(applyButton()).toBeDisabled();
  });

  it("HTTP → Function → gRPC commits call: grpc", async () => {
    const { user, committedTask } = await renderTaskPanel(
      parseFixture(CALL_TYPES_WORKFLOW),
      HTTP_NODE,
    );

    await panel.choose(user, "Call Function");
    await panel.choose(user, "CallGRPC");
    await clickApply(user);

    expect(committedTask()).toMatchObject({ call: "grpc" });
  });

  it("Function → HTTP → Function leaves nothing to apply", async () => {
    const { user } = await renderTaskPanel(parseFixture(CALL_TYPES_WORKFLOW), FUNCTION_NODE);

    await panel.choose(user, "CallHTTP");
    await panel.choose(user, "Call Function");

    expect(panel.status()).toBe("");
    expect(functionName()).toHaveValue("sendEmail");
  });
});

describe("call type switch: a new call type starts empty", () => {
  it("HTTP → gRPC does not carry HTTP's method over", async () => {
    const { user, committedTask } = await renderTaskPanel(
      parseFixture(CALL_TYPES_WORKFLOW),
      HTTP_NODE,
    );

    await panel.choose(user, "CallGRPC");
    expect(screen.getByRole("textbox", { name: /^Method/ })).toHaveValue("");

    await clickApply(user);
    expect(committedTask()).toEqual({ call: "grpc", with: {} });
  });

  it("HTTP → gRPC commits a method typed the same as HTTP's", async () => {
    const { user, committedTask } = await renderTaskPanel(
      parseFixture(CALL_TYPES_WORKFLOW),
      HTTP_NODE,
    );

    await panel.choose(user, "CallGRPC");
    await user.type(screen.getByRole("textbox", { name: /^Method/ }), "get");
    await clickApply(user);

    expect(committedTask()).toEqual({ call: "grpc", with: { method: "get" } });
  });

  it("Function → HTTP does not carry the function's arguments into with", async () => {
    const { user, committedTask } = await renderTaskPanel(
      parseFixture(CALL_TYPES_WORKFLOW),
      FUNCTION_NODE,
    );

    await panel.choose(user, "CallHTTP");
    await clickApply(user);

    expect(committedTask()).toEqual({ call: "http", with: {} });
  });

  it("HTTP → Function lists none of HTTP's with as arguments", async () => {
    const { user, committedTask } = await renderTaskPanel(
      parseFixture(CALL_TYPES_WORKFLOW),
      HTTP_NODE,
    );

    await panel.choose(user, "Call Function");
    expect(screen.queryAllByRole("textbox", { name: "Entry key" })).toHaveLength(0);

    await user.type(functionName(), "sendEmail");
    await user.click(applyButton());
    expect(committedTask()).toEqual({ call: "sendEmail" });
  });

  it("switching back restores what the type had", async () => {
    const { user } = await renderTaskPanel(parseFixture(CALL_TYPES_WORKFLOW), HTTP_NODE);

    await panel.choose(user, "CallGRPC");
    await panel.choose(user, "CallHTTP");

    expect(screen.getByRole("textbox", { name: /^Method/ })).toHaveValue("get");
    expect(panel.status()).toBe("");
  });
});

describe("call type switch: errors", () => {
  it("the blocked Apply counts every required field the new type misses", async () => {
    const { user } = await renderTaskPanel(parseFixture(CALL_TYPES_WORKFLOW), HTTP_NODE);

    await panel.choose(user, "CallGRPC");
    await user.click(applyButton());

    // method, proto's endpoint, service's name and host: what is missing inside an emptied
    // required container is reported, not the container (`keepEmptiedRequiredContainers`).
    expect(screen.getByText("4 errors")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: /^Method/ })).toHaveAttribute(
      "aria-invalid",
      "true",
    );
  });

  it("a Function whose name is cleared keeps its error on the name after a blocked Apply", async () => {
    const { user } = await renderTaskPanel(parseFixture(CALL_TYPES_WORKFLOW), FUNCTION_NODE);

    await user.clear(functionName());
    await user.click(applyButton());

    expect(functionName()).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("must have required property 'call'");
  });

  it("a Function named after a call type says the name is reserved, on the name", async () => {
    const { user } = await renderTaskPanel(parseFixture(CALL_TYPES_WORKFLOW), FUNCTION_NODE);

    await user.clear(functionName());
    await user.type(functionName(), "http");
    await user.tab();
    const reserved = "must not be one of: asyncapi, grpc, http, openapi, a2a, mcp";
    expect(screen.getByRole("alert")).toHaveTextContent(reserved);

    await user.click(applyButton());
    expect(functionName()).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent(reserved);
    expect(screen.getByText("1 changed")).toBeInTheDocument();
  });

  it("a switch counts as one change", async () => {
    const { user } = await renderTaskPanel(parseFixture(CALL_TYPES_WORKFLOW), FUNCTION_NODE);

    await panel.choose(user, "CallHTTP");

    expect(panel.status()).toBe("1 changed");
  });
});

describe("a call task without its call is never committed", () => {
  it("a Function whose name is cleared cannot be applied, even anyway", async () => {
    const { user, commitWorkflow } = await renderTaskPanel(
      parseFixture(CALL_TYPES_WORKFLOW),
      FUNCTION_NODE,
    );

    await user.clear(functionName());
    await user.click(applyButton());
    await user.click(applyButton());

    expect(commitWorkflow).not.toHaveBeenCalled();
    expect(applyButton()).toHaveTextContent(/^Apply$/);
  });

  it("never offers Apply anyway, even after an edit validates the form again", async () => {
    const { user } = await renderTaskPanel(parseFixture(CALL_TYPES_WORKFLOW), FUNCTION_NODE);

    await user.clear(functionName());
    await user.click(applyButton());
    await user.type(functionName(), "x");
    await user.clear(functionName());
    await user.tab();

    expect(applyButton()).toHaveTextContent(/^Apply$/);
  });

  it("switching to Function and leaving its name empty cannot be applied, even anyway", async () => {
    const { user, commitWorkflow } = await renderTaskPanel(
      parseFixture(CALL_TYPES_WORKFLOW),
      HTTP_NODE,
    );

    await panel.choose(user, "Call Function");
    await user.click(applyButton());
    await user.click(applyButton());

    expect(commitWorkflow).not.toHaveBeenCalled();
  });
});
